// Mục "Cập nhật BCTC": thả file *_BCTC_*.xlsx tải từ Vietcap -> tính lại trên trình duyệt (Pyodide + công thức file Excel)
// -> xem trước -> đẩy tất cả file dữ liệu lên GitHub trong 1 lần commit.
import { $, el } from './lib/dom.js?v=202612252143';

const ENGINE = ['xleval.py', 'xlcalc.py', 'dlc_calc.py', 'yearly.py', 'vietcap_fill.py', 'production.py', 'update.py', 'realestate.py', 'fin.py', 'parent.py', 'admin_api.py'];
const DATA = ['data/engine/production_model.json', 'data/engine/bank_model.json', 'data/engine/securities_model.json',
  'data/sectors/production_charts.json', 'data/sectors/production.json', 'data/sectors/realestate_bctc.json', 'data/sectors/realestate.json',
  'data/sectors/bank_charts.json', 'data/sectors/bank.json', 'data/sectors/securities_charts.json', 'data/sectors/securities.json'];
// Bộ chạy Python trên trình duyệt (Pyodide, bản cố định)
const PYODIDE = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
const SECTOR = { bank: 'Ngân hàng', securities: 'Chứng khoán', production: 'Sản xuất', realestate: 'Bất động sản' };

let ctx = null; // { api, toast, ghFetch }
let FILES = []; // [{ file, code, vc, sector?, name? }]
let RESULT = null; // { files: {path: text}, report: [...] }
let PY = null;

const codeOf = (name) => (name.match(/^([A-Za-z0-9]{3})(?=[_\s.-])/) || [])[1]?.toUpperCase() || null;

function readXlsx(file) {
  return file.arrayBuffer().then((buf) => {
    const wb = window.XLSX.read(buf, { type: 'array', cellText: false, cellHTML: false, cellFormula: false, cellStyles: false });
    const vc = {};
    for (const n of wb.SheetNames) {
      const ws = wb.Sheets[n];
      if (!ws['!ref']) { vc[n] = []; continue; }
      for (const k of Object.keys(ws)) if (k[0] !== '!' && ws[k].t === 'e') delete ws[k]; // ô lỗi (#DIV/0!…) -> trống
      const rg = window.XLSX.utils.decode_range(ws['!ref']);
      const rows = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
      vc[n] = Array.from({ length: rg.s.r }, () => []).concat(rows.map((r) => Array(rg.s.c).fill(null).concat(r)));
    }
    return vc;
  });
}
const isBctc = (vc) => vc['Balance Sheet'] && vc['Income Statement'];

/* KPI riêng (số cửa hàng, doanh thu theo mảng…) — giống scripts/kpi_build.py.
   Đọc sheet 'Data' / 'Số liệu…' (nếu có). Kiểu A: hàng 1 năm (ô gộp), hàng 2 tháng/quý. Kiểu B: hàng 1 = kỳ 'Q1/2018', 'T1/2024' hoặc năm.
   Cột A = tên chỉ tiêu; dòng chỉ có tên = tiêu đề nhóm ('Nhóm · Chỉ tiêu'); dòng trống = hết nhóm. */
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
const tok = (x) => (num(x) != null ? String(Math.trunc(x)) : x != null ? String(x).trim() : '');
const PER = /^([QqTt])(\d{1,2})[/ ](\d{4})$/;
const isYr = (v) => num(v) != null && Number.isInteger(v) && v > 1990 && v < 2100;
// (r0, r1) là đầu khối? -> { cols: [[cột, kỳ]], n: số hàng tiêu đề }
function hdr(r0, r1) {
  if (!r0) return null; r1 = r1 || [];
  if (r0.slice(1).some((v) => PER.test(tok(v)))) {
    const cols = []; r0.forEach((v, j) => { if (!j) return; const m = tok(v).match(PER); if (m) cols.push([j, `${m[1].toUpperCase()}${+m[2]}/${m[3]}`]); });
    return { cols, n: 1 };
  }
  const nums = r0.slice(1).filter((v) => num(v) != null);
  if (!nums.length || !nums.every(isYr) || r0.slice(1).some((v) => typeof v === 'string' && v.trim())) return null;
  const toks = r1.slice(1).filter((v) => v != null && tok(v)).map(tok);
  const okA = toks.length >= 2 && toks.every((t) => /^([Qq]\d|[Tt]?\d{1,2})$/.test(t) && !(/^\d+$/.test(t) && !(+t >= 1 && +t <= 12)))
    && r1.slice(1).every((v) => num(v) == null || Number.isInteger(v));
  if (okA) {
    const cols = []; let y = null;
    for (let j = 1; j < Math.max(r0.length, r1.length); j++) {
      if (num(r0[j]) != null) y = Math.trunc(r0[j]);
      const mv = r1[j]; if (y == null || mv == null) continue;
      const t = tok(mv), q = t.match(/^[Qq](\d)$/), m = t.match(/^[Tt]?(\d{1,2})$/);
      if (q) cols.push([j, `Q${q[1]}/${y}`]); else if (m) cols.push([j, `T${+m[1]}/${y}`]);
    }
    if (cols.length) return { cols, n: 2 };
  }
  const yrs = []; r0.forEach((v, j) => { if (j && isYr(v)) yrs.push([j, String(v)]); });
  return yrs.length >= 2 && yrs.every((x, k) => !k || +x[1] === +yrs[k - 1][1] + 1) ? { cols: yrs, n: 1 } : null;
}
function parseRows(rows) {
  const periods = [], cells = {}; let cols = null, sec = null, i = 0;
  while (i < rows.length) {
    const r = rows[i] || [], h = hdr(r, rows[i + 1]);
    if (h) {
      cols = h.cols; cols.forEach(([, p]) => { if (!periods.includes(p)) periods.push(p); });
      sec = typeof r[0] === 'string' && r[0].trim() ? r[0].trim() : null; i += h.n; continue;
    }
    i++;
    if (!cols) continue;
    const lab = r[0] != null ? String(r[0]).trim() : '';
    const vals = cols.map(([j, p]) => [p, num(r[j])]);
    if (!lab) { if (vals.every(([, v]) => v == null)) sec = null; continue; }
    if (vals.every(([, v]) => v == null) && !r.slice(1).some((x) => x != null && x !== '')) { sec = lab; continue; } // dòng có ghi đơn vị vẫn là dòng số liệu dù chưa có số
    const key = sec ? `${sec} · ${lab}` : lab;
    if (!(key in cells)) cells[key] = Object.fromEntries(vals);
  }
  if (!periods.length) return null;
  const kind = /^\d+$/.test(periods[0]) ? 'Y' : periods[0][0] === 'T' ? 'M' : 'Q';
  const out = Object.fromEntries(Object.entries(cells).map(([k, d]) => [k, periods.map((p) => (d[p] == null ? null : +d[p].toPrecision(6)))]));
  let last = -1; periods.forEach((_, i) => { if (Object.values(out).some((a) => a[i] != null && a[i] !== 0)) last = i; });
  if (last < 0) return null;
  return { kind, periods: periods.slice(0, last + 1), rows: Object.fromEntries(Object.entries(out).map(([k, a]) => [k, a.slice(0, last + 1)])) };
}
function parseKpi(vc) {
  const all = Object.keys(vc), low = (n) => n.trim().toLowerCase();
  // ưu tiên sheet 'Theo tháng' / 'Theo quý'; rồi 'Data' / 'Số liệu…'; không có thì sheet đầu + sheet tên có 'năm'
  let pick = all.filter((n) => ['theo tháng', 'theo quý'].includes(low(n)));
  if (!pick.length) pick = all.filter((n) => low(n) === 'data' || low(n).startsWith('số liệu'));
  if (!pick.length) pick = all.filter((n, i) => !i || low(n).includes('năm'));
  const by = {};
  for (const n of pick) { const r = parseRows(vc[n] || []); if (r && !by[r.kind]) by[r.kind] = r; }
  const K = {};
  if (by.Q && by.M) { K.periods = by.Q.periods; K.rows = by.Q.rows; K.periodsM = by.M.periods; K.rowsM = by.M.rows; } // có cả tháng lẫn quý
  else if (by.Q || by.M) { const r = by.Q || by.M; K.periods = r.periods; K.rows = r.rows; }
  if (by.Y) { K.periodsY = by.Y.periods; K.rowsY = by.Y.rows; }
  if (!K.periods && !K.periodsY) return null;
  const P = K.periodsM || K.periods || K.periodsY, R = K.rows || K.rowsY;
  return { ...K, asOf: P[P.length - 1], n: Object.keys(R).length, np: (K.periods || K.periodsY).length };
}

function render() {
  const box = $('bc-list'); box.replaceChildren();
  if (!FILES.length) { box.appendChild(el('p', { class: 'note' }, 'Chưa có file nào.')); }
  const rep = Object.fromEntries((RESULT?.report || []).map((r) => [r.code, r]));
  const t = el('table', { class: 'bc-tbl' });
  if (FILES.length) {
    const h = el('tr'); ['Mã', 'File', 'Ngành', 'Kết quả', ''].forEach((x) => h.appendChild(el('th', {}, x))); t.appendChild(h);
  }
  FILES.forEach((f, i) => {
    const r = rep[f.code], tr = el('tr');
    tr.appendChild(el('td', { class: 'b' }, f.code || '?'));
    tr.appendChild(el('td', { class: 'muted' }, f.file.name));
    const tdS = el('td');
    if (f.kpi) {
      tdS.textContent = 'KPI riêng';
      tr.appendChild(tdS);
      tr.appendChild(el('td', {}, `${f.kpi.n} chỉ tiêu · ${f.kpi.np} kỳ · đến ${f.kpi.asOf}${f.kpi.periodsY ? ` · có số năm (${f.kpi.periodsY.length} năm)` : ''}`));
      const x = el('button', { class: 'mini', type: 'button' }, 'Bỏ'); x.onclick = () => { FILES.splice(i, 1); RESULT = null; render(); };
      tr.appendChild(el('td', {}, '')).appendChild(x); t.appendChild(tr); return;
    }
    if (r?.status === 'new' || f.needInfo) {
      f.needInfo = true;
      const sel = el('select', {}); [['', '— chọn ngành —'], ['bank', 'Ngân hàng'], ['securities', 'Chứng khoán'], ['production', 'Sản xuất'], ['realestate', 'Bất động sản']].forEach(([v, n]) => {
        const o = el('option', { value: v }, n); if (v === (f.sector || '')) o.selected = true; sel.appendChild(o);
      });
      sel.onchange = () => { f.sector = sel.value || null; };
      const nm = el('input', { placeholder: 'Tên đầy đủ công ty (theo CafeF)', value: f.name || '' }); nm.oninput = () => { f.name = nm.value.trim(); };
      tdS.append(sel, nm);
    } else tdS.textContent = r?.sector ? SECTOR[r.sector] : '';
    tr.appendChild(tdS);
    const tdR = el('td');
    if (f.err) { tdR.className = 'bad'; tdR.textContent = f.err; }
    else if (r?.status === 'ok') tdR.textContent = `${r.lastQuarter} · ${r.changed ? r.changed + ' ô số liệu thay đổi' : 'không đổi'}${r.new ? ' · mã mới' : ''}`;
    else if (r?.status === 'error') { tdR.className = 'bad'; tdR.textContent = r.msg; }
    else if (r?.status === 'new') { tdR.className = 'warn'; tdR.textContent = r.msg; }
    tr.appendChild(tdR);
    const x = el('button', { class: 'mini', type: 'button' }, 'Bỏ'); x.onclick = () => { FILES.splice(i, 1); RESULT = null; render(); };
    tr.appendChild(el('td', {}, '')).appendChild(x);
    t.appendChild(tr);
  });
  if (FILES.length) box.appendChild(t);
  const nB = FILES.filter((f) => !f.err && f.vc).length, nK = FILES.filter((f) => !f.err && f.kpi).length;
  $('bc-calc').disabled = !nB;
  const okN = (RESULT?.report || []).filter((r) => r.status === 'ok').length;
  $('bc-push').disabled = !((RESULT && okN && Object.keys(RESULT.files).length) || (nK && !nB));
  $('bc-msg').textContent = RESULT ? `${okN} mã đã tính xong · ${Object.keys(RESULT.files).length} file dữ liệu sẽ cập nhật${nK ? ` · ${nK} file KPI riêng` : ''}`
    : (nK && !nB ? `${nK} file KPI riêng — bấm Cập nhật lên web` : '');
  renderCheck();
}

// ngày trong tên file Vietcap (MÃ_BCTC_8_12_2026.xlsx) — cùng 1 mã thì giữ file mới nhất
const dateOf = (name) => { const m = name.match(/_(\d{1,2})_(\d{1,2})_(\d{4})\.xlsx$/i); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; };

// mở file .zip (nhiều file BCTC) thành danh sách file .xlsx
async function unzip(file) {
  const z = window.XLSX.CFB.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
  const out = [];
  z.FullPaths.forEach((p, i) => {
    const e = z.FileIndex[i], name = p.split('/').pop();
    if (e && e.type === 2 && e.content && /\.xlsx$/i.test(name) && !name.startsWith('~$')) out.push(new File([e.content], name));
  });
  return out;
}

async function addFiles(list) {
  RESULT = null;
  const all = [];
  for (const file of list) {
    if (/\.zip$/i.test(file.name)) {
      $('bc-msg').textContent = 'Đang mở file zip…';
      try { all.push(...await unzip(file)); } catch (e) { ctx.toast('Không mở được ' + file.name + ': ' + e.message); }
    } else if (/\.xlsx$/i.test(file.name)) all.push(file);
  }
  all.sort((a, b) => dateOf(a.name) - dateOf(b.name));
  let i = 0;
  for (const file of all) {
    if (++i % 10 === 0) { $('bc-msg').textContent = `Đang đọc file ${i}/${all.length}…`; await new Promise((r) => setTimeout(r, 0)); }
    const code = codeOf(file.name);
    const f = { file, code };
    try {
      const vc = await readXlsx(file);
      if (isBctc(vc)) f.vc = vc;
      else if ((f.kpi = parseKpi(vc))) { /* file KPI riêng */ }
      else f.err = 'Không phải file BCTC Vietcap, cũng không phải file KPI riêng (sheet Data: hàng 1 năm, hàng 2 tháng/quý)';
      if (!code) f.err = 'Không đọc được mã từ tên file (cần bắt đầu bằng mã, ví dụ MWG_….xlsx)';
    } catch (e) { f.err = e.message; }
    FILES = FILES.filter((x) => !(x.code === code && !!x.kpi === !!f.kpi)); FILES.push(f);
  }
  FILES.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
  $('bc-msg').textContent = '';
  render();
}

async function loadEngine(status) {
  if (PY) return PY;
  status('Đang tải bộ tính (lần đầu khoảng 10–20 giây)…');
  if (!window.loadPyodide) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = PYODIDE + 'pyodide.js'; s.onload = ok; s.onerror = () => no(new Error('Không tải được bộ tính — kiểm tra mạng rồi thử lại')); document.head.appendChild(s); });
  const py = await window.loadPyodide({ indexURL: PYODIDE });
  for (const f of ENGINE) py.FS.writeFile(f, await (await fetch(`scripts/engine/${f}?v=${window.TFIN_VERSION || ''}`, { cache: 'no-store' })).text());
  py.runPython('import sys; sys.path.insert(0, ".")');
  PY = py; return py;
}

// ── Kiểm tra số trước khi cập nhật lên web (Khoa 17/12) ─────────────────────────
// 1) mã vừa thả chưa có quý mới nhất của ngành; 2) số dư chính đổi bất thường so với quý trước (>±30%);
// 3) độ phủ quý mới nhất của từng ngành sau khi cập nhật (vd Q4/2026: 15/28 NH đã có số).
let OLD = null, CHECK = null;
const CHK_KEYS = { // số dư ổn định — biến động >30%/quý hiếm khi xảy ra nếu file đúng
  bank: ['VCSH thuộc về công ty mẹ'],
  securities: ['VCSH thuộc về cổ đông công ty mẹ'],
  realestate: ['Vốn chủ sở hữu', 'NỢ PHẢI TRẢ'],
  production: ['Tổng tài sản', 'VCSH'],
};
const SEC_NAME = { bank: 'Ngân hàng', securities: 'Chứng khoán', realestate: 'BĐS', production: 'Sản xuất' };
function checkResult(res, old) {
  const codes = new Set((res.report || []).filter((r) => r.status === 'ok').map((r) => r.code));
  const warn = [], cover = [];
  Object.keys(SEC_NAME).forEach((sec) => {
    const p = `data/sectors/${sec}.json`, txt = res.files[p] || old[p]; if (!txt) return;
    const D = JSON.parse(txt), Q = D.quarters, n = Q.length - 1, ents = D.entities.map((e) => e.code);
    const anyS = (k) => D.series[k] || {};
    const lastOf = (c) => { let j = -1; CHK_KEYS[sec].forEach((k) => { const a = anyS(k)[c] || []; for (let i = a.length - 1; i > j; i--) if (a[i] != null) { j = i; break; } }); return j; };
    const have = ents.filter((c) => lastOf(c) === n);
    cover.push({ sec, q: Q[n], have: have.length, total: ents.length, missing: ents.filter((c) => lastOf(c) !== n) });
    if (!res.files[p]) return;
    const OD = old[p] ? JSON.parse(old[p]) : null;
    ents.filter((c) => codes.has(c)).forEach((c) => {
      const j = lastOf(c);
      /* mã chưa có quý mới nhất: không cảnh báo từng mã (mùa báo cáo sẽ ra hàng trăm dòng) — đã gộp ở dòng độ phủ mỗi ngành */
      if (j < 1) return;
      CHK_KEYS[sec].forEach((k) => { const a = anyS(k)[c] || [], v = a[j], u = a[j - 1];
        if (v == null || u == null || Math.abs(u) < 1) return;
        const g = v / u - 1; if (Math.abs(g) > 0.3) warn.push({ lv: 'warn', code: c, msg: `${k}: ${Q[j - 1].replace(' ', '/')} ${Math.round(u).toLocaleString('vi-VN')} → ${Q[j].replace(' ', '/')} ${Math.round(v).toLocaleString('vi-VN')} tỷ (${g > 0 ? '+' : ''}${(g * 100).toFixed(0)}% so với quý trước) — biến động lớn, xem lại nếu không có lý do (tăng vốn, sáp nhập…)` }); });
      // số quý cũ bị đổi so với bản đang chạy trên web (Vietcap sửa số / file lỗi)
      if (OD) CHK_KEYS[sec].forEach((k) => { const a = anyS(k)[c] || [], b = ((OD.series[k] || {})[c]) || [];
        OD.quarters.forEach((q, i) => { const jn = Q.indexOf(q); if (jn < 0 || jn >= n) return; const v = a[jn], u = b[i];
          if (v != null && u != null && Math.abs(u) >= 1 && Math.abs(v / u - 1) > 0.1) warn.push({ lv: 'bad', code: c, msg: `${k} ${q.replace(' ', '/')} đổi từ ${Math.round(u).toLocaleString('vi-VN')} thành ${Math.round(v).toLocaleString('vi-VN')} tỷ so với số đang có trên web — kiểm tra lại file` }); }); });
    });
  });
  return { warn, cover };
}
function renderCheck() {
  let box = $('bc-check');
  if (!box) { box = el('div', { id: 'bc-check' }); $('bc-list').after(box); }
  box.replaceChildren();
  if (!CHECK || !RESULT) return;
  const { warn, cover } = CHECK;
  const h = el('div', { class: 'note', style: 'margin:10px 0 4px;font-weight:600;color:var(--text-primary)' }, warn.length ? `Kiểm tra trước khi cập nhật: ${warn.length} điểm cần xem` : 'Kiểm tra trước khi cập nhật: không thấy gì bất thường ✓');
  box.appendChild(h);
  warn.forEach((w) => box.appendChild(el('div', { class: w.lv === 'bad' ? 'bad' : 'warn', style: 'font-size:13px;margin:2px 0' }, `• ${w.code} — ${w.msg}`)));
  cover.filter((c) => c.have < c.total).forEach((c) => box.appendChild(el('div', { class: 'muted', style: 'font-size:13px;margin:2px 0' },
    `${SEC_NAME[c.sec]} ${c.q.replace(' ', '/')}: ${c.have}/${c.total} mã đã có số${c.missing.length <= 12 ? ` · chưa có: ${c.missing.join(', ')}` : ''} — số toàn ngành quý này sẽ thiếu các mã chưa báo cáo`)));
}

async function calc() {
  const status = (m) => { $('bc-msg').textContent = m; };
  $('bc-calc').disabled = true; $('bc-push').disabled = true;
  try {
    const py = await loadEngine(status);
    status('Đang lấy dữ liệu hiện tại từ GitHub…');
    const data = {};
    await Promise.all(DATA.map(async (p) => { const g = await ctx.api.get(p); if (!g) throw new Error('Thiếu file ' + p); data[p] = g.text; }));
    status('Đang tính lại…');
    const jobs = FILES.filter((f) => !f.err && f.vc).map((f) => ({ code: f.code, vc: f.vc, sector: f.sector || null, name: f.name || null }));
    py.globals.set('JOBS', JSON.stringify(jobs)); py.globals.set('DATA', JSON.stringify(data));
    const out = py.runPython(`
import json, admin_api
_d = json.loads(DATA)
json.dumps(admin_api.run(json.loads(JOBS), lambda p: _d[p]), ensure_ascii=False)`);
    RESULT = JSON.parse(out); OLD = data;
    try { CHECK = checkResult(RESULT, OLD); } catch (e) { CHECK = null; console.error(e); }
    FILES.forEach((f) => { const r = RESULT.report.find((x) => x.code === f.code); if (r && r.status !== 'new') f.needInfo = false; });
  } catch (e) { RESULT = null; ctx.toast(e.message); console.error(e); }
  render();
}

// file KPI riêng -> data/kpi/<MÃ>.json (giữ phần biểu đồ đã dựng) + data/kpi/index.json
async function kpiFiles(list = FILES) {
  const K = list.filter((f) => !f.err && f.kpi); if (!K.length) return {};
  const out = {}, g = await ctx.api.get('data/kpi/index.json'), idx = g ? JSON.parse(g.text) : { codes: [] };
  for (const f of K) {
    const p = `data/kpi/${f.code}.json`, old = await ctx.api.get(p), o = old ? JSON.parse(old.text) : {};
    const { n, np, ...data } = f.kpi;
    out[p] = JSON.stringify({ code: f.code, ...data, charts: o.charts || [] });
    if (!idx.codes.includes(f.code)) { idx.codes.push(f.code); idx.codes.sort(); }
    f.noCharts = !(o.charts || []).length;
  }
  out['data/kpi/index.json'] = JSON.stringify(idx);
  return out;
}

/* File KPI gốc (.xlsx) cất trong data/source/kpi/<MÃ>.xlsx + data/source/index.json để lần sau tải về điền tiếp.
   Mỗi mã giữ 1 bản mới nhất. */
const SRC = 'data/source/index.json';
const toB64 = async (file) => { const b = new Uint8Array(await file.arrayBuffer()); let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(x); };
async function sourceFiles(list = FILES) {
  const K = list.filter((f) => !f.err && f.kpi); if (!K.length) return [];
  const g = await ctx.api.get(SRC), idx = g ? JSON.parse(g.text) : { files: [] }, now = new Date().toISOString().slice(0, 10), out = [];
  for (const f of K) {
    const path = `data/source/kpi/${f.code}.xlsx`;
    out.push({ path, b64: await toB64(f.file) });
    idx.files = idx.files.filter((x) => x.code !== f.code);
    idx.files.push({ code: f.code, kind: 'KPI riêng', path, name: f.file.name, updated: now, asOf: f.kpi.asOf });
  }
  idx.files.sort((a, b) => a.code.localeCompare(b.code));
  out.push({ path: SRC, text: JSON.stringify(idx, null, 1) });
  return out;
}
/* Thẻ "File KPI riêng" (Khoa 17/12): ô tải lên + nút Cập nhật lên web RIÊNG, tách khỏi phần BCTC Vietcap ở trên.
   File KPI không cần bộ tính — đọc file, lưu số + file gốc, xong. */
let KFILES = []; // [{ file, code, kpi?, err? }]
let SAVED = { files: [] };
async function addKpi(list) {
  for (const file of list) {
    if (!/\.xlsx$/i.test(file.name)) { KFILES.push({ file, code: codeOf(file.name), err: 'Chỉ nhận file .xlsx' }); continue; }
    const code = codeOf(file.name), f = { file, code };
    try {
      const vc = await readXlsx(file);
      if (isBctc(vc)) f.err = 'Đây là file BCTC Vietcap — thả ở ô "Cập nhật BCTC" phía trên';
      else if (!(f.kpi = parseKpi(vc))) f.err = 'Không đọc được số liệu — cần sheet Data: hàng 1 năm, hàng 2 tháng/quý, cột A tên chỉ tiêu';
      if (!code) f.err = 'Tên file phải bắt đầu bằng mã, ví dụ MWG_so_luong_cua_hang.xlsx';
    } catch (e) { f.err = e.message; }
    KFILES = KFILES.filter((x) => x.code !== code); KFILES.push(f);
  }
  KFILES.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
  drawSaved();
}
async function pushKpi() {
  const ok = KFILES.filter((f) => !f.err && f.kpi); if (!ok.length) return;
  const btn = $('kp-push'), msg = $('kp-msg'); btn.disabled = true; msg.textContent = 'Đang đẩy lên GitHub…';
  try {
    const kf = await kpiFiles(ok), src = await sourceFiles(ok);
    await ctx.commitFiles(Object.keys(kf).map((p) => ({ path: p, text: kf[p] })).concat(src), `Thủy Trần Invest: cập nhật KPI ${ok.map((f) => f.code).join(', ')}`);
    const noCh = ok.filter((f) => f.noCharts).map((f) => f.code);
    ctx.toast(noCh.length ? `Đã lưu số liệu ${noCh.join(', ')} — mã này chưa có biểu đồ KPI, nhờ dựng biểu đồ để hiện lên web` : 'Đã cập nhật — web đổi số sau khoảng 1–3 phút');
    const done = ok.map((f) => f.code).join(', ');
    KFILES = []; await renderSaved(); $('kp-msg').textContent = `Đã cập nhật ${done} — web đổi số sau khoảng 1–3 phút.`;
  } catch (e) { ctx.toast(e.message); btn.disabled = false; msg.textContent = ''; }
}
export async function renderSaved() {
  const box = $('bc-saved'); if (!box) return;
  try { const g = await ctx.api.get(SRC); SAVED = g ? JSON.parse(g.text) : { files: [] }; } catch (e) { SAVED = { files: [] }; }
  drawSaved();
}
function drawSaved() {
  const box = $('bc-saved'); if (!box) return;
  const idx = SAVED;
  // ô tải lên riêng
  const inp = el('input', { type: 'file', accept: '.xlsx', multiple: '', hidden: '' });
  inp.onchange = () => { addKpi([...inp.files]); inp.value = ''; };
  const dz = el('div', { class: 'bc-drop kp-drop', tabindex: '0', role: 'button', 'aria-label': 'Tải lên file KPI riêng' });
  dz.append(el('b', {}, 'Tải lên file KPI riêng'), el('span', {}, 'kéo-thả hoặc bấm để chọn file .xlsx (MÃ_….xlsx) — file mới tự thay bản cũ cùng mã'), inp);
  dz.onclick = (e) => { if (e.target !== inp) inp.click(); };
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); addKpi([...e.dataTransfer.files]); });
  // file chờ cập nhật
  const pend = el('div', {});
  if (KFILES.length) {
    const pt = el('table', { class: 'bc-tbl' }), ph = el('tr');
    ['Mã', 'File chờ cập nhật', 'Số liệu', ''].forEach((x) => ph.appendChild(el('th', {}, x))); pt.appendChild(ph);
    KFILES.forEach((f, i) => {
      const tr = el('tr'), old = idx.files.find((x) => x.code === f.code);
      tr.append(el('td', { class: 'b' }, f.code || '?'), el('td', { class: 'muted' }, f.file.name));
      tr.appendChild(f.err ? el('td', { class: 'bad' }, f.err)
        : el('td', {}, `${f.kpi.n} chỉ tiêu · đến ${f.kpi.asOf}${old ? ` (bản đang lưu: đến ${old.asOf || '?'})` : ' · mã mới'}`));
      const x = el('button', { class: 'mini', type: 'button' }, 'Bỏ'); x.onclick = () => { KFILES.splice(i, 1); drawSaved(); };
      tr.appendChild(el('td', {})).appendChild(x); pt.appendChild(tr);
    });
    pend.appendChild(pt);
  }
  const ok = KFILES.filter((f) => !f.err && f.kpi).length;
  const pushBtn = el('button', { class: 'btn', id: 'kp-push', type: 'button' }, ok ? `Cập nhật ${ok} file lên web` : 'Cập nhật lên web');
  pushBtn.disabled = !ok; pushBtn.onclick = pushKpi;
  const bar = el('div', { class: 'kp-bar' }); bar.append(el('span', { id: 'kp-msg', class: 'muted' }, ''), pushBtn);
  // bảng file đã lưu
  const t = el('table', { class: 'bc-tbl' }), h = el('tr');
  ['Mã', 'File', 'Số liệu đến', 'Cập nhật', ''].forEach((x) => h.appendChild(el('th', {}, x))); t.appendChild(h);
  idx.files.forEach((x) => {
    const tr = el('tr');
    tr.append(el('td', { class: 'b' }, x.code), el('td', { class: 'muted' }, x.name), el('td', {}, x.asOf || ''), el('td', {}, x.updated.split('-').reverse().join('/')));
    const a = el('a', { class: 'mini', href: `${x.path}?t=${Date.now()}`, download: x.name }, 'Tải về');
    const ed = el('button', { class: 'mini', type: 'button' }, 'Sửa số'); ed.onclick = () => openKpiEditor(x);
    const td = el('td', { class: 'kp-act' }); td.append(ed, a); tr.appendChild(td); t.appendChild(tr);
  });
  box.replaceChildren(el('h3', {}, 'File KPI riêng'),
    el('p', { class: 'note' }, 'Số liệu riêng từng mã (sản lượng, số cửa hàng…). Tải về bản đang lưu → điền thêm số trong sheet Data (giữ nguyên tên chỉ tiêu cột A) → tải lên lại ở ô dưới → bấm Cập nhật lên web. Không cần Tính lại.'),
    dz, pend, bar, el('h3', { style: 'margin-top:16px' }, 'File đã lưu'));
  box.appendChild(idx.files.length ? t : el('p', { class: 'note' }, 'Chưa có file nào được lưu.'));
}

/* ── B68 (Khoa 18/12): Sửa số file KPI ngay trên Admin ─────────────────────────────────────
   Mở file KPI đang lưu → bảng như Excel (ô nhập tay sửa được, ô công thức khoá & tự tính lại bằng xleval) →
   thêm kỳ mới (chép công thức cột trước) → xoá sheet không dùng → đổi tên file → lưu: ghi lại .xlsx + số trên web.
   Biểu đồ Excel bên trong file không được giữ khi lưu (web tự dựng chart từ số). */
const KE = { wb: null, entry: null, sheet: null, dirty: false, calc: false, added: 0, edited: 0 };
async function rawGet(path) {
  const GH = JSON.parse(localStorage.getItem('tfin_admin_github') || 'null');
  if (GH) {
    const url = `https://api.github.com/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(GH.branch)}&t=${Date.now()}`;
    const r = await fetch(url, { cache: 'no-store', headers: { Authorization: `Bearer ${GH.token}`, Accept: 'application/vnd.github.raw' } });
    if (r.ok) return r.arrayBuffer();
  }
  const r = await fetch(`${path}?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('Không tải được file ' + path); return r.arrayBuffer();
}
const XU = () => window.XLSX.utils;
const isWS = (n) => KE.wb.Sheets[n] && KE.wb.Sheets[n]['!type'] !== 'chart';
const vnum = (v, z) => { if (typeof v !== 'number') return v == null ? '' : String(v); if (z && /%/.test(z)) return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(v * 100) + '%';
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 4 }).format(v); };
const pnum = (t) => { t = String(t).trim(); if (!t) return null; const pc = /%$/.test(t); t = t.replace(/%$/, '').replace(/\s/g, '');
  if (/^-?[\d.]*,\d+$/.test(t) || /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); const n = Number(t); return isFinite(n) ? (pc ? n / 100 : n) : String(t); };
// dời cột các tham chiếu tương đối trong công thức (bỏ qua chuỗi "..." và tên sheet '...')
function shiftF(f, dc) {
  return f.split(/("(?:[^"]|"")*"|'(?:[^']|'')*'!)/).map((seg, i) => (i % 2 ? seg
    : seg.replace(/(^|[^A-Za-z0-9_.$])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(A-Za-z_])/g, (m, pre, d1, col, d2, row) => (d1 ? m
      : pre + col.replace(/.+/, (c) => XU().encode_col(XU().decode_col(c) + dc)) + d2 + row)))).join('');
}
const refsSheet = (n) => Object.keys(KE.wb.Sheets).some((o) => o !== n && isWS(o) && Object.entries(KE.wb.Sheets[o]).some(([k, c]) => k[0] !== '!' && c.f && (c.f.includes(`'${n.replace(/'/g, "''")}'!`) || c.f.includes(`${n}!`))));
function sheetRows(n) { const ws = KE.wb.Sheets[n]; if (!ws['!ref']) return { rg: null, rows: [] };
  const rg = XU().decode_range(ws['!ref']); const rows = [];
  for (let r = 0; r <= rg.e.r; r++) { const a = []; for (let c = 0; c <= rg.e.c; c++) { const x = ws[XU().encode_cell({ r, c })]; a.push(x && x.t !== 'e' ? x.v : null); } rows.push(a); }
  return { rg, rows }; }
async function keRecalc(status) {
  const py = await loadEngine(status); status('Đang tính lại công thức…');
  const S = {};
  for (const n of KE.wb.SheetNames) { if (!isWS(n)) continue; const ws = KE.wb.Sheets[n], v = {}, f = {};
    for (const k of Object.keys(ws)) { if (k[0] === '!') continue; const a = XU().decode_cell(k), key = (a.r + 1) + ',' + (a.c + 1), c = ws[k];
      if (c.f) f[key] = c.f; else if (c.v != null && c.t !== 'e') v[key] = c.v; }
    S[n] = { v, f }; }
  py.globals.set('KE_S', JSON.stringify(S));
  const out = JSON.parse(await py.runPythonAsync(`
import json, xleval
_S = json.loads(KE_S)
_sh = {n: {'v': {tuple(map(int, k.split(','))): x for k, x in s['v'].items()}, 'f': {tuple(map(int, k.split(','))): x for k, x in s['f'].items()}} for n, s in _S.items()}
_bk = xleval.Book(_sh); _o = {}
for _n, _s in _sh.items():
    for _k in _s['f']:
        _v = _bk.get(_n, *_k)
        _o[_n + '\\t' + str(_k[0]) + ',' + str(_k[1])] = '#ERR' if isinstance(_v, xleval.XErr) else (0 if _v is None else _v)
json.dumps(_o)`));
  for (const [k, v] of Object.entries(out)) { const [n, rc] = k.split('\t'), [r, c] = rc.split(',').map(Number), cell = KE.wb.Sheets[n][XU().encode_cell({ r: r - 1, c: c - 1 })];
    delete cell.w; if (v === '#ERR') { cell.t = 's'; cell.v = ''; } else if (typeof v === 'boolean') { cell.t = 'b'; cell.v = v; } else if (typeof v === 'number') { cell.t = 'n'; cell.v = v; } else { cell.t = 's'; cell.v = String(v); } }
  KE.calc = true;
}
function keAddPeriod() {
  const n = KE.sheet, ws = KE.wb.Sheets[n], { rg, rows } = sheetRows(n); if (!rg) return;
  // tìm hàng tiêu đề kỳ (có thể không nằm ở hàng 1 — ví dụ HPG: tiêu đề ở hàng 4–5)
  let hr = -1, h = null;
  for (let r = 0; r < Math.min(rows.length - 1, 12) && !h; r++) { const x = hdr(rows[r], rows[r + 1]); if (x && x.cols.length >= 2) { hr = r; h = x; } }
  const cell = (r, c) => ws[XU().encode_cell({ r, c })];
  if (h) { // sheet đã dựng sẵn cột kỳ còn trống -> gõ thẳng, không thêm cột
    const hasData = (c) => rows.slice(hr + h.n).some((row) => num(row[c]) != null && !(cell(rows.indexOf(row), c) || {}).f);
    let lastD = -1; h.cols.forEach(([c], i) => { if (hasData(c)) lastD = i; });
    if (lastD >= 0 && lastD < h.cols.length - 1) { keDraw(`Sheet đã có sẵn cột kỳ ${h.cols[lastD + 1][1]} → ${h.cols[h.cols.length - 1][1]} (đang trống) — gõ số thẳng vào cột ${XU().encode_col(h.cols[lastD + 1][0])}.`); return; }
  }
  const last = h ? h.cols[h.cols.length - 1][0] : rg.e.c;
  let dst = last + 1; for (let r = 0; r <= rg.e.r; r++) if (cell(r, dst)) { dst = rg.e.c + 1; break; }
  const top = h ? hr + h.n : 1;
  for (let r = 0; r <= rg.e.r; r++) { const src = cell(r, last); const at = XU().encode_cell({ r, c: dst });
    if (src && src.f) ws[at] = { t: 'n', v: 0, f: shiftF(src.f, dst - last), ...(src.z ? { z: src.z } : {}) };
    else if (src && src.z && r >= top) ws[at] = { t: 'z', z: src.z }; }
  const nextP = (p) => { const m = p.match(PER); if (!m) return null; const T = m[1].toUpperCase(), k = +m[2], y = +m[3], mx = T === 'Q' ? 4 : 12;
    return k < mx ? `${T}${k + 1}/${y}` : `${T}1/${y + 1}`; };
  const put = (r, v) => { ws[XU().encode_cell({ r, c: dst })] = typeof v === 'number' ? { t: 'n', v } : { t: 's', v }; };
  let lab = '';
  if (h && h.n === 1 && PER.test(h.cols[h.cols.length - 1][1])) { const lp = tok(rows[hr][last]), np = nextP(h.cols[h.cols.length - 1][1]); lab = np; put(hr, lp.includes('/') ? np : np.replace('/', ' ')); }
  else if (h && h.n === 2) { const np = nextP(h.cols[h.cols.length - 1][1]), m = np.match(PER), y = +m[3], k = +m[2]; lab = np;
    const r1v = rows[hr + 1][last], isQ = /^q/i.test(tok(r1v)), isT = /^t/i.test(tok(r1v));
    put(hr + 1, typeof r1v === 'number' ? k : (isQ ? 'Q' : isT ? 'T' : '') + k);
    if (k === 1) put(hr, y); else (ws['!merges'] || []).forEach((mg) => { if (mg.s.r === hr && mg.e.r === hr && mg.e.c === last && dst === last + 1) mg.e.c = dst; }); }
  else if (h && h.cols.every(([, p]) => /^\d+$/.test(p))) { lab = String(+h.cols[h.cols.length - 1][1] + 1); put(hr, +lab); }
  ws['!ref'] = XU().encode_range({ s: rg.s, e: { r: rg.e.r, c: Math.max(rg.e.c, dst) } });
  KE.added++; KE.dirty = true; KE.calc = false;
  keDraw(`Đã thêm cột ${lab ? 'kỳ ' + lab + ' ' : ''}ở cột ${XU().encode_col(dst)} — điền số vào ô trắng rồi bấm Tính lại.`);
  const w = document.querySelector('.ke-wrap'); if (w) w.scrollLeft = w.scrollWidth;
}
// cập nhật số các ô công thức ngay tại chỗ (không vẽ lại bảng → giữ vị trí cuộn và ô đang gõ)
function keFill() { const ws = KE.wb.Sheets[KE.sheet]; document.querySelectorAll('.ke-grid td.f').forEach((td) => { const x = ws[td.dataset.a]; td.textContent = x ? vnum(x.v, x.z) : ''; }); }
// B68b (Khoa 18/12): sửa ô xong tự tính lại (chờ 0,6 giây sau lần gõ cuối)
function keAuto() {
  clearTimeout(keAuto.t);
  keAuto.t = setTimeout(async () => { const m = $('ke-msg'); try { await keRecalc((x) => { if (m) m.textContent = x; }); keFill(); if ($('ke-msg')) $('ke-msg').textContent = 'Đã tự tính lại các ô công thức — sửa tiếp hoặc bấm Lưu & cập nhật lên web.'; } catch (e) { if (m) m.textContent = e.message; } }, 600);
}
function keDraw(msg) {
  const W0 = document.querySelector('.ke-wrap'), sc = W0 ? [W0.scrollLeft, W0.scrollTop] : null;
  const M = $('ke-modal'); if (!M) return;
  const tabs = el('div', { class: 'ke-tabs' });
  KE.wb.SheetNames.filter(isWS).forEach((n) => { const b = el('button', { type: 'button', class: 'ke-tab' + (n === KE.sheet ? ' on' : '') }, n); b.onclick = () => { KE.sheet = n; keDraw('Đã chuyển sheet'); const w = document.querySelector('.ke-wrap'); if (w) { w.scrollLeft = 0; w.scrollTop = 0; } }; tabs.appendChild(b); });
  const ws = KE.wb.Sheets[KE.sheet], { rg, rows: RR } = sheetRows(KE.sheet);
  KE.hdrEnd = 1; for (let r = 0; r < Math.min(RR.length - 1, 12); r++) { const x = hdr(RR[r], RR[r + 1]); if (x && x.cols.length >= 2) { KE.hdrEnd = r + x.n; break; } }
  const tb = el('table', { class: 'ke-grid' });
  if (rg) {
    const hr = el('tr'); hr.appendChild(el('th', {}, '')); for (let c = 0; c <= rg.e.c; c++) hr.appendChild(el('th', {}, XU().encode_col(c))); tb.appendChild(hr);
    for (let r = 0; r <= rg.e.r; r++) {
      const tr = el('tr'); tr.appendChild(el('th', {}, String(r + 1)));
      for (let c = 0; c <= rg.e.c; c++) {
        const a = XU().encode_cell({ r, c }), x = ws[a], td = el('td', {});
        if (x && x.f) { td.className = 'f'; td.dataset.a = a; td.textContent = vnum(x.v, x.z); td.title = '=' + x.f; }
        else if (c === 0 || r < KE.hdrEnd) { td.className = 'lab'; td.textContent = x ? (typeof x.v === 'number' ? String(x.v) : x.v ?? '') : ''; }
        else { const inp = el('input', { value: x ? vnum(x.v, x.z) : '' }); inp.onchange = () => { const v = pnum(inp.value);
            if (v == null) delete ws[a]; else ws[a] = typeof v === 'number' ? { t: 'n', v, ...(x && x.z ? { z: x.z } : {}) } : { t: 's', v };
            KE.edited++; KE.dirty = true; KE.calc = false; inp.classList.add('ch'); keAuto(); };
          td.appendChild(inp); }
        tr.appendChild(td);
      }
      tb.appendChild(tr);
    }
  }
  const canDel = KE.wb.SheetNames.filter(isWS).length > 1 && !refsSheet(KE.sheet);
  const del = el('button', { type: 'button', class: 'mini' }, 'Xoá sheet này'); del.disabled = !canDel;
  del.title = canDel ? '' : 'Sheet đang được sheet khác dùng công thức — không xoá được';
  del.onclick = () => { if (del.dataset.c !== '1') { del.dataset.c = '1'; del.textContent = 'Bấm lần nữa để xoá'; return; }
    const n = KE.sheet; delete KE.wb.Sheets[n]; KE.wb.SheetNames = KE.wb.SheetNames.filter((x) => x !== n); KE.sheet = KE.wb.SheetNames.find(isWS); KE.dirty = true; keDraw(`Đã xoá sheet "${n}".`); };
  const add = el('button', { type: 'button', class: 'btn ghost' }, '+ Thêm kỳ'); add.onclick = keAddPeriod;
  const rc = el('button', { type: 'button', class: 'btn ghost' }, 'Tính lại'); rc.onclick = async () => { rc.disabled = true; try { await keRecalc((m) => { $('ke-msg').textContent = m; }); keFill(); $('ke-msg').textContent = 'Đã tính lại — kiểm tra số rồi bấm Lưu & cập nhật lên web.'; } catch (e) { ctx.toast(e.message); } rc.disabled = false; };
  const sv = el('button', { type: 'button', class: 'btn' }, 'Lưu & cập nhật lên web'); sv.onclick = () => keSave(sv);
  const nm = el('input', { id: 'ke-name', class: 'ke-name', value: $('ke-name') ? $('ke-name').value : KE.entry.name });
  const x = el('button', { type: 'button', class: 'ke-x', 'aria-label': 'Đóng' }, '×'); x.onclick = () => M.remove();
  const head = el('div', { class: 'ke-head' }); head.append(el('b', {}, `Sửa số · ${KE.entry.code}`), el('span', { class: 'muted' }, 'Tên file'), nm, x);
  const tools = el('div', { class: 'ke-tools' }); tools.append(add, del, el('span', { class: 'ke-leg' }, '□ ô trắng: gõ số · ▦ ô xám: công thức, tự tính'));
  const foot = el('div', { class: 'ke-foot' }); foot.append(el('span', { id: 'ke-msg', class: 'muted' }, msg || ''), rc, sv);
  const wrap = el('div', { class: 'ke-wrap' }); wrap.appendChild(tb);
  M.querySelector('.ke-box').replaceChildren(head, tabs, tools, wrap, foot);
  if (sc && msg !== undefined && !/sheet/.test(msg || '')) { wrap.scrollLeft = sc[0]; wrap.scrollTop = sc[1]; }
}
async function keSave(btn) {
  const msg = (m) => { $('ke-msg').textContent = m; };
  const name = ($('ke-name').value || '').trim().replace(/\.xlsx$/i, '') + '.xlsx';
  if (codeOf(name) !== KE.entry.code) { msg(`Tên file phải bắt đầu bằng mã ${KE.entry.code}, ví dụ ${KE.entry.code}_san_luong.xlsx`); return; }
  btn.disabled = true;
  try {
    if (!KE.calc) await keRecalc(msg);
    msg('Đang tạo file…');
    const buf = window.XLSX.write(KE.wb, { bookType: 'xlsx', type: 'array', cellStyles: false });
    const file = new File([buf], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const kpi = parseKpi(await readXlsx(file)); if (!kpi) throw new Error('Sau khi sửa không đọc được số liệu KPI — kiểm tra lại hàng tiêu đề kỳ');
    const f = { file, code: KE.entry.code, kpi };
    msg('Đang đẩy lên GitHub…');
    const kf = await kpiFiles([f]), src = await sourceFiles([f]);
    await ctx.commitFiles(Object.keys(kf).map((p) => ({ path: p, text: kf[p] })).concat(src), `Thủy Trần Invest: sửa số KPI ${KE.entry.code} (đến ${kpi.asOf})`);
    ctx.toast(`Đã cập nhật ${KE.entry.code} — số liệu đến ${kpi.asOf}, web đổi sau khoảng 1–3 phút`);
    $('ke-modal').remove(); await renderSaved();
  } catch (e) { msg(e.message); btn.disabled = false; }
}
async function openKpiEditor(entry) {
  document.getElementById('ke-modal')?.remove();
  const M = el('div', { id: 'ke-modal', class: 'ke-modal' }), box = el('div', { class: 'ke-box' }); box.appendChild(el('p', { class: 'muted' }, 'Đang mở file…')); M.appendChild(box); document.body.appendChild(M);
  try {
    const buf = await rawGet(entry.path);
    KE.wb = window.XLSX.read(buf, { type: 'array', cellFormula: true, cellNF: true, cellStyles: false });
    KE.entry = entry; KE.dirty = false; KE.calc = true; KE.added = 0; KE.edited = 0;
    const low = (n) => n.trim().toLowerCase(), ns = KE.wb.SheetNames.filter(isWS);
    KE.sheet = ns.find((n) => ['theo tháng', 'theo quý', 'data'].includes(low(n)) || low(n).startsWith('số liệu')) || ns[0];
    keDraw('Sửa ô trắng, bấm Tính lại để xem các ô công thức đổi theo, rồi Lưu & cập nhật lên web. Biểu đồ Excel trong file sẽ không được giữ.');
  } catch (e) { box.replaceChildren(el('p', { class: 'bad' }, e.message)); }
}

async function push() {
  const files = { ...(RESULT?.files || {}) };
  const codes = (RESULT?.report || []).filter((r) => r.status === 'ok').map((r) => r.code);
  $('bc-push').disabled = true; $('bc-msg').textContent = 'Đang đẩy lên GitHub…';
  try {
    const kf = await kpiFiles(); Object.assign(files, kf);
    const src = await sourceFiles(); // file Excel gốc để lần sau tải về
    const kc = FILES.filter((f) => !f.err && f.kpi).map((f) => f.code), noCh = FILES.filter((f) => f.kpi && f.noCharts).map((f) => f.code);
    if (noCh.length) ctx.toast(`Đã lưu số liệu ${noCh.join(', ')} — mã này chưa có biểu đồ KPI, nhờ dựng biểu đồ để hiện lên web`);
    // B76: mã mới → thêm vào danh sách của nút "Tải BCTC TTI" (tools/vietcap-codes.js)
    try {
      const CF = 'tools/vietcap-codes.js', g = await ctx.api.get(CF);
      const cur = g ? JSON.parse((g.text.match(/=\s*(\[[^\]]*\])/) || [])[1] || '[]') : [];
      const add = codes.filter((c) => !cur.includes(c));
      if (add.length) files[CF] = '/* Danh sách mã cho nút "Tải BCTC TTI" — Admin tự cập nhật khi thêm mã mới. */\nwindow.__TTI_CODES = ' + JSON.stringify(cur.concat(add)) + ';\n';
    } catch (e) { /* không chặn việc cập nhật số */ }
    const paths = Object.keys(files);
    const label = [codes.length ? 'BCTC ' + codes.join(', ') : '', kc.length ? 'KPI ' + kc.join(', ') : ''].filter(Boolean).join(' · ');
    await ctx.commitFiles(paths.map((p) => ({ path: p, text: files[p] })).concat(src), `Thủy Trần Invest: cập nhật ${label}`);
    codes.push(...kc);
    ctx.toast('Đã cập nhật — web đổi số sau khoảng 1–3 phút');
    $('bc-msg').textContent = `Đã cập nhật ${codes.length} mã lên web.`;
    FILES = []; RESULT = null; render(); $('bc-msg').textContent = `Đã cập nhật ${codes.join(', ')} — web đổi số sau khoảng 1–3 phút.`;
    if (src.length) setTimeout(renderSaved, 1500);
  } catch (e) { ctx.toast(e.message); render(); }
}

export function initBctc(c) {
  ctx = c;
  const dz = $('bc-drop'), inp = $('bc-file');
  dz.onclick = () => inp.click();
  inp.onchange = () => { addFiles([...inp.files]); inp.value = ''; };
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
  $('bc-calc').onclick = calc; $('bc-push').onclick = push;
  render();
}
