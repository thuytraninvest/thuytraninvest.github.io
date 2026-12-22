// B179 (Khoa 22/12): Admin → "Mã truy cập": tạo mã riêng cho từng khách, hạn dùng, khoá/mở, gia hạn, xoá; bật/tắt cổng; phút xem thử mỗi ngày.
// Lưu ở config/access.json. Chỉ lưu mã đã băm (SHA-256) — mã gốc chỉ hiện 1 lần lúc tạo, mất thì tạo mã mới.
// File này nằm công khai trên GitHub: ghi chú chỉ nên là tên ngắn / mã khách, không ghi số điện thoại, email.
import { $, el } from './lib/dom.js?v=202612222224';
// el() của dom.js chỉ nhận chữ; E() nhận thêm phần tử con
const E = (tag, attrs = {}, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => { if (k != null) e.append(k); }); return e; };

const PATH = 'config/access.json';
let ctx = null, CFG = null, SHA = null, SAVED = '', NEW = null; // NEW: { code, note } vừa tạo (hiện 1 lần)
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const fmtD = (d) => (d ? d.split('-').reverse().join('/') : 'Không hạn');
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function genCode() { const r = crypto.getRandomValues(new Uint32Array(1))[0] % 1e6; return String(r).padStart(6, '0'); } // B180: mã 6 số
const dirty = () => JSON.stringify(CFG) !== SAVED;
export const accessDirty = () => !!CFG && dirty();

async function load() {
  const g = await ctx.api.get(PATH);
  CFG = g ? JSON.parse(g.text) : { on: false, trialMin: 30, contact: 'Liên hệ Thủy Trần Invest để nhận mã truy cập.', codes: [] };
  SHA = g ? g.sha : null; SAVED = JSON.stringify(CFG);
}
async function save() {
  const b = $('ac-save'); b.disabled = true;
  try {
    const r = await ctx.api.putText(PATH, JSON.stringify(CFG, null, 1), SHA, 'Thủy Trần Invest: cập nhật mã truy cập');
    SHA = r.content.sha; SAVED = JSON.stringify(CFG); NEW = null; ctx.toast('Đã lưu — web áp dụng sau khoảng 1–3 phút'); draw();
  } catch (e) { ctx.toast(e.message); b.disabled = false; }
}
async function create(note, days, own) {
  const code = own || genCode(), id = 'k' + Date.now().toString(36), h = await sha('tti:' + code);
  if (CFG.codes.some((c) => c.h === h)) { ctx.toast(`Mã ${code} đã có người dùng — chọn mã khác`); return; }
  CFG.codes.push({ id, h, note: note.trim(), created: today(), exp: days > 0 ? addDays(today(), days) : '', on: true });
  NEW = { code, note: note.trim() }; draw();
}
function draw() {
  const box = $('ac-box'); if (!box || !CFG) return;
  // cài đặt chung
  const on = E('input', { type: 'checkbox', style: 'width:auto;margin:0 6px 0 0' }); on.checked = !!CFG.on; on.onchange = () => { CFG.on = on.checked; draw(); };
  const tm = E('input', { type: 'number', min: '0', max: '120', value: String(CFG.trialMin ?? 10), style: 'width:80px' }); tm.onchange = () => { CFG.trialMin = Math.max(0, Math.min(120, +tm.value || 0)); draw(); };
  const ct = E('input', { type: 'text', value: CFG.contact || '', style: 'min-width:420px' }); ct.onchange = () => { CFG.contact = ct.value.trim(); draw(); };
  const set = E('div', { class: 'card' });
  set.append(E('h3', {}, 'Cài đặt chung'),
    E('label', { style: 'display:flex;align-items:center;font-weight:600;margin:6px 0' }, on, CFG.on ? 'Đang BẬT — khách phải có mã (hoặc đang trong thời gian xem thử) mới xem được web' : 'Đang TẮT — ai cũng xem web bình thường'),
    E('div', { style: 'display:flex;gap:8px;align-items:center;margin:8px 0' }, E('span', {}, 'Xem thử miễn phí mỗi ngày:'), tm, E('span', { class: 'muted' }, 'phút (0 = không cho xem thử)')),
    E('div', { style: 'display:flex;gap:8px;align-items:center;margin:8px 0;flex-wrap:wrap' }, E('span', {}, 'Dòng liên hệ trên màn hình nhập mã:'), ct));
  // tạo mã
  const nt = E('input', { type: 'text', placeholder: 'Ghi chú: tên ngắn / mã khách, vd. KH01 – anh Nam', style: 'min-width:300px' });
  const dd = E('select', {}); [[30, '30 ngày'], [90, '90 ngày'], [180, '6 tháng'], [365, '1 năm'], [0, 'Không hạn']].forEach(([v, l]) => dd.appendChild(E('option', { value: String(v) }, l)));
  const oc = E('input', { type: 'text', inputmode: 'numeric', maxlength: '6', placeholder: 'Mã 6 số (trống = tự tạo)', style: 'width:190px;letter-spacing:2px' });
  const cb = E('button', { class: 'btn ghost', type: 'button' }, 'Tạo mã'); cb.onclick = () => { if (!nt.value.trim()) { ctx.toast('Ghi chú để biết mã của ai'); return; } const v = oc.value.trim(); if (v && !/^\d{6}$/.test(v)) { ctx.toast('Mã phải đúng 6 chữ số'); return; } create(nt.value, +dd.value, v); };
  const mk = E('div', { class: 'card' });
  mk.append(E('h3', {}, 'Tạo mã mới'), E('p', { class: 'note' }, 'Mã gồm 6 chữ số: tự gõ hoặc để trống cho web tạo ngẫu nhiên. Đừng dùng số tài khoản, số điện thoại, ngày sinh của khách. Mã chỉ hiện 1 lần ngay sau khi tạo — chép gửi khách rồi bấm Lưu. File cấu hình nằm công khai trên GitHub nên ghi chú đừng ghi số điện thoại / email.'),
    E('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, nt, oc, dd, cb));
  if (NEW) {
    const cp = E('button', { class: 'mini', type: 'button' }, 'Chép mã'); cp.onclick = () => navigator.clipboard.writeText(NEW.code).then(() => ctx.toast('Đã chép mã'));
    mk.append(E('div', { style: 'margin-top:10px;padding:10px 14px;border-radius:10px;background:#EAF5EE;display:flex;gap:12px;align-items:center;flex-wrap:wrap' },
      E('span', {}, `Mã của ${NEW.note}:`), E('b', { style: 'font-size:20px;letter-spacing:3px' }, NEW.code), cp, E('span', { class: 'bad' }, 'Chưa lưu — bấm Lưu thay đổi bên dưới')));
  }
  // danh sách mã
  const t = E('table', { class: 'bc-tbl' }), h = E('tr');
  ['Ghi chú', 'Tạo ngày', 'Hạn dùng', 'Trạng thái', ''].forEach((x) => h.appendChild(E('th', {}, x))); t.appendChild(h);
  const td0 = today();
  [...CFG.codes].sort((a, b) => (b.created || '').localeCompare(a.created || '')).forEach((c) => {
    const exp = c.exp && c.exp < td0, stt = c.on === false ? ['bad', 'Đã khoá'] : exp ? ['bad', 'Hết hạn'] : ['', 'Đang dùng'];
    const tr = E('tr');
    const lk = E('button', { class: 'mini', type: 'button' }, c.on === false ? 'Mở khoá' : 'Khoá'); lk.onclick = () => { c.on = c.on === false; draw(); };
    const gh = E('button', { class: 'mini', type: 'button' }, '+30 ngày'); gh.onclick = () => { c.exp = addDays(c.exp && c.exp > td0 ? c.exp : td0, 30); c.on = true; draw(); };
    const nh = E('button', { class: 'mini', type: 'button' }, 'Không hạn'); nh.onclick = () => { c.exp = ''; draw(); };
    const dl = E('button', { class: 'mini', type: 'button', style: 'color:var(--down)' }, 'Xoá'); dl.onclick = () => { if (confirmDel(c)) { CFG.codes = CFG.codes.filter((x) => x !== c); draw(); } };
    const act = E('td', { class: 'kp-act' }); act.append(lk, gh, nh, dl);
    tr.append(E('td', { class: 'b' }, c.note || '(không ghi chú)'), E('td', {}, fmtD(c.created)), E('td', {}, fmtD(c.exp)), E('td', { class: stt[0] }, stt[1]), act);
    t.appendChild(tr);
  });
  const ls = E('div', { class: 'card' });
  ls.append(E('h3', {}, `Danh sách mã (${CFG.codes.length})`), CFG.codes.length ? t : E('p', { class: 'note' }, 'Chưa có mã nào.'));
  // thanh lưu
  const sb = E('button', { class: 'btn', id: 'ac-save', type: 'button' }, 'Lưu thay đổi'); sb.disabled = !dirty(); sb.onclick = save;
  const bar = E('div', { class: 'savebar' }); bar.append(E('span', { class: 'muted' }, dirty() ? 'Có thay đổi chưa lưu' : 'Đã lưu'), sb);
  box.replaceChildren(set, mk, ls, bar);
}
// xoá cần bấm 2 lần (không dùng hộp thoại confirm của trình duyệt)
let ARM = null;
function confirmDel(c) { if (ARM === c) { ARM = null; return true; } ARM = c; ctx.toast(`Bấm Xoá lần nữa để xoá mã của ${c.note || 'khách'}`); setTimeout(() => { if (ARM === c) ARM = null; }, 4000); return false; }

export async function renderAccess() {
  const box = $('ac-box'); if (!box) return;
  if (CFG && dirty()) { draw(); return; }
  box.replaceChildren(E('p', { class: 'note' }, 'Đang tải…'));
  try { await load(); draw(); } catch (e) { box.replaceChildren(E('p', { class: 'bad' }, e.message)); }
}
export function initAccess(c) { ctx = c; }
