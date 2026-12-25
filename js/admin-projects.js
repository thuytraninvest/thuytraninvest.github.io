// B177 (Khoa 22/12): Dữ liệu dự án BĐS / KCN — tải Excel từng mã (xuất từ số đang chạy trên web), sửa, tải lên lại → cập nhật tab "Dự án" / "Dự án KCN".
// Số trên web lưu ở data/projects/<MÃ>.json (+ index.json). File Excel luôn được dựng lại từ JSON nên không cần cất file gốc.
// Mỗi dự án có cột "Cập nhật" + "Người cập nhật": dòng nào đổi số mà để nguyên 2 cột này thì tự ghi ngày hôm nay + "Admin".
import { $, el } from './lib/dom.js?v=202612252143';

let ctx = null; // { api, toast, commitFiles }
let IDX = null; // data/projects/index.json
let PEND = []; // [{ code, loai, file, data?, old?, diff?, err? }]

const TT = {
  kcn: [['cho_thue', 'Đang cho thuê'], ['trien_khai', 'Đang giải phóng mặt bằng / xây hạ tầng'], ['chu_truong', 'Đã có chủ trương / pháp lý'], ['tuong_lai', 'Quỹ đất tương lai'], ['lap_day', 'Đã lấp đầy'], ['lien_doanh', 'Liên doanh, liên kết']],
  nha_o: [['mo_ban', 'Đang bán / bàn giao'], ['trien_khai', 'Đang xây / sắp mở bán'], ['phap_ly', 'Đang hoàn thiện pháp lý'], ['tuong_lai', 'Quỹ đất tương lai'], ['chuyen_nhuong', 'Chuyển nhượng / thoái vốn'], ['da_xong', 'Đã bàn giao xong']],
};
const LOAI = { kcn: 'Khu công nghiệp', nha_o: 'Nhà ở' };
// cột sheet "Dự án": [khoá JSON, tiêu đề, kiểu]  (n = số, s = chữ, tt = trạng thái)
const COLS = {
  kcn: [['ten', 'Tên dự án', 's'], ['tinh', 'Tỉnh / thành', 's'], ['tt', 'Trạng thái', 'tt'], ['tong', 'Tổng diện tích (ha)', 'n'], ['tp', 'Đất thương phẩm (ha)', 'n'],
    ['con', 'Còn lại cho thuê (ha)', 'n'], ['ld', 'Lấp đầy (%)', 'n'], ['gia', 'Giá thuê (USD/m²/chu kỳ)', 'n'], ['sh', 'Sở hữu (%)', 'n'], ['gc', 'Ghi chú', 's'], ['src', 'Nguồn (mã ở sheet Nguồn)', 's']],
  nha_o: [['ten', 'Tên dự án', 's'], ['tinh', 'Tỉnh / thành', 's'], ['tt', 'Trạng thái', 'tt'], ['dt', 'Quy mô (ha)', 'n'], ['sp', 'Sản phẩm', 's'],
    ['sh', 'Sở hữu (%)', 'n'], ['gc', 'Tiến độ / ghi chú', 's'], ['src', 'Nguồn (mã ở sheet Nguồn)', 's']],
};
const META = [['cn', 'Cập nhật (dd/mm/yyyy)'], ['by', 'Người cập nhật']];
const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
const XU = () => window.XLSX.utils;
const s = (v) => (v == null ? '' : String(v).trim());

/* ---------- JSON -> Excel ---------- */
function toWorkbook(K) {
  const C = COLS[K.loai], wb = XU().book_new();
  const head = [...C.map((c) => c[1]), ...META.map((m) => m[1])];
  const rows = K.p.map((p) => [...C.map(([k, , t]) => (t === 'tt' ? (TT[K.loai].find((x) => x[0] === p.tt) || [, p.tt])[1] : p[k] == null ? null : p[k])), p.cn || K.cap_nhat || '', p.by || 'Claude']);
  const ws = XU().aoa_to_sheet([head, ...rows]);
  ws['!cols'] = head.map((h, i) => ({ wch: i === 0 ? 34 : /Ghi chú|Tiến độ|Sản phẩm/.test(h) ? 48 : /Trạng thái/.test(h) ? 30 : 14 }));
  ws['!autofilter'] = { ref: XU().encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: head.length - 1 } }) };
  XU().book_append_sheet(wb, ws, 'Dự án');
  const tom = [['Tóm tắt (mỗi dòng 1 câu, hiện ngay dưới tiêu đề)'], ...K.tom.map((t) => [t])];
  tom.push([], ['Nguồn của phần tóm tắt (mã nguồn, cách nhau bằng dấu phẩy)'], [(K.tomsrc || []).join(', ')], [], ['Ghi chú cuối bảng (tuỳ chọn)'], [K.note || '']);
  const wt = XU().aoa_to_sheet(tom); wt['!cols'] = [{ wch: 120 }]; XU().book_append_sheet(wb, wt, 'Tóm tắt');
  const src = [['Mã nguồn', 'Tên nguồn', 'Ngày', 'Link'], ...Object.entries(K.src || {}).map(([k, v]) => [k, v.t || '', v.d || '', v.u || ''])];
  const wsrc = XU().aoa_to_sheet(src); wsrc['!cols'] = [{ wch: 14 }, { wch: 60 }, { wch: 12 }, { wch: 70 }]; XU().book_append_sheet(wb, wsrc, 'Nguồn');
  const guide = [[`Hướng dẫn — ${K.code} (${LOAI[K.loai]})`], [],
    ['1. Sheet "Dự án": mỗi dòng 1 dự án. Thêm dòng = thêm dự án; xoá dòng = bỏ dự án khỏi web. Không đổi tên/thứ tự cột.'],
    ['2. Cột số: chỉ ghi số (không ghi chữ "ha", "%"). Lấp đầy / sở hữu ghi 72,4 nghĩa là 72,4%. Để trống nếu chưa có số.'],
    ['3. Cột "Trạng thái" chỉ nhận một trong các giá trị:'], ...TT[K.loai].map(([, l]) => ['    • ' + l]),
    ['4. "Cập nhật" / "Người cập nhật": dòng nào sửa số mà để nguyên 2 cột này thì Admin tự ghi ngày hôm nay + "Admin".'],
    ['5. Sheet "Nguồn": mã nguồn (vd. acbs_kbc) + tên + ngày + link; cột "Nguồn" ở sheet Dự án ghi mã nguồn tương ứng.'],
    ['6. Xong: Admin → Cập nhật BCTC → thẻ "Dữ liệu dự án BĐS / KCN" → bấm "Tải lên" ở dòng mã này → xem kiểm tra → Cập nhật lên web.']];
  const wg = XU().aoa_to_sheet(guide); wg['!cols'] = [{ wch: 120 }]; XU().book_append_sheet(wb, wg, 'Hướng dẫn');
  return wb;
}

/* ---------- Excel -> JSON (kèm kiểm tra) ---------- */
function fromWorkbook(wb, code, loai, old) {
  const C = COLS[loai], err = [], warn = [];
  const sh = wb.Sheets['Dự án']; if (!sh) throw new Error('Không thấy sheet "Dự án"');
  const A = XU().sheet_to_json(sh, { header: 1, raw: true, defval: null, blankrows: false });
  const head = (A[0] || []).map(s), want = [...C.map((c) => c[1]), ...META.map((m) => m[1])];
  want.forEach((h, i) => { if (head[i] !== h) err.push(`Cột ${String.fromCharCode(65 + i)} phải là "${h}" (đang là "${head[i] || 'trống'}") — đừng đổi tên/thứ tự cột`); });
  if (err.length) return { err };
  const ttOf = (v) => { const t = s(v).toLowerCase(); const m = TT[loai].find(([k, l]) => k === t || l.toLowerCase() === t); return m ? m[0] : null; };
  const toNum = (v) => { if (v == null || s(v) === '') return null; if (typeof v === 'number') return v; let t = s(v).replace(/\s|%|ha$/gi, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, ''); t = t.replace(',', '.'); const n = Number(t); return isFinite(n) ? n : NaN; };
  const P = [];
  A.slice(1).forEach((r, i) => {
    const ln = i + 2; if (!r.some((v) => s(v))) return;
    const p = {};
    C.forEach(([k, h, t], j) => {
      const v = r[j];
      if (t === 'tt') { const x = ttOf(v); if (!x) err.push(`Dòng ${ln}: trạng thái "${s(v)}" không hợp lệ`); else p.tt = x; return; }
      if (t === 'n') { const n = toNum(v); if (Number.isNaN(n)) err.push(`Dòng ${ln}: cột "${h}" phải là số (đang là "${s(v)}")`); else if (n != null) p[k] = Math.round(n * 100) / 100; return; }
      if (s(v)) p[k] = s(v);
    });
    if (!p.ten) err.push(`Dòng ${ln}: thiếu tên dự án`);
    if (!p.tinh) err.push(`Dòng ${ln}: thiếu tỉnh / thành`);
    ['ld', 'sh'].forEach((k) => { if (p[k] != null && (p[k] < 0 || p[k] > 100)) err.push(`Dòng ${ln}: ${k === 'ld' ? 'lấp đầy' : 'sở hữu'} ${p[k]} phải từ 0 đến 100`); });
    if (loai === 'kcn' && p.con != null && p.tp != null && p.con > p.tp) warn.push(`Dòng ${ln} (${p.ten}): còn lại ${p.con} ha lớn hơn đất thương phẩm ${p.tp} ha`);
    const cn = r[C.length], by = r[C.length + 1];
    p.cn = typeof cn === 'number' ? XU().format_cell({ t: 'n', v: cn, z: 'dd/mm/yyyy' }) : s(cn); p.by = s(by);
    P.push(p);
  });
  const names = P.map((p) => p.ten); names.forEach((n, i) => { if (names.indexOf(n) !== i) err.push(`Dự án "${n}" bị trùng tên`); });
  // Tóm tắt
  const T = XU().sheet_to_json(wb.Sheets['Tóm tắt'] || XU().aoa_to_sheet([]), { header: 1, raw: false, defval: '' });
  const tom = []; let tomsrc = [], note = '', part = 'tom';
  T.slice(1).forEach((r) => { const a = s(r[0]); if (/^Nguồn của phần tóm tắt/.test(a)) { part = 'src'; return; } if (/^Ghi chú cuối bảng/.test(a)) { part = 'note'; return; } if (!a) return;
    if (part === 'tom') tom.push(a); else if (part === 'src') tomsrc = tomsrc.concat(a.split(/[,;]/).map(s).filter(Boolean)); else note = note ? note + ' ' + a : a; });
  if (!tom.length) err.push('Sheet "Tóm tắt" chưa có câu nào');
  // Nguồn
  const N = XU().sheet_to_json(wb.Sheets['Nguồn'] || XU().aoa_to_sheet([]), { header: 1, raw: false, defval: '' }), src = {};
  N.slice(1).forEach((r) => { const k = s(r[0]); if (!k) return; src[k] = { t: s(r[1]), d: s(r[2]), ...(s(r[3]) ? { u: s(r[3]) } : {}) }; });
  P.forEach((p) => { if (p.src && !src[p.src]) warn.push(`${p.ten}: mã nguồn "${p.src}" chưa có trong sheet Nguồn`); });
  if (!Object.keys(src).length) warn.push('Sheet "Nguồn" đang trống — web sẽ không ghi được nguồn');
  // so với bản đang chạy: dòng đổi số mà để nguyên ngày/người -> tự ghi hôm nay + Admin
  const key = (p) => JSON.stringify(C.map(([k]) => p[k] ?? null));
  const O = new Map(((old && old.p) || []).map((p) => [p.ten, p]));
  let add = 0, chg = 0;
  P.forEach((p) => { const o = O.get(p.ten);
    if (!o) { add++; if (!p.cn || p.cn === s(old && old.cap_nhat)) p.cn = today(); if (!p.by || p.by === 'Claude') p.by = 'Admin'; return; }
    if (key(o) !== key(p)) { chg++; if (p.cn === s(o.cn || old.cap_nhat)) p.cn = today(); if (p.by === s(o.by || 'Claude')) p.by = 'Admin'; }
    if (!p.cn) p.cn = o.cn || old.cap_nhat; if (!p.by) p.by = o.by || 'Claude'; });
  const del = [...O.keys()].filter((n) => !P.some((p) => p.ten === n));
  const changed = add || chg || del.length || JSON.stringify(tom) !== JSON.stringify((old && old.tom) || []) || JSON.stringify(tomsrc) !== JSON.stringify((old && old.tomsrc) || []) || note !== s(old && old.note) || JSON.stringify(src) !== JSON.stringify((old && old.src) || {});
  const out = { code, loai, cap_nhat: changed ? today() : (old && old.cap_nhat) || today(), tom, ...(tomsrc.length ? { tomsrc } : {}), ...(note ? { note } : {}), src, p: P };
  return { data: out, err, warn, diff: { add, chg, del, n: P.length, changed } };
}


/* ---------- B187 (Khoa 23/12): Sửa số ngay trên Admin (không cần tải Excel về) ----------
   Mở bảng giống Excel: sheet Dự án (mỗi dòng 1 dự án, trạng thái chọn từ danh sách), Tóm tắt, Nguồn.
   Lưu = dựng lại workbook → chạy đúng bộ kiểm tra của "Tải lên" (fromWorkbook) → đẩy lên web. */
const PE = { code: null, loai: null, old: null, J: null, tab: 'p', dirty: false };
const fmtN = (v) => (v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v));
function peClose() { if (PE.dirty && !confirm('Còn thay đổi chưa lưu — đóng và bỏ thay đổi?')) return; $('pe-modal')?.remove(); }
function peInput(val, on, cls) { const i = el('input', { value: val ?? '' }); if (cls) i.className = cls; i.oninput = () => { on(i.value); PE.dirty = true; i.classList.add('ch'); }; return i; }
function peDraw(msg) {
  const M = $('pe-modal'); if (!M) return; const J = PE.J, C = COLS[PE.loai];
  const head = el('div', { class: 'ke-head' }), x = el('button', { type: 'button', class: 'ke-x', 'aria-label': 'Đóng' }, '×'); x.onclick = peClose;
  head.append(el('b', {}, `Sửa số dự án · ${PE.code}`), el('span', { class: 'muted' }, LOAI[PE.loai]), x);
  const tabs = el('div', { class: 'ke-tabs' });
  [['p', `Dự án (${J.p.length})`], ['t', 'Tóm tắt'], ['n', `Nguồn (${J.srcRows.length})`]].forEach(([k, l]) => { const b = el('button', { type: 'button', class: 'ke-tab' + (PE.tab === k ? ' on' : '') }, l); b.onclick = () => { PE.tab = k; peDraw(''); }; tabs.appendChild(b); });
  const tools = el('div', { class: 'ke-tools' }), wrap = el('div', { class: 'ke-wrap' });
  if (PE.tab === 'p') {
    const add = el('button', { type: 'button', class: 'btn ghost' }, '+ Thêm dự án'); add.onclick = () => { J.p.push({ tt: TT[PE.loai][0][0] }); PE.dirty = true; peDraw('Đã thêm 1 dòng ở cuối bảng.'); const w = document.querySelector('.ke-wrap'); if (w) w.scrollTop = w.scrollHeight; };
    tools.append(add, el('span', { class: 'ke-leg' }, 'Cột số chỉ ghi số (72,4 = 72,4%). Dòng nào đổi số, ngày cập nhật tự ghi hôm nay.'));
    const t = el('table', { class: 'ke-grid pe-grid' }), hr = el('tr'); hr.appendChild(el('th', {}, '')); C.forEach(([, h]) => hr.appendChild(el('th', {}, h))); hr.appendChild(el('th', {}, 'Cập nhật')); hr.appendChild(el('th', {}, '')); t.appendChild(hr);
    J.p.forEach((p, i) => {
      const tr = el('tr'); tr.appendChild(el('th', {}, String(i + 1)));
      C.forEach(([k, , ty]) => { const td = el('td', { class: ty === 's' ? 'txt' : '' });
        if (ty === 'tt') { const sel = el('select', {}); TT[PE.loai].forEach(([v, l]) => { const o = el('option', { value: v }, l); if (v === p.tt) o.selected = true; sel.appendChild(o); }); sel.onchange = () => { p.tt = sel.value; PE.dirty = true; sel.classList.add('ch'); }; td.appendChild(sel); }
        else td.appendChild(peInput(fmtN(p[k]), (v) => { p[k] = v; }, ty === 's' ? 'l' : ''));
        tr.appendChild(td); });
      tr.appendChild(el('td', { class: 'f' }, p.cn || ''));
      const del = el('button', { type: 'button', class: 'mini' }, 'Xoá'); del.onclick = () => { if (del.dataset.c !== '1') { del.dataset.c = '1'; del.textContent = 'Bấm lần nữa'; return; } J.p.splice(i, 1); PE.dirty = true; peDraw(`Đã xoá "${p.ten || 'dòng ' + (i + 1)}".`); };
      const tdd = el('td', { class: 'f' }); tdd.appendChild(del); tr.appendChild(tdd); t.appendChild(tr);
    });
    wrap.appendChild(t);
  } else if (PE.tab === 't') {
    const ta = el('textarea', { class: 'pe-ta', rows: '8' }); ta.value = J.tom.join('\n'); ta.oninput = () => { J.tom = ta.value.split('\n'); PE.dirty = true; };
    const ts = peInput((J.tomsrc || []).join(', '), (v) => { J.tomsrc = v.split(/[,;]/).map((z) => z.trim()).filter(Boolean); }, 'pe-line');
    const nt = el('textarea', { class: 'pe-ta', rows: '3' }); nt.value = J.note || ''; nt.oninput = () => { J.note = nt.value.trim(); PE.dirty = true; };
    const fm = el('div', { class: 'pe-form' }); // el() chỉ nhận chữ -> gắn con bằng append
    fm.append(el('b', {}, 'Tóm tắt — mỗi dòng 1 câu, hiện ngay dưới tiêu đề tab'), ta, el('b', {}, 'Nguồn của phần tóm tắt (mã nguồn, cách nhau bằng dấu phẩy)'), ts, el('b', {}, 'Ghi chú cuối bảng (tuỳ chọn)'), nt);
    wrap.append(fm);
  } else {
    const add = el('button', { type: 'button', class: 'btn ghost' }, '+ Thêm nguồn'); add.onclick = () => { J.srcRows.push(['', '', '', '']); PE.dirty = true; peDraw(''); };
    tools.append(add, el('span', { class: 'ke-leg' }, 'Mã nguồn ghi ở cột "Nguồn" của sheet Dự án, ví dụ acbs_kbc.'));
    const t = el('table', { class: 'ke-grid pe-grid' }), hr = el('tr'); ['', 'Mã nguồn', 'Tên nguồn', 'Ngày', 'Link', ''].forEach((h) => hr.appendChild(el('th', {}, h))); t.appendChild(hr);
    J.srcRows.forEach((r, i) => { const tr = el('tr'); tr.appendChild(el('th', {}, String(i + 1)));
      r.forEach((v, j) => { const td = el('td', { class: 'txt' }); td.appendChild(peInput(v, (z) => { r[j] = z; }, 'l')); tr.appendChild(td); });
      const del = el('button', { type: 'button', class: 'mini' }, 'Xoá'); del.onclick = () => { J.srcRows.splice(i, 1); PE.dirty = true; peDraw(''); };
      const tdd = el('td', { class: 'f' }); tdd.appendChild(del); tr.appendChild(tdd); t.appendChild(tr); });
    wrap.appendChild(t);
  }
  const sv = el('button', { type: 'button', class: 'btn' }, 'Lưu & cập nhật lên web'); sv.onclick = () => peSave(sv);
  const foot = el('div', { class: 'ke-foot' }); foot.append(el('div', { id: 'pe-msg', class: 'muted', style: 'flex:1' }, msg || ''), sv);
  M.querySelector('.ke-box').replaceChildren(head, tabs, tools, wrap, foot);
}
async function peSave(btn) {
  const m = $('pe-msg'), J = PE.J;
  const K = { code: PE.code, loai: PE.loai, cap_nhat: (PE.old && PE.old.cap_nhat) || '', tom: J.tom.map(s).filter(Boolean), tomsrc: J.tomsrc || [], note: J.note || '',
    src: Object.fromEntries(J.srcRows.filter((r) => s(r[0])).map((r) => [s(r[0]), { t: s(r[1]), d: s(r[2]), ...(s(r[3]) ? { u: s(r[3]) } : {}) }])),
    p: J.p.filter((p) => COLS[PE.loai].some(([k, , t]) => t !== 'tt' && s(p[k]))) };
  const r = fromWorkbook(toWorkbook(K), PE.code, PE.loai, PE.old);
  if ((r.err || []).length) { m.replaceChildren(el('div', { class: 'bad' }, 'Chưa lưu được — sửa các chỗ sau:'), ...r.err.slice(0, 8).map((x) => el('div', { class: 'bad' }, '• ' + x))); return; }
  if (!r.diff.changed) { m.textContent = 'Không có gì thay đổi so với bản đang chạy trên web.'; return; }
  btn.disabled = true; m.textContent = 'Đang đẩy lên GitHub…';
  try {
    const idx = (await getJSONFile('data/projects/index.json')) || { codes: {} }; idx.codes[PE.code] = PE.loai; idx.cap_nhat = today();
    await ctx.commitFiles([{ path: `data/projects/${PE.code}.json`, text: JSON.stringify(r.data) }, { path: 'data/projects/index.json', text: JSON.stringify(idx, null, 1) }],
      `Thủy Trần Invest: sửa số dự án ${PE.code} (thêm ${r.diff.add}, sửa ${r.diff.chg}, bỏ ${r.diff.del.length})`);
    ctx.toast(`Đã cập nhật dự án ${PE.code} — web đổi sau khoảng 1–3 phút${(r.warn || []).length ? ' · có ' + r.warn.length + ' lưu ý' : ''}`);
    PE.dirty = false; $('pe-modal')?.remove(); await renderProjects();
  } catch (e) { m.textContent = e.message; btn.disabled = false; }
}
async function openEditor(code, loai) {
  $('pe-modal')?.remove();
  const M = el('div', { id: 'pe-modal', class: 'ke-modal' }), box = el('div', { class: 'ke-box' }); box.appendChild(el('p', { class: 'muted' }, 'Đang mở…')); M.appendChild(box); document.body.appendChild(M);
  try {
    const old = await getJSONFile(`data/projects/${code}.json`); if (!old) throw new Error('Chưa có dữ liệu dự án cho ' + code);
    Object.assign(PE, { code, loai, old, tab: 'p', dirty: false,
      J: { p: JSON.parse(JSON.stringify(old.p)), tom: [...(old.tom || [])], tomsrc: [...(old.tomsrc || [])], note: old.note || '', srcRows: Object.entries(old.src || {}).map(([k, v]) => [k, v.t || '', v.d || '', v.u || '']) } });
    peDraw('Sửa trực tiếp trong bảng, xong bấm Lưu & cập nhật lên web.');
  } catch (e) { box.replaceChildren(el('p', { class: 'bad' }, e.message)); }
}

/* ---------- giao diện ---------- */
async function getJSONFile(path) { const g = await ctx.api.get(path); return g ? JSON.parse(g.text) : null; }
async function download(code) {
  try {
    const K = await getJSONFile(`data/projects/${code}.json`); if (!K) throw new Error('Chưa có dữ liệu dự án cho ' + code);
    window.XLSX.writeFile(toWorkbook(K), `${code}_du_an.xlsx`);
  } catch (e) { ctx.toast(e.message); }
}
async function upload(code, loai, file) {
  const f = { code, loai, file };
  try {
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Chỉ nhận file .xlsx');
    const wb = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const old = await getJSONFile(`data/projects/${code}.json`).catch(() => null);
    Object.assign(f, { old }, fromWorkbook(wb, code, loai, old));
  } catch (e) { f.err = [e.message]; }
  PEND = PEND.filter((x) => x.code !== code); PEND.push(f); draw();
}
async function push() {
  const ok = PEND.filter((f) => f.data && !(f.err || []).length && f.diff.changed); if (!ok.length) return;
  const btn = $('pj-push'); btn.disabled = true; $('pj-msg').textContent = 'Đang đẩy lên GitHub…';
  try {
    const idx = (await getJSONFile('data/projects/index.json')) || { codes: {} };
    ok.forEach((f) => { idx.codes[f.code] = f.loai; }); idx.cap_nhat = today();
    const files = ok.map((f) => ({ path: `data/projects/${f.code}.json`, text: JSON.stringify(f.data) })).concat([{ path: 'data/projects/index.json', text: JSON.stringify(idx, null, 1) }]);
    await ctx.commitFiles(files, `Thủy Trần Invest: cập nhật dự án ${ok.map((f) => f.code).join(', ')}`);
    const done = ok.map((f) => f.code).join(', '); PEND = []; await renderProjects();
    $('pj-msg').textContent = `Đã cập nhật ${done} — web đổi sau khoảng 1–3 phút.`; ctx.toast('Đã cập nhật dữ liệu dự án');
  } catch (e) { ctx.toast(e.message); btn.disabled = false; $('pj-msg').textContent = ''; }
}
function upBtn(code, loai) {
  const inp = el('input', { type: 'file', accept: '.xlsx', hidden: '' }); inp.onchange = () => { if (inp.files[0]) upload(code, loai, inp.files[0]); inp.value = ''; };
  const b = el('button', { class: 'mini', type: 'button' }, 'Tải lên'); b.onclick = () => inp.click();
  const w = el('span', {}); w.append(b, inp); return w;
}
function draw() {
  const box = $('bc-proj'); if (!box) return;
  const t = el('table', { class: 'bc-tbl' }), h = el('tr');
  ['Mã', 'Loại', 'Cập nhật', ''].forEach((x) => h.appendChild(el('th', {}, x))); t.appendChild(h);
  Object.entries((IDX && IDX.codes) || {}).sort((a, b) => a[0].localeCompare(b[0])).forEach(([code, loai]) => {
    const tr = el('tr'), dl = el('button', { class: 'mini', type: 'button' }, 'Tải Excel'); dl.onclick = () => download(code);
    const ed = el('button', { class: 'mini', type: 'button' }, 'Sửa số'); ed.onclick = () => openEditor(code, loai); // B187
    const td = el('td', { class: 'kp-act' }); td.append(ed, dl, upBtn(code, loai));
    tr.append(el('td', { class: 'b' }, code), el('td', {}, LOAI[loai] || loai), el('td', { class: 'muted', id: 'pj-cn-' + code }, ''), td); t.appendChild(tr);
  });
  // mã mới
  const nc = el('input', { type: 'text', placeholder: 'Mã mới, vd. VRE', maxlength: '3', style: 'width:110px;text-transform:uppercase' });
  const nl = el('select', {}); Object.entries(LOAI).forEach(([k, v]) => nl.appendChild(el('option', { value: k }, v)));
  const nt = el('button', { class: 'mini', type: 'button' }, 'Tải file mẫu');
  nt.onclick = () => { const c = s(nc.value).toUpperCase(); if (!/^[A-Z0-9]{3}$/.test(c)) { ctx.toast('Nhập mã 3 ký tự'); return; }
    window.XLSX.writeFile(toWorkbook({ code: c, loai: nl.value, cap_nhat: today(), tom: ['(Viết 1–2 câu tóm tắt quỹ đất / tình hình dự án)'], src: {}, p: [] }), `${c}_du_an.xlsx`); };
  const nu = el('span', {}); const nuBtn = el('button', { class: 'mini', type: 'button' }, 'Tải lên mã mới'), nuInp = el('input', { type: 'file', accept: '.xlsx', hidden: '' });
  nuBtn.onclick = () => { const c = s(nc.value).toUpperCase(); if (!/^[A-Z0-9]{3}$/.test(c)) { ctx.toast('Nhập mã 3 ký tự trước'); return; } nuInp.click(); };
  nuInp.onchange = () => { if (nuInp.files[0]) upload(s(nc.value).toUpperCase(), nl.value, nuInp.files[0]); nuInp.value = ''; }; nu.append(nuBtn, nuInp);
  const newRow = el('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0' }); newRow.append(el('b', {}, 'Thêm mã mới:'), nc, nl, nt, nu);
  // file chờ cập nhật
  const pend = el('div', {});
  PEND.forEach((f, i) => {
    const c = el('div', { class: 'note', style: 'border:1px solid var(--line,#E2E8E4);border-radius:8px;padding:8px 12px;margin:8px 0' });
    const x = el('button', { class: 'mini', type: 'button', style: 'float:right' }, 'Bỏ'); x.onclick = () => { PEND.splice(i, 1); draw(); };
    c.append(x, el('b', {}, `${f.code} · ${f.file.name}`));
    if ((f.err || []).length) c.append(el('div', { class: 'bad' }, 'Chưa cập nhật được — sửa file rồi tải lên lại:'), ...f.err.slice(0, 12).map((m) => el('div', { class: 'bad' }, '• ' + m)));
    else {
      const d = f.diff; c.append(el('div', {}, d.changed ? `${d.n} dự án · thêm ${d.add} · sửa ${d.chg} · bỏ ${d.del.length}${d.del.length ? ` (${d.del.join(', ')})` : ''}` : 'Không có gì thay đổi so với bản đang chạy trên web.'));
    }
    (f.warn || []).slice(0, 8).forEach((m) => c.append(el('div', { class: 'muted' }, '⚠ ' + m)));
    pend.appendChild(c);
  });
  const ok = PEND.filter((f) => f.data && !(f.err || []).length && f.diff.changed).length;
  const pb = el('button', { class: 'btn', id: 'pj-push', type: 'button' }, ok ? `Cập nhật ${ok} mã lên web` : 'Cập nhật lên web'); pb.disabled = !ok; pb.onclick = push;
  const bar = el('div', { class: 'kp-bar' }); bar.append(el('span', { id: 'pj-msg', class: 'muted' }, ''), pb);
  box.replaceChildren(el('h3', {}, 'Dữ liệu dự án BĐS / KCN'),
    el('p', { class: 'note' }, 'Số trong tab "Dự án" / "Dự án KCN" của từng mã. Sửa nhanh: bấm Sửa số → sửa thẳng trong bảng → Lưu & cập nhật lên web. Sửa nhiều: bấm Tải Excel (luôn là bản đang chạy trên web) → sửa sheet Dự án / Tóm tắt / Nguồn → bấm Tải lên ở đúng dòng mã đó → xem kiểm tra → Cập nhật lên web.'),
    t, newRow, pend, bar);
  // ngày cập nhật từng mã (đọc nhẹ, không chặn giao diện)
  Object.keys((IDX && IDX.codes) || {}).forEach((code) => { getJSONFile(`data/projects/${code}.json`).then((K) => { const c = $('pj-cn-' + code); if (c && K) c.textContent = `${K.cap_nhat || ''} · ${K.p.length} dự án`; }).catch(() => {}); });
}
export async function renderProjects() {
  if (!$('bc-proj')) return;
  try { IDX = await getJSONFile('data/projects/index.json'); } catch (e) { IDX = { codes: {} }; }
  draw();
}
export function initProjects(c) { ctx = c; }
// dùng cho kiểm thử tự động (không ảnh hưởng giao diện)
export const _test = { toWorkbook, fromWorkbook };
