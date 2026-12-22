// Mục "Tín dụng toàn hệ thống" (trong Cập nhật BCTC): lưu bản sao số dư nợ tín dụng toàn hệ thống vào kho
// data/macro/tin_dung_he_thong.json — web đọc file này trước, WiChart chỉ để lấy số mới. Nhập tay thì giữ, không bị WiChart ghi đè.
import { $, el } from './lib/dom.js?v=202612222114';

const FILE = 'data/macro/tin_dung_he_thong.json';
const WICHART = 'https://api.wichart.vn/vietnambiz/vi-mo?name=td';
let ctx, M = null, SHA = null, SAVED = '';

const qKey = (q) => { const [a, y] = q.slice(1).split('/'); return +y * 10 + +a; };
const fmt = (v) => (v == null ? '' : Math.round(v).toLocaleString('vi-VN'));
const parse = (s) => { const t = String(s).replace(/\./g, '').replace(/,/g, '.').trim(); return t === '' ? null : +t; };
const today = () => new Date().toISOString().slice(0, 10);

async function fromWichart() {
  const j = await fetch(WICHART).then((r) => { if (!r.ok) throw new Error('WiChart báo lỗi ' + r.status); return r.json(); });
  const s = ((j.chart && j.chart.series) || j.series || [])[0], m = {};
  (s ? s.data : []).forEach(([t, v]) => { const d = new Date(t + 7 * 3600e3), mo = d.getUTCMonth() + 1;
    if (mo % 3 === 0 && v != null) m[`Q${mo / 3}/${d.getUTCFullYear()}`] = v; });
  if (!Object.keys(m).length) throw new Error('WiChart không trả về số liệu (có thể đã đổi định dạng)');
  return m;
}

function dirty() {
  const d = JSON.stringify(M) !== SAVED;
  $('td-save').disabled = !d;
  $('td-msg').textContent = d ? 'Có thay đổi chưa lưu' : (M && Object.keys(M.q).length ? 'Đã lưu' : 'Chưa có số liệu — bấm "Lấy số mới từ WiChart"');
  $('td-msg').classList.toggle('dirty', d);
}

function render() {
  const box = $('td-rows'); box.replaceChildren();
  const qs = Object.keys(M.q).sort((a, b) => qKey(b) - qKey(a));
  const show = $('td-all').checked ? qs : qs.slice(0, 8);
  const t = el('table', { class: 'bc-tbl' }), h = el('tr');
  ['Quý', 'Dư nợ toàn hệ thống (tỷ đồng)', 'Nguồn', 'Cập nhật', ''].forEach((x) => h.appendChild(el('th', {}, x))); t.appendChild(h);
  show.forEach((q) => {
    const r = M.q[q], tr = el('tr'), inp = el('input', { type: 'text', value: fmt(r.v), inputmode: 'numeric', style: 'width:160px;text-align:right' });
    inp.onchange = () => { const v = parse(inp.value); if (v == null || !isFinite(v)) { inp.value = fmt(r.v); return; } if (v !== r.v) { r.v = v; r.src = 'Nhập tay'; r.at = today(); render(); dirty(); } };
    const del = el('button', { type: 'button', class: 'mini' }, 'Xóa');
    del.onclick = () => { if (window.confirm(`Xóa số ${q}?`)) { delete M.q[q]; render(); dirty(); } };
    tr.append(el('td', { class: 'b' }, q)); tr.appendChild(el('td', {})).appendChild(inp);
    tr.append(el('td', { class: r.src === 'Nhập tay' ? 'b' : 'muted' }, r.src), el('td', {}, (r.at || '').split('-').reverse().join('/')));
    tr.appendChild(el('td', {})).appendChild(del); t.appendChild(tr);
  });
  box.appendChild(t);
}

async function pull() {
  const b = $('td-pull'); b.disabled = true; $('td-msg').textContent = 'Đang lấy số từ WiChart…';
  try {
    const w = await fromWichart(); let add = 0, upd = 0;
    Object.entries(w).forEach(([q, v]) => {
      const r = M.q[q];
      if (r && r.src === 'Nhập tay') return; // số nhập tay giữ nguyên
      if (!r) { M.q[q] = { v, src: 'WiChart', at: today() }; add++; } else if (Math.round(r.v) !== Math.round(v)) { Object.assign(r, { v, src: 'WiChart', at: today() }); upd++; }
    });
    render(); dirty();
    ctx.toast(add || upd ? `WiChart: thêm ${add} quý, sửa ${upd} quý — bấm Lưu để cập nhật lên web` : 'Số đã khớp WiChart, không có gì mới');
  } catch (e) { ctx.toast('Không lấy được từ WiChart: ' + e.message); dirty(); }
  b.disabled = false;
}

function addRow() {
  const q = (window.prompt('Quý cần nhập (ví dụ Q4/2026):') || '').trim().toUpperCase();
  if (!/^Q[1-4]\/\d{4}$/.test(q)) { if (q) ctx.toast('Quý phải có dạng Q4/2026'); return; }
  const v = parse(window.prompt(`Dư nợ toàn hệ thống ${q} (tỷ đồng, ví dụ 21.500.000):`) || '');
  if (v == null || !isFinite(v)) return;
  M.q[q] = { v, src: 'Nhập tay', at: today() }; render(); dirty();
}

async function save() {
  $('td-save').disabled = true; $('td-msg').textContent = 'Đang lưu lên GitHub…';
  try {
    M.updated = today();
    const q = Object.fromEntries(Object.entries(M.q).sort((a, b) => qKey(a[0]) - qKey(b[0])));
    const out = { ...M, q };
    const j = await ctx.api.putText(FILE, JSON.stringify(out, null, 1) + '\n', SHA, 'Thủy Trần Invest: cập nhật tín dụng toàn hệ thống');
    SHA = j.content.sha; M = out; SAVED = JSON.stringify(M); dirty();
    ctx.toast('Đã lưu — web dùng số mới sau khoảng 1–3 phút');
  } catch (e) { ctx.toast(e.message); dirty(); }
}

export async function renderMacro() {
  const box = $('bc-macro'); if (!box) return;
  const bar = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0' });
  const all = el('label', { class: 'muted', style: 'margin-left:8px;display:inline-flex;align-items:center;gap:4px;flex-direction:row' }); all.append(el('input', { type: 'checkbox', id: 'td-all', style: 'width:auto;margin:0' }), 'Hiện tất cả các quý');
  bar.append(el('button', { type: 'button', class: 'btn ghost', id: 'td-pull' }, 'Lấy số mới từ WiChart'),
    el('button', { type: 'button', class: 'btn ghost', id: 'td-add' }, 'Thêm quý (nhập tay)'),
    el('button', { type: 'button', class: 'btn', id: 'td-save', disabled: '' }, 'Lưu'), all, el('span', { id: 'td-msg', class: 'muted' }, 'Đang tải…'));
  box.replaceChildren(el('h3', {}, 'Tín dụng toàn hệ thống'),
    el('p', { class: 'note' }, 'Số dư nợ tín dụng toàn nền kinh tế theo quý (NHNN), dùng cho chart toàn ngành và tỷ trọng của các ngân hàng niêm yết. Web đọc bản lưu trong kho này trước, nên WiChart lỗi thì chart vẫn hiện. Bấm "Lấy số mới từ WiChart" để thêm quý mới; sửa trực tiếp ô số (hoặc "Thêm quý") khi cần nhập tay — số nhập tay được giữ, không bị WiChart ghi đè.'),
    bar, el('div', { id: 'td-rows' }));
  $('td-pull').onclick = pull; $('td-add').onclick = addRow; $('td-save').onclick = save; $('td-all').onchange = render;
  try { const g = await ctx.api.get(FILE); M = g ? JSON.parse(g.text) : null; SHA = g ? g.sha : null; } catch (e) { M = null; SHA = null; }
  if (!M || !M.q) M = { note: 'Dư nợ tín dụng toàn hệ thống cuối quý (tỷ đồng). Nguồn WiChart/NHNN; "Nhập tay" = số do quản trị nhập.', unit: 'tỷ đồng', q: {} };
  SAVED = JSON.stringify(M); render(); dirty();
}

export function initMacro(c) { ctx = c; }
