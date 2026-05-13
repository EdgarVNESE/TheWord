(function (root) {
  'use strict';

  const MONTH_WORDS = ['một', 'hai', 'ba', 'tư', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười', 'mười một', 'mười hai'];
  const DIGIT_WORDS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

  function dayToVnWords(d) {
    if (d < 1 || d > 31) return String(d);
    if (d <= 10) {
      if (d === 10) return 'mười';
      return DIGIT_WORDS[d];
    }
    if (d < 20) {
      if (d === 15) return 'mười lăm';
      return 'mười ' + DIGIT_WORDS[d - 10];
    }
    if (d === 20) return 'hai mươi';
    if (d < 30) {
      const u = d - 20;
      if (u === 1) return 'hai mươi mốt';
      if (u === 5) return 'hai mươi lăm';
      return 'hai mươi ' + (u ? DIGIT_WORDS[u] : '').trim();
    }
    if (d === 30) return 'ba mươi';
    const u = d - 30;
    if (u === 1) return 'ba mươi mốt';
    return 'ba mươi ' + (u ? DIGIT_WORDS[u] : '').trim();
  }

  /** Năm 1000–9999 dạng đọc số (vd 2026 → "hai ngàn không trăm hai mươi sáu"). */
  function yearToVietnameseWords(y) {
    const w = DIGIT_WORDS;
    const yi = Math.floor(Number(y));
    if (!Number.isFinite(yi) || yi < 1000 || yi > 9999) {
      return String(y).split('').map(ch => w[parseInt(ch, 10)] || ch).join(' ');
    }
    const th = Math.floor(yi / 1000);
    const r = yi % 1000;
    let out = `${w[th]} ngàn`;
    if (r === 0) return out;

    const h = Math.floor(r / 100);
    const t = Math.floor((r % 100) / 10);
    const u = r % 10;

    if (h > 0) {
      out += ` ${w[h]} trăm`;
      if (t === 0 && u === 0) return out;
      if (t === 0 && u > 0) return `${out} lẻ ${w[u]}`;
    } else {
      out += ' không trăm';
      if (t === 0 && u === 0) return out;
      if (t === 0 && u > 0) return `${out} lẻ ${w[u]}`;
    }

    if (t > 1) {
      out += ` ${w[t]} mươi`;
      if (u === 1) out += ' mốt';
      else if (u === 5) out += ' lăm';
      else if (u > 0) out += ` ${w[u]}`;
    } else if (t === 1) {
      out += ' mười';
      if (u > 0) {
        if (u === 5) out += ' lăm';
        else out += ` ${w[u]}`;
      }
    } else if (h > 0 && t === 0 && u > 0) {
      out += ` lẻ ${w[u]}`;
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function parseFlexibleDateVnLegal(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const t = raw.trim();
    const dm = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dm) {
      const d = parseInt(dm[1], 10);
      const m = parseInt(dm[2], 10);
      const y = parseInt(dm[3], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { d, m, y };
    }
    const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) {
      const y = parseInt(iso[1], 10);
      const m = parseInt(iso[2], 10);
      const d = parseInt(iso[3], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { d, m, y };
    }
    const yonly = t.match(/^(\d{4})$/);
    if (yonly) return { d: null, m: null, y: parseInt(yonly[1], 10) };
    const legal = t.match(/^Ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})$/i);
    if (legal) {
      const d = parseInt(legal[1], 10);
      const m = parseInt(legal[2], 10);
      const y = parseInt(legal[3], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { d, m, y };
    }
    return null;
  }

  function formatDateVnLegalNumeric(parsed) {
    if (!parsed) return '';
    const { d, m, y } = parsed;
    if (d != null && m != null && y != null) {
      return `Ngày ${String(d).padStart(2, '0')} tháng ${String(m).padStart(2, '0')} năm ${y}`;
    }
    if (y != null) return `Năm ${y}`;
    return '';
  }

  function formatDateVnLegalWords(parsed) {
    if (!parsed) return '';
    const { d, m, y } = parsed;
    if (d != null && m != null && y != null) {
      return `Ngày ${dayToVnWords(d)}, tháng ${MONTH_WORDS[m - 1]}, năm ${yearToVietnameseWords(y)}`;
    }
    if (y != null) return `Năm ${yearToVietnameseWords(y)}`;
    return '';
  }

  function formatDateVnLegalWordsFromRaw(raw) {
    const p = parseFlexibleDateVnLegal(raw);
    return p ? formatDateVnLegalWords(p) : '';
  }

  function processDateVnLegalExport(dataObj, phMapping) {
    if (!dataObj || !phMapping) return;
    Object.keys(phMapping).forEach(ph => {
      const fieldDef = phMapping[ph];
      if (!fieldDef || fieldDef.type !== 'date_vn_legal') return;
      const raw = dataObj[ph];
      if (!raw || typeof raw !== 'string' || !raw.trim()) return;
      const parsed = parseFlexibleDateVnLegal(raw.trim());
      if (!parsed) return;
      const num = formatDateVnLegalNumeric(parsed);
      const wrd = formatDateVnLegalWords(parsed);
      if (num) dataObj[ph] = num;
      if (wrd) dataObj[`${ph}TXT`] = wrd;
    });
  }

  const api = {
    parseFlexibleDateVnLegal,
    formatDateVnLegalNumeric,
    formatDateVnLegalWords,
    formatDateVnLegalWordsFromRaw,
    processDateVnLegalExport
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.DateVnLegalFormat = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
