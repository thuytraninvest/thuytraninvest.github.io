// B183 (Khoa 23/12): Admin → "Vĩ mô & Hàng hóa": sắp xếp thứ tự chỉ số trong ô sổ xuống của trang Vĩ mô và Hàng hóa.
// Mục đầu tiên = chart hiện ra khi mới vào trang. Lưu thẳng content/macro.json và content/commodities.json (chỉ đổi thứ tự, giữ nguyên mọi trường khác).
import { $, el } from './lib/dom.js?v=202612242230';
const E = (tag, attrs = {}, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => { if (k != null) e.append(k); }); return e; };

const FILES = [{ path: 'content/macro.json', label: 'Vĩ mô' }, { path: 'content/commodities.json', label: 'Hàng hóa' }];
let ctx = null; const ST = {}; // path -> { J, sha, saved }
const dirtyOf = (p) => ST[p] && JSON.stringify(ST[p].J) !== ST[p].saved;
export const orderDirty = () => FILES.some((f) => dirtyOf(f.path));

/* Kéo-thả giống mục "Hiển thị biểu đồ": kéo 1 dòng thả lên dòng khác -> đứng trước dòng đó; thả vào khoảng trống cuối nhóm -> xuống cuối nhóm.
   Hàng hóa: kéo được sang nhóm khác; kéo tiêu đề nhóm để đổi thứ tự nhóm. */
let DRAG = null; // { path, kind:'item'|'group', gi, i }
function clearMarks() { document.querySelectorAll('#ord-box .drop-before,#ord-box .drop-over,#ord-box .dragging').forEach((x) => x.classList.remove('drop-before', 'drop-over', 'dragging')); }
function dragSrc(node, d) {
  node.draggable = true; node.classList.add('drag');
  node.addEventListener('dragstart', (e) => { DRAG = d; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'x'); node.classList.add('dragging'); e.stopPropagation(); });
  node.addEventListener('dragend', () => { DRAG = null; clearMarks(); });
}
function dropOn(node, ok, act, cls = 'drop-before') {
  node.addEventListener('dragover', (e) => { if (!DRAG || !ok()) return; e.preventDefault(); e.stopPropagation(); node.classList.add(cls); });
  node.addEventListener('dragleave', (e) => { if (!node.contains(e.relatedTarget)) node.classList.remove(cls); });
  node.addEventListener('drop', (e) => { if (!DRAG || !ok()) return; e.preventDefault(); e.stopPropagation(); const d = DRAG; DRAG = null; clearMarks(); act(d); draw(); });
}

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
    const wrap = E('div', { class: 'ord-grp' });
    if (multi) {
      const hd = E('div', { class: 'ord-gh', title: 'Kéo tiêu đề nhóm để đổi thứ tự nhóm' }, E('span', { class: 'ord-grip' }, '⠿'), E('b', {}, `Nhóm: ${g.name}`));
      dragSrc(hd, { path: f.path, kind: 'group', gi });
      dropOn(hd, () => DRAG.path === f.path && DRAG.kind === 'group' && DRAG.gi !== gi, (d) => { const [m] = G.splice(d.gi, 1); G.splice(G.indexOf(g), 0, m); });
      wrap.append(hd);
    }
    g.items.forEach((it, i) => {
      const row = E('div', { class: 'ord-row', title: 'Kéo để đổi thứ tự' + (multi ? ' hoặc chuyển sang nhóm khác' : '') },
        E('span', { class: 'ord-grip' }, '⠿'), E('span', { class: 'muted', style: 'width:26px' }, String(i + 1)), E('span', { style: 'flex:1' }, it.name),
        first ? E('span', { class: 'muted' }, 'hiện đầu tiên khi mới vào trang') : null);
      dragSrc(row, { path: f.path, kind: 'item', gi, i });
      dropOn(row, () => DRAG.path === f.path && DRAG.kind === 'item' && !(DRAG.gi === gi && DRAG.i === i),
        (d) => { const [m] = G[d.gi].items.splice(d.i, 1); g.items.splice(g.items.indexOf(it), 0, m); });
      first = false; wrap.append(row);
    });
    // thả vào khoảng trống của nhóm (không trúng dòng nào) -> xuống cuối nhóm
    dropOn(wrap, () => DRAG.path === f.path && DRAG.kind === 'item', (d) => { const [m] = G[d.gi].items.splice(d.i, 1); g.items.push(m); }, 'drop-over');
    box.append(wrap);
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
