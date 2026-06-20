"""
PaddleOCR CCCD Viet Nam Service
FastAPI + PaddleOCR PP-OCRv4
Spawned by Electron main.js
"""
import os
import sys
import io
import re
import time
import json
import base64
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import uvicorn

# ─── LOGGING ───────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="[PYOCR] %(asctime)s | %(levelname)-8s | %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

# ─── PATHS ─────────────────────────────────────────────────────────────────

BASE_DIR = Path(__file__).parent
MODEL_DIR = os.environ.get("PADDLEOCR_MODEL_DIR", str(BASE_DIR / "models"))
CACHE_DIR = os.environ.get("PADDLEOCR_CACHE", str(BASE_DIR / ".cache"))

os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(CACHE_DIR, exist_ok=True)

# ─── PADDLEOCR INIT ────────────────────────────────────────────────────────

log.info("Loading PaddleOCR PP-OCRv4 (lang=vi)...")
t0 = time.time()

from paddleocr import PaddleOCR

# PP-OCRv4 — best accuracy for Vietnamese
# use_gpu=True uses CUDA (GTX 1650 detected)
# rec_batch_num=16 balances GPU memory and speed
# show_log=False reduces noise
ocr = PaddleOCR(
    use_angle_cls=True,
    lang="vi",
    use_gpu=True,
    det_db_thresh=0.3,
    det_db_box_thresh=0.6,
    rec_batch_num=16,
    show_log=False,
    rec_algorithm="SVTR_LCNet",
    drop_score=0.5,
)

log.info(f"PaddleOCR loaded in {time.time() - t0:.1f}s")

# ─── FASTAPI APP ────────────────────────────────────────────────────────────

app = FastAPI(title="CCCD OCR Service", version="1.0.0")

# ─── PYDANTIC MODELS ───────────────────────────────────────────────────────

class OCRRequest(BaseModel):
    image: str          # base64 encoded image
    side: str = "auto"  # "front" | "back" | "auto"


class OCRResult(BaseModel):
    cccd: str = ""
    name: str = ""
    dob: str = ""
    gender: str = ""
    hometown: str = ""
    address: str = ""
    issueDate: str = ""
    issuePlace: str = ""
    rawText: str = ""
    side: str = "unknown"
    confidence: float = 0.0
    isVietnamese: bool = False
    vietnameseScore: int = 0
    success: bool = True
    error: str = ""
    parseTime: float = 0.0
    totalTime: float = 0.0


class CCCDRequest(BaseModel):
    front: str = ""     # base64 encoded front image
    back: str = ""      # base64 encoded back image


# ─── CCCD PARSING ─────────────────────────────────────────────────────────

# Weights for CCCD checksum (mod 11)
WEIGHTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
CHECKSUMS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]


def normalize_text(text: str) -> str:
    """Clean OCR noise from raw text."""
    text = text.replace("\u00A0", " ")
    text = text.replace("\u200b", "")
    text = re.sub(r"[\r\n]+", "\n", text)
    return text.strip()


def parse_cccd_number(text: str) -> str:
    """
    Find CCCD number with checksum validation.
    Returns the valid 12-digit CCCD or best 9-digit fallback.
    """
    clean = re.sub(r"\s+", "", text)
    # Find all 9-13 digit sequences
    candidates = re.findall(r"\d{9,13}", clean)

    best = ""
    for num in candidates:
        if len(num) == 12:
            first = int(num[0])
            if first <= 3:
                total = sum(int(num[i]) * WEIGHTS[i] for i in range(12))
                check_digit = total % 11
                if int(num[11]) == CHECKSUMS[check_digit]:
                    log.info(f"[CCCD] Valid 12-digit (checksum OK): {num}")
                    return num
            # Still return as best if no valid found
            if not best:
                best = num

        elif len(num) == 9 and not best:
            best = num

    if not best:
        m12 = re.search(r"[0123]\d{11}", clean)
        if m12:
            best = m12.group()

    if best:
        log.info(f"[CCCD] Returning: {best}")
    else:
        log.info("[CCCD] Not found")
    return best


def parse_name(text: str, lines: list[str]) -> str:
    """
    Extract full name. Priority:
    1. After 'HO VA TEN' / 'HỌ VÀ TÊN' label
    2. Longest uppercase line in top half of card
    """
    upper = text.upper()

    # Pattern 1: after label
    patterns = [
        r"(?:HO\s*V[\s\u00C0-\u024F]*\s*T[\s\u00C0-\u024F]*\s*N|FULL\s*NAME|HO\s*AND\s*NAME)\s*[:\-]?\s*\n?([A-ZÀ-Ỳ][A-ZÀ-Ỳ\s]{2,60})",
        r"(?:NAME|HOTEN|HỌ\s*TÊN)\s*[:\-]?\s*([A-ZÀ-Ỳ][A-ZÀ-Ỳ\s]{2,60})",
    ]
    for p in patterns:
        m = re.search(p, upper, re.IGNORECASE)
        if m:
            name = m.group(1).strip().replace("\n", " ").replace("  ", " ")
            if 3 <= len(name) <= 60:
                log.info(f"[NAME] After label: {name}")
                return name

    # Pattern 2: longest uppercase line in top half
    best_name = ""
    best_score = 0
    half = len(lines) // 2

    skip_kws = ["CAN", "CONG", "QUOC", "VIET", "CITIZEN", "DAN", "NGAY", "GIOI",
                "QUE", "NOI", "THUONG", "ADDRESS", "BIRTH", "SEX", "GENDER",
                "EXPIRY", "ISSUE", "CAP", "MA", "QR", "HET", "HAN"]

    for i, line in enumerate(lines):
        line = line.strip()
        if len(line) < 3 or len(line) > 55:
            continue
        if re.fullmatch(r"[\d\.\/\-]+", line):
            continue
        upper_line = line.upper()
        if any(kw in upper_line for kw in skip_kws):
            continue
        # Must contain at least some letters
        if not re.search(r"[A-ZÀ-Ỳ]", line):
            continue
        score = len(line) * (1.3 if i < half else 1.0)
        if score > best_score:
            best_score = score
            best_name = line.upper()

    if best_name:
        log.info(f"[NAME] Longest line: {best_name}")
        return best_name

    log.info("[NAME] Not found")
    return ""


def parse_dob(text: str) -> str:
    """Extract date of birth. Prioritize date ranges 1940-2010."""
    # Find all DD/MM/YYYY or similar
    dates = re.findall(r"\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b", text)

    for d, mo, y in dates:
        day, month, year = int(d), int(mo), int(y)
        if not (1 <= month <= 12 and 1 <= day <= 31):
            continue
        # Birth year range
        if 1940 <= year <= 2010:
            dob = f"{day:02d}/{month:02d}/{year}"
            log.info(f"[DOB] Found: {dob}")
            return dob

    log.info("[DOB] Not found")
    return ""


def parse_gender(text: str) -> str:
    """Extract gender: Nam or Nu."""
    upper = text.upper()

    # After label
    m = re.search(r"(?:GIOI[\s]*TINH|SEX)\s*[:\-]?\s*(NAM|NỮ|NAM)", upper, re.IGNORECASE)
    if m:
        g = m.group(1).upper()
        result = "Nam" if g.startswith("NAM") else "Nữ"
        log.info(f"[GENDER] After label: {result}")
        return result

    # Standalone line
    m = re.search(r"(?:^|\s)(NAM|NỮ)(?:\s|$)", upper, re.MULTILINE)
    if m:
        result = "Nam" if m.group(1).upper().startswith("NAM") else "Nữ"
        log.info(f"[GENDER] Standalone: {result}")
        return result

    log.info("[GENDER] Not found")
    return ""


def parse_hometown(text: str) -> str:
    """Extract hometown (QUE QUAN)."""
    upper = text.upper()

    # Between QUE QUAN and NOI THUONG TRU / RESIDENCE / end
    m = re.search(
        r"(?:QUE\s*QUAN|PLACE\s*OF\s*ORIGIN)\s*[:\-]?\s*(.+?)"
        r"(?=\s*(?:NOI\s*THUONG|RESIDENCE|$))",
        upper,
        re.IGNORECASE | re.DOTALL
    )
    if m:
        ht = m.group(1).strip()
        ht = re.sub(r"\s+", " ", ht)
        if len(ht) > 3:
            log.info(f"[HOMETOWN] Found: {ht[:60]}")
            return ht[:100]

    # Direct QUE QUAN line
    m = re.search(r"(?:QUE\s*QUAN)\s*[:\-]?\s*([A-ZÀ-Ỳ][A-ZÀ-Ỳ\s,\-]+)", upper)
    if m:
        ht = m.group(1).strip()
        if len(ht) > 3:
            log.info(f"[HOMETOWN] Direct: {ht[:60]}")
            return ht[:100]

    log.info("[HOMETOWN] Not found")
    return ""


def parse_address(text: str) -> str:
    """Extract address (NOI THUONG TRU)."""
    upper = text.upper()

    # Between NOI THUONG TRU and NGAY CAP / end
    m = re.search(
        r"(?:NOI\s*THUONG\s*TRU|RESIDENCE)\s*[:\-]?\s*(.+?)"
        r"(?=\s*(?:NGAY\s*CAP|DATE|$))",
        upper,
        re.IGNORECASE | re.DOTALL
    )
    if m:
        addr = m.group(1).strip()
        addr = re.sub(r"\s+", " ", addr)
        if len(addr) > 5:
            log.info(f"[ADDRESS] Found: {addr[:60]}")
            return addr[:150]

    log.info("[ADDRESS] Not found")
    return ""


def parse_issue_date(text: str) -> str:
    """Extract issue date. Prioritize years >= 2000."""
    dates = re.findall(r"\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b", text)

    for d, mo, y in dates:
        day, month, year = int(d), int(mo), int(y)
        if not (1 <= month <= 12 and 1 <= day <= 31):
            continue
        if 2000 <= year <= 2030:
            date = f"{day:02d}/{month:02d}/{year}"
            log.info(f"[ISSUEDATE] Found: {date}")
            return date

    log.info("[ISSUEDATE] Not found")
    return ""


def parse_issue_place(text: str) -> str:
    """Extract issuing authority."""
    upper = text.upper()

    if "CUC CANH SAT QLHC" in upper or ("CUC" in upper and "CANH SAT" in upper and "QLHC" in upper):
        log.info("[PLACE] Cuc Canh sat QLHC ve TTXH")
        return "Cuc Canh sat QLHC ve TTXH"

    if "BO CONG AN" in upper:
        log.info("[PLACE] Bo Cong an")
        return "Bo Cong an"

    # CONG AN <location>
    m = re.search(r"(?:CONG\s*AN)\s+([A-ZÀ-Ỳ][A-ZÀ-Ỳ\s,\-]+?)(?:\.|$)", upper)
    if m:
        place = "Cong an " + m.group(1).strip()
        log.info(f"[PLACE] {place}")
        return place

    log.info("[PLACE] Not found")
    return ""


def detect_side(text: str) -> str:
    """Determine if this is front or back of CCCD."""
    upper = text.upper()
    front_kws = [
        "CAN CUOC", "CONG DAN", "HO VA TEN", "NGAY SINH", "QUE QUAN",
        "QUOC TICH", "NOI THUONG", "GIOI TINH", "DAN TOC"
    ]
    back_kws = [
        "MA QR", "QUOC HIEU", "NGAY HET HAN", "EXPIRY",
        "GHI CHU", "DAC DIEM", "MA VACH", "KIEM TRA"
    ]
    front_score = sum(1 for kw in front_kws if kw in upper)
    back_score = sum(1 for kw in back_kws if kw in upper)
    side = "back" if back_score > front_score + 1 else "front"
    log.info(f"[SIDE] front={front_score}, back={back_score} -> {side}")
    return side


def is_vietnamese_cccd(text: str) -> tuple[bool, int]:
    """Score text for Vietnamese CCCD markers."""
    upper = text.upper()
    markers = [
        ("CAN CUOC", 3), ("CONG DAN", 2), ("SO CCCD", 3),
        ("HO VA TEN", 2), ("NGAY SINH", 2), ("QUE QUAN", 2),
        ("QUOC TI", 2), ("NOI THUONG", 2), ("GIOI TINH", 1),
        ("NGAY CAP", 1), ("NOI CAP", 1), ("DAN TOC", 1),
        ("CUC CANH SAT", 2), ("BO CONG AN", 2), ("QLHC", 2),
        ("VIET NAM", 3), ("CITIZEN", 2),
    ]
    score = sum(pts for kw, pts in markers if kw in upper)
    matched = [kw for kw, _ in markers if kw in upper]
    log.info(f"[VIETNAM] Score={score}/30, matched={matched}")
    return score >= 4, score


def parse_all_fields(raw_text: str, side: str) -> dict:
    """Parse all CCCD fields from raw OCR text."""
    text = normalize_text(raw_text)
    lines = [l.strip() for l in text.split("\n") if l.strip()]

    vn, vn_score = is_vietnamese_cccd(text)
    det_side = detect_side(text) if side == "auto" else side

    t_parse = time.time()

    result = {
        "cccd": parse_cccd_number(text),
        "name": parse_name(text, lines),
        "dob": parse_dob(text),
        "gender": parse_gender(text),
        "hometown": parse_hometown(text),
        "address": parse_address(text),
        "issueDate": parse_issue_date(text),
        "issuePlace": parse_issue_place(text),
        "rawText": text[:1500],
        "side": det_side,
        "isVietnamese": vn,
        "vietnameseScore": vn_score,
        "parseTime": round(time.time() - t_parse, 3),
    }

    filled = sum(1 for k in ["cccd", "name", "dob", "gender", "hometown", "address", "issueDate", "issuePlace"] if result[k])
    log.info(f"[PARSE] {filled}/8 fields filled")
    return result


# ─── OCR CORE ──────────────────────────────────────────────────────────────

def run_ocr(image_bytes: bytes) -> tuple[list, str, float]:
    """
    Run PaddleOCR on image bytes.
    Returns (full_results, raw_text, confidence).
    """
    t0 = time.time()

    result = ocr.ocr(image_bytes, cls=True)
    elapsed = time.time() - t0

    # Extract all text lines with confidence
    lines = []
    all_text = []

    for page in (result or []):
        for line in (page or []):
            if line and len(line) >= 2:
                box = line[0]
                text_info = line[1]
                text = text_info[0] if isinstance(text_info, (list, tuple)) else text_info
                conf = float(text_info[1]) if isinstance(text_info, (list, tuple)) else 100.0
                lines.append({"text": text, "confidence": conf, "box": box})
                all_text.append(text)

    raw = " ".join(all_text)
    avg_conf = sum(l["confidence"] for l in lines) / len(lines) if lines else 0.0

    log.info(f"[OCR] {len(lines)} lines, avg_conf={avg_conf:.1f}%, time={elapsed:.2f}s")
    return lines, raw, avg_conf


def merge_cccd_results(front_result: dict, back_result: dict) -> dict:
    """Merge front and back OCR results, preferring front for overlapping fields."""
    prefer_front = {"cccd", "name", "dob", "gender", "hometown", "address"}
    all_fields = list(prefer_front) + ["issueDate", "issuePlace"]

    merged = {"_frontResult": front_result, "_backResult": back_result, "success": True}

    for field in all_fields:
        fv = front_result.get(field, "") or ""
        bv = back_result.get(field, "") or ""
        if fv and bv:
            merged[field] = fv if field in prefer_front else bv
        elif fv:
            merged[field] = fv
        elif bv:
            merged[field] = bv
        else:
            merged[field] = ""

    merged["_confidence"] = max(
        front_result.get("confidence", 0),
        back_result.get("confidence", 0)
    )
    merged["side"] = "merged"
    merged["isVietnamese"] = front_result.get("isVietnamese", False) or back_result.get("isVietnamese", False)
    merged["vietnameseScore"] = max(
        front_result.get("vietnameseScore", 0),
        back_result.get("vietnameseScore", 0)
    )

    filled = sum(1 for k in all_fields if merged.get(k))
    log.info(f"[MERGE] {filled}/{len(all_fields)} fields after merge")
    return merged


# ─── ROUTES ───────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": "cccd-ocr", "version": "1.0.0"}


@app.post("/ocr", response_model=OCRResult)
async def ocr_single(req: OCRRequest):
    """OCR a single CCCD image (front or back)."""
    t_total = time.time()

    try:
        image_bytes = base64.b64decode(req.image)
    except Exception as e:
        raise HTTPException(400, f"Invalid base64 image: {e}")

    log.info(f"[API] /ocr called, side={req.side}, size={len(image_bytes)} bytes")

    try:
        lines, raw_text, conf = run_ocr(image_bytes)
        parsed = parse_all_fields(raw_text, req.side)

        result = OCRResult(
            **parsed,
            confidence=round(conf, 2),
            success=True,
            totalTime=round(time.time() - t_total, 3),
        )
        return result

    except Exception as e:
        log.error(f"[API] OCR error: {e}")
        return OCRResult(success=False, error=str(e), totalTime=round(time.time() - t_total, 3))


@app.post("/ocr/cccd")
async def ocr_cccd(req: CCCDRequest):
    """OCR both sides of CCCD and merge results."""
    t_total = time.time()
    results = []

    for label, b64 in [("front", req.front), ("back", req.back)]:
        if not b64:
            results.append(None)
            continue
        try:
            image_bytes = base64.b64decode(b64)
            _, raw_text, conf = run_ocr(image_bytes)
            parsed = parse_all_fields(raw_text, label)
            results.append({**parsed, "confidence": round(conf, 2)})
        except Exception as e:
            log.error(f"[API] {label} OCR error: {e}")
            results.append(None)

    front_r, back_r = results[0], results[1]

    if not front_r and not back_r:
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": "Both sides failed", "totalTime": round(time.time() - t_total, 3)}
        )

    if front_r and back_r:
        merged = merge_cccd_results(front_r, back_r)
        merged["totalTime"] = round(time.time() - t_total, 3)
        merged["success"] = True
        return merged

    result = front_r or back_r
    result["totalTime"] = round(time.time() - t_total, 3)
    result["success"] = True
    return result


@app.get("/")
async def root():
    return {"service": "CCCD OCR", "endpoints": ["/health", "/ocr", "/ocr/cccd"]}


# ─── START ─────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    port = int(os.environ.get("OCR_PORT", 8765))
    log.info(f"Starting server on http://localhost:{port}")
    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=port,
        log_level="info",
        access_log=False,
    )
