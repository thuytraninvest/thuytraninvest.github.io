// B183 (Khoa 23/12): Admin → "Vĩ mô & Hàng hóa": sắp xếp thứ tự chỉ số trong ô sổ xuống của trang Vĩ mô và Hàng hóa.
// Mục đầu tiên = chart hiện ra khi mới vào trang. Lưu thẳng content/macro.json và content/commodities.json (chỉ đổi thứ tự, giữ nguyên mọi trường khác).
import { $, el } from './lib/dom.js?v=202612232036';
const E = (tag, attrs = {}, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => { if (k != null) e.append(k); }); return e; };

const FILES = [{ path: 'content/macro.json', label: 'Vĩ mô' }, { path: 'content/commodities.json', label: 'Hàng hóa' }];
let ctx = null; const ST = {}; // path -> { J, sha, saved }
const dirtyOf = (p) => ST[p] && JSON.stringify(ST[p].J) !== ST[p].saved;
export const orderDirty = () => FILES.some((f) => dirtyOf(f.path));

function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; }
function btn(txt, title, fn, off) { const b = E('button', { class: 'mini', type: 'button', title }, txt); if (off) b.disabled = true; b.onclick = fn; return b; }

function card(f) {
  const S = ST[f.path], G = S.J.groups, multi = G.length > 1 && G.some((g) => g.name);
  const box = E('div', { class: 'card' });
  const save = E('button', { class: 'btn', type: 'button' }, 'Lưu thứ tự'); save.disabled = !dirtyOf(f.path);
  save.onclick = async () => {
    save.disabled = true;
    try {
      const r = await ctx.api.putText(f.path, JSON.stringify(S.J, null, 2) + '\n', S.sha, `Thủy Trần Invest: sắp xếp thứ tự ${f.label}`);
      S.sha = r.content.sha; S.saved = JSON.stringify(S.J); ctx.toast(`Đã lưu thứ tự ${f.label} — web cập nhật sau khoảng 1–3 phút`); draw();
    } catch (e) { ctx.toast(e.message); save.disabled = false; }
  };
  const undo = E('button', { class: 'btn ghost', type: 'button' }, 'Bỏ thay đổi'); undo.disabled = !dirtyOf(f.path);
  undo.onclick = () => { S.J = JSON.parse(S.saved); draw(); };
  box.append(E('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap' }, E('h3', { style: 'margin:0;flex:1' }, f.label),
    E('span', { class: dirtyOf(f.path) ? 'bad' : 'muted' }, dirtyOf(f.path) ? 'Có thay đổi chưa lưu' : 'Đã lưu'), undo, save));
  let first = true;
  G.forEach((g, gi) => {
    if (multi) box.append(E('div', { style: 'display:flex;align-items:center;gap:6px;margin:14px 0 4px' }, E('b', { style: 'flex:1' }, `Nhóm: ${g.name}`),
      btn('▲', 'Đưa nhóm lên trên', () => { if (move(G, gi, -1)) draw(); }, gi === 0), btn('▼', 'Đưa nhóm xuống dưới', () => { if (move(G, gi, 1)) draw(); }, gi === G.length - 1)));
    const t = E('table', { class: 'bc-tbl', style: 'margin-top:6px' });
    g.items.forEach((it, i) => {
      const tr = E('tr');
      tr.append(E('td', { style: 'width:36px', class: 'muted' }, String(i + 1)), E('td', {}, it.name, first ? E('span', { class: 'muted' }, '  · hiện đầu tiên khi mới vào trang') : null),
        E('td', { style: 'width:120px;text-align:right;white-space:nowrap' },
          btn('▲', 'Lên trên', () => { if (move(g.items, i, -1)) draw(); }, i === 0), ' ', btn('▼', 'Xuống dưới', () => { if (move(g.items, i, 1)) draw(); }, i === g.items.length - 1)));
      first = false; t.append(tr);
    });
    box.append(t);
  });
  return box;
}
function draw() {
  const box = $('ord-box'); if (!box) return;
  box.replaceChildren(...FILES.filter((f) => ST[f.path]).map(card));
}
export async function renderOrder() {
  const box = $('ord-box'); if (!box) return;
  if (orderDirty()) { draw(); return; }
  box.replaceChildren(E('p', { class: 'muted' }, 'Đang tải…'));
  try {
    for (const f of FILES) { const g = await ctx.api.get(f.path); if (!g) continue; ST[f.path] = { J: JSON.parse(g.text), sha: g.sha, saved: '' }; ST[f.path].saved = JSON.stringify(ST[f.path].J); }
    draw();
  } catch (e) { box.replaceChildren(E('p', { class: 'bad' }, 'Không tải được: ' + e.message)); }
}
export function initOrder(c) { ctx = c; }
