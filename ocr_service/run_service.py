"""
Launcher for CCCD OCR Python service.
Ensures model download completes before starting uvicorn.
"""
import subprocess
import sys
import os

if __name__ == "__main__":
    # Pre-download PP-OCRv4 Vietnamese model
    print("[PYOCR] Checking model download...")
    try:
        from paddleocr import PaddleOCR
        ocr = PaddleOCR(use_angle_cls=True, lang="vi", use_gpu=True, show_log=False)
        print("[PYOCR] Models ready.")
    except Exception as e:
        print(f"[PYOCR] Warning: model init: {e}")

    port = os.environ.get("OCR_PORT", "8765")
    print(f"[PYOCR] Starting uvicorn on port {port}...")
    sys.exit(subprocess.call([
        sys.executable, "-m", "uvicorn",
        "main:app",
        "--host", "127.0.0.1",
        "--port", port,
        "--log-level", "info",
        "--no-access-log"
    ]))
