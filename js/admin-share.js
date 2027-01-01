// B211: Mục "Thị phần môi giới HOSE" (trong Cập nhật BCTC) — mỗi quý HOSE công bố top 10 CTCK, nhập vào đây để chart
// "Thị phần môi giới trên HOSE" (Số liệu → Chứng khoán → Tổng quan) cập nhật. Lưu ở data/macro/thi_phan_moi_gioi_hose.json
import { $, el } from './lib/dom.js?v=202701011539';

const FILE = 'data/macro/thi_phan_moi_gioi_hose.json';
let ctx, M = null, SHA = null, SAVED = '';

const qKey = (q) => { const [a, y] = q.slice(1).split('/'); return +y * 10 + +a; };
const today = () => new Date().toISOString().slice(0, 10);
const pct = (v) => v.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// mã viết tắt HOSE dùng trong bảng → mã dùng trên web (để đường của cùng 1 công ty nối liền qua các quý)
const ALIAS = { VNDS: 'VND', VNDIRECT: 'VND', VIETCAP: 'VCI', VCSC: 'VCI', VPBANKS: 'VPBS', VPBANK: 'VPBS', TCX: 'TCBS', HCM: 'HSC', VDS: 'VDSC', FTS: 'FPTS', VCK: 'VPS', MIRAE: 'MAS' };

function dirty() {
  const d = JSON.stringify(M) !== SAVED;
  $('sh-save').disabled = !d;
  $('sh-msg').textContent = d ? 'Có thay đổi chưa lưu' : 'Đã lưu';
  $('sh-msg').classList.toggle('dirty', d);
}

function render() {
  const box = $('sh-rows'); box.replaceChildren();
  const qs = Object.keys(M.q).sort((a, b) => qKey(b) - qKey(a));
  const show = $('sh-all').checked ? qs : qs.slice(0, 6);
  const t = el('table', { class: 'bc-tbl' }), hr = el('tr');
  ['Quý', 'Top 10 (mã · thị phần %)', 'Tổng', 'Nguồn', ''].forEach((x) => hr.appendChild(el('th', {}, x))); t.appendChild(hr);
  show.forEach((q) => {
    const r = M.q[q], tr = el('tr');
    const sum = r.top.reduce((s, x) => s + x[1], 0);
    const ed = el('button', { type: 'button', class: 'mini' }, 'Sửa'); ed.onclick = () => edit(q);
    const del = el('button', { type: 'button', class: 'mini' }, 'Xóa');
    del.onclick = () => { if (window.confirm(`Xóa số ${q}?`)) { delete M.q[q]; render(); dirty(); } };
    tr.append(el('td', { class: 'b' }, q), el('td', {}, r.top.map((x) => `${x[0]} ${pct(x[1])}`).join(' · ')), el('td', {}, pct(sum) + '%'),
      el('td', { class: 'muted' }, `${r.src || ''}${r.at ? ' · ' + r.at.split('-').reverse().join('/') : ''}`));
    const act = el('td', {}); act.append(ed, ' ', del); tr.appendChild(act); t.appendChild(tr);
  });
  box.appendChild(t);
}

// dán 10 dòng kiểu "VPS 11,54%" (hoặc chép nguyên bảng HOSE: cột mã viết tắt + cột thị phần)
function parseTop(text) {
  const out = [];
  text.split(/\n|;/).forEach((line) => {
    const m = line.match(/([A-Za-z][A-Za-z0-9]{1,9})\s*[:\t ]\s*(\d{1,2}[.,]\d{1,2})\s*%?\s*$/);
    if (!m) return;
    const code = m[1].toUpperCase();
    out.push([ALIAS[code] || code, +m[2].replace(',', '.')]);
  });
  return out;
}

function edit(q0) {
  const q = q0 || (window.prompt('Quý cần nhập (ví dụ Q4/2026):') || '').trim().toUpperCase();
  if (!/^Q[1-4]\/\d{4}$/.test(q)) { if (q) ctx.toast('Quý phải có dạng Q4/2026'); return; }
  const cur = M.q[q] ? M.q[q].top.map((x) => `${x[0]} ${pct(x[1])}`).join('\n') : '';
  const txt = window.prompt(`Top 10 thị phần môi giới HOSE ${q} — mỗi công ty 1 dòng "MÃ thị_phần", ví dụ:\nVPS 11,54\nSSI 11,09\n(có thể dán cách nhau bằng dấu ;)`, cur.replace(/\n/g, '; '));
  if (txt == null) return;
  const top = parseTop(txt);
  if (top.length !== 10) { ctx.toast(`Đọc được ${top.length} công ty — cần đủ 10 dòng "MÃ thị_phần"`); return; }
  top.sort((a, b) => b[1] - a[1]);
  M.q[q] = { ...(M.q[q] || {}), top, src: 'Nhập tay (bảng HOSE)', at: today() };
  render(); dirty();
  ctx.toast(`${q}: tổng top 10 = ${pct(top.reduce((s, x) => s + x[1], 0))}% — so với số tổng HOSE công bố trước khi Lưu`);
}

async function save() {
  $('sh-save').disabled = true; $('sh-msg').textContent = 'Đang lưu lên GitHub…';
  try {
    M.updated = today();
    const q = Object.fromEntries(Object.entries(M.q).sort((a, b) => qKey(a[0]) - qKey(b[0])));
    const out = { ...M, q };
    const j = await ctx.api.putText(FILE, JSON.stringify(out, null, 1) + '\n', SHA, 'Thủy Trần Invest: cập nhật thị phần môi giới HOSE');
    SHA = j.content.sha; M = out; SAVED = JSON.stringify(M); dirty();
    ctx.toast('Đã lưu — chart cập nhật sau khoảng 1–3 phút');
  } catch (e) { ctx.toast(e.message); dirty(); }
}

export async function renderShare() {
  const box = $('bc-share'); if (!box) return;
  const bar = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0' });
  const all = el('label', { class: 'muted', style: 'margin-left:8px;display:inline-flex;align-items:center;gap:4px;flex-direction:row' });
  all.append(el('input', { type: 'checkbox', id: 'sh-all', style: 'width:auto;margin:0' }), 'Hiện tất cả các quý');
  bar.append(el('button', { type: 'button', class: 'btn ghost', id: 'sh-add' }, 'Thêm quý'),
    el('button', { type: 'button', class: 'btn', id: 'sh-save', disabled: '' }, 'Lưu'), all, el('span', { id: 'sh-msg', class: 'muted' }, 'Đang tải…'));
  box.replaceChildren(el('h3', {}, 'Thị phần môi giới HOSE'),
    el('p', { class: 'note' }, 'Mỗi quý HOSE công bố top 10 công ty chứng khoán có thị phần môi giới lớn nhất (thường đầu tháng sau quý). Bấm "Thêm quý", dán 10 dòng "MÃ thị_phần" (ví dụ VPS 11,54), kiểm tra tổng top 10 khớp số HOSE rồi bấm Lưu. Dùng cho chart Thị phần môi giới ở Số liệu → Chứng khoán → Tổng quan.'),
    bar, el('div', { id: 'sh-rows' }));
  $('sh-add').onclick = () => edit(); $('sh-save').onclick = save; $('sh-all').onchange = render;
  try { const g = await ctx.api.get(FILE); M = g ? JSON.parse(g.text) : null; SHA = g ? g.sha : null; } catch (e) { M = null; SHA = null; }
  if (!M || !M.q) M = { note: 'Top 10 thị phần môi giới HOSE theo quý (%).', unit: '%', q: {} };
  SAVED = JSON.stringify(M); render(); dirty();
}

export function initShare(c) { ctx = c; }
