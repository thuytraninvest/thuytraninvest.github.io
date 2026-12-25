// Trang quản trị TFin — soạn, đăng, sửa, xoá bài cho 2 mục Bài viết & Đầu tư.
// Mỗi bài = 1 file Markdown content/<mục>/<slug>.md + 1 dòng trong content/<mục>/index.json.
// Ảnh chèn vào bài được thu nhỏ trên máy rồi lưu vào content/<mục>/img/.
import { $, el } from './lib/dom.js?v=202612252318';

const SECS = {
  'bai-viet': { dir: 'posts', title: 'Bài viết' },
  'dau-tu': { dir: 'invest', title: 'Đầu tư' },
};

let api = null, toast = () => {};
let key = null, items = [], shape = 'array';
let editing = null;   // bài đang sửa (null = bài mới)
let mdSha = null;     // sha file .md khi sửa
let slugTouched = false, dirty = false, busy = false;
const localImg = new Map(); // đường dẫn ảnh vừa tải → ảnh trên máy (để xem trước khi web chưa cập nhật)

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtD = (s) => (s ? s.split('-').reverse().join('/') : '');
export const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const draftKey = () => `tfin_draft_${key}_${editing ? editing.slug : 'new'}`;

export function initPosts(opts) {
  api = opts.api; toast = opts.toast;
  $('btn-new').onclick = () => openEditor(null);
  $('ed-back').onclick = (e) => { e.preventDefault(); if (!dirty || leaveOk()) showList(key); };
  $('ed-title').addEventListener('input', () => { if (!slugTouched && !editing) $('ed-slug').value = slugify($('ed-title').value); });
  $('ed-slug').addEventListener('input', () => { slugTouched = true; });
  ['ed-title', 'ed-cat', 'ed-date', 'ed-slug', 'ed-sum', 'ed-body'].forEach((id) => $(id).addEventListener('input', changed));
  $('ed-tools').addEventListener('click', (e) => { const b = e.target.closest('button[data-md]'); if (b) tool(b.dataset.md); });
  $('ed-file').addEventListener('change', (e) => { addImages([...e.target.files]); e.target.value = ''; });
  const ta = $('ed-body');
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); tool('b'); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); tool('i'); }
  });
  ta.addEventListener('paste', onPaste);
  ta.addEventListener('dragover', (e) => e.preventDefault());
  ta.addEventListener('drop', (e) => {
    const f = [...(e.dataTransfer?.files || [])].filter((x) => x.type.startsWith('image/'));
    if (f.length) { e.preventDefault(); addImages(f); }
  });
  $('ed-pub').onclick = publish;
  $('ed-del').onclick = remove;
}
export const isDirty = () => dirty;
const leaveOk = () => { $('ed-msg').textContent = 'Bài chưa đăng — nội dung vẫn được giữ làm bản nháp trên máy này.'; return true; };

/* ---------------- Danh sách ---------------- */
async function readIndex() {
  const f = await api.get(`content/${SECS[key].dir}/index.json`);
  if (!f) { shape = key === 'dau-tu' ? 'items' : 'array'; return { list: [], sha: null }; }
  const data = JSON.parse(f.text || '[]');
  shape = Array.isArray(data) ? 'array' : 'items';
  return { list: Array.isArray(data) ? data : (data.items || []), sha: f.sha };
}
const sortList = (l) => l.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

export async function showList(k) {
  key = k; editing = null; dirty = false;
  $('pane-editor').classList.add('hidden'); $('pane-posts').classList.remove('hidden');
  $('posts-h').textContent = SECS[k].title;
  const box = $('posts-list'); box.replaceChildren(el('div', { class: 'card note' }, 'Đang tải danh sách…'));
  try { items = sortList((await readIndex()).list); }
  catch (e) { box.replaceChildren(el('div', { class: 'card err' }, e.message)); return; }
  box.replaceChildren();
  if (localStorage.getItem(`tfin_draft_${k}_new`)) {
    const d = el('div', { class: 'card draft-row' });
    d.append(el('span', {}, 'Bạn có một bài đang viết dở (chưa đăng).'), el('button', { class: 'btn ghost', type: 'button' }, 'Viết tiếp'));
    d.querySelector('button').onclick = () => openEditor(null);
    box.appendChild(d);
  }
  if (!items.length) { box.appendChild(el('div', { class: 'card empty' }, 'Chưa có bài nào. Bấm “+ Viết bài mới” để bắt đầu.')); return; }
  items.forEach((p) => {
    const row = el('div', { class: 'card post-row' }), info = el('div', { class: 'post-row-i' });
    info.append(el('div', { class: 'post-meta' }, [fmtD(p.date), p.category].filter(Boolean).join(' · ')), el('h3', {}, p.title));
    if (p.summary) info.appendChild(el('p', {}, p.summary));
    const acts = el('div', { class: 'post-row-a' });
    const view = el('a', { class: 'btn ghost', href: `./#/${k}/${p.slug}`, target: '_blank', rel: 'noopener' }, 'Xem ↗');
    const edit = el('button', { class: 'btn', type: 'button' }, 'Sửa');
    edit.onclick = () => openEditor(p);
    acts.append(view, edit); row.append(info, acts); box.appendChild(row);
  });
}

/* ---------------- Soạn bài ---------------- */
async function openEditor(p) {
  editing = p; mdSha = null; slugTouched = !!p; dirty = false; localImg.clear();
  $('pane-posts').classList.add('hidden'); $('pane-editor').classList.remove('hidden');
  $('ed-h').textContent = p ? 'Sửa bài' : `Viết bài mới · ${SECS[key].title}`;
  $('ed-back').textContent = `← ${SECS[key].title}`;
  $('ed-del').classList.toggle('hidden', !p); $('ed-del').textContent = 'Xoá bài';
  $('ed-pub').textContent = p ? 'Lưu thay đổi' : 'Đăng bài';
  $('ed-slug').readOnly = !!p; $('ed-slug').title = p ? 'Không đổi đường dẫn của bài đã đăng (link cũ sẽ hỏng)' : '';
  $('ed-cats').replaceChildren(...[...new Set(items.map((x) => x.category).filter(Boolean))].map((c) => el('option', { value: c })));
  $('ed-title').value = p?.title || ''; $('ed-cat').value = p?.category || ''; $('ed-date').value = p?.date || today();
  $('ed-slug').value = p?.slug || ''; $('ed-sum').value = p?.summary || ''; $('ed-body').value = '';
  $('ed-msg').textContent = '';
  if (p) {
    $('ed-msg').textContent = 'Đang tải nội dung bài…';
    try { const f = await api.get(`content/${SECS[key].dir}/${p.slug}.md`); mdSha = f?.sha || null; $('ed-body').value = f?.text || ''; $('ed-msg').textContent = ''; }
    catch (e) { $('ed-msg').textContent = e.message; }
  }
  const dr = localStorage.getItem(draftKey());
  if (dr) {
    try {
      const d = JSON.parse(dr);
      ['title', 'cat', 'date', 'slug', 'sum', 'body'].forEach((f) => { if (d[f] != null && !(p && f === 'slug')) $(`ed-${f}`).value = d[f]; });
      slugTouched = slugTouched || !!d.slugTouched; dirty = true;
      $('ed-msg').textContent = 'Đã mở lại bản nháp chưa đăng trên máy này.';
    } catch { /* nháp hỏng: bỏ qua */ }
  }
  preview(); $('ed-title').focus();
}

let pvT = 0, saveT = 0;
function changed() {
  dirty = true; clearTimeout(pvT); pvT = setTimeout(preview, 120);
  clearTimeout(saveT); saveT = setTimeout(() => {
    const d = { slugTouched }; ['title', 'cat', 'date', 'slug', 'sum', 'body'].forEach((f) => { d[f] = $(`ed-${f}`).value; });
    try { localStorage.setItem(draftKey(), JSON.stringify(d)); } catch { /* bộ nhớ đầy */ }
  }, 600);
}
function preview() {
  $('pv-meta').textContent = [fmtD($('ed-date').value), $('ed-cat').value].filter(Boolean).join(' · ');
  $('pv-title').textContent = $('ed-title').value || 'Tiêu đề bài viết';
  const body = $('pv-body');
  // Nội dung do chính quản trị viên soạn
  body.innerHTML = $('ed-body').value.trim() ? window.marked.parse($('ed-body').value) : '<p class="note">Nội dung bài sẽ hiện ở đây khi bạn gõ.</p>';
  body.querySelectorAll('img').forEach((im) => { const u = localImg.get(im.getAttribute('src')); if (u) im.src = u; });
}

/* ---------------- Thanh công cụ ---------------- */
function wrapSel(before, after = before, ph = 'chữ') {
  const ta = $('ed-body'), s = ta.selectionStart, e = ta.selectionEnd, v = ta.value, sel = v.slice(s, e) || ph;
  ta.setRangeText(before + sel + after, s, e, 'end');
  if (s === e) { ta.selectionStart = s + before.length; ta.selectionEnd = s + before.length + sel.length; }
  ta.focus(); changed();
}
function prefixLines(fn) {
  const ta = $('ed-body'), v = ta.value;
  let s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, e = v.indexOf('\n', ta.selectionEnd); if (e < 0) e = v.length;
  const lines = v.slice(s, e).split('\n').map((l, i) => fn(l.replace(/^(#{1,6} |[-*] |\d+\. |> )/, ''), i));
  ta.setRangeText(lines.join('\n'), s, e, 'end'); ta.focus(); changed();
}
function insertBlock(txt) {
  const ta = $('ed-body'), s = ta.selectionStart, v = ta.value;
  const pre = s && v[s - 1] !== '\n' ? '\n\n' : (s && v[s - 2] !== '\n' ? '\n' : '');
  ta.setRangeText(pre + txt + '\n\n', s, ta.selectionEnd, 'end'); ta.focus(); changed();
}
function tool(t) {
  if (t === 'b') return wrapSel('**');
  if (t === 'i') return wrapSel('*');
  if (t === 'h2') return prefixLines((l) => '## ' + l);
  if (t === 'h3') return prefixLines((l) => '### ' + l);
  if (t === 'ul') return prefixLines((l) => '- ' + l);
  if (t === 'ol') return prefixLines((l, i) => `${i + 1}. ` + l);
  if (t === 'quote') return prefixLines((l) => '> ' + l);
  if (t === 'hr') return insertBlock('---');
  if (t === 'table') return insertBlock('| Chỉ tiêu | Q3/2025 | Q3/2026 |\n|---|---:|---:|\n| Doanh thu | 100 | 120 |\n| Lợi nhuận | 10 | 15 |');
  if (t === 'link') {
    const ta = $('ed-body'), sel = ta.value.slice(ta.selectionStart, ta.selectionEnd) || 'chữ hiển thị';
    ta.setRangeText(`[${sel}](https://)`, ta.selectionStart, ta.selectionEnd, 'end');
    const end = ta.selectionEnd; ta.selectionStart = end - 9; ta.selectionEnd = end - 1; // chọn sẵn "https://" để dán link
    ta.focus(); return changed();
  }
  if (t === 'img') return $('ed-file').click();
}

/* ---------------- Ảnh ---------------- */
async function shrink(file) { // ảnh rộng tối đa 1600px, JPEG ~85% → nhẹ, tải nhanh
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return { blob: file, ext: file.type === 'image/gif' ? 'gif' : 'svg' };
  const bmp = await createImageBitmap(file);
  const sc = Math.min(1, 1600 / bmp.width), w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
  const keepPng = file.type === 'image/png' && file.size < 400e3 && sc === 1; // ảnh chụp bảng/biểu đồ nhỏ: giữ PNG cho nét
  if (keepPng) return { blob: file, ext: 'png' };
  return { blob: await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.85)), ext: 'jpg' };
}
const blobB64 = async (b) => {
  const u = new Uint8Array(await b.arrayBuffer()); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
};
async function addImages(files) {
  const ta = $('ed-body');
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const tag = `![Đang tải ảnh ${file.name || ''}…]()`;
    ta.setRangeText(`\n${tag}\n`, ta.selectionStart, ta.selectionEnd, 'end'); changed();
    try {
      const { blob, ext } = await shrink(file);
      const base = slugify($('ed-slug').value || $('ed-title').value || 'anh') || 'anh';
      const path = `content/${SECS[key].dir}/img/${base}-${Date.now().toString(36)}.${ext}`;
      await api.put(path, await blobB64(blob), null, `Thủy Trần Invest: thêm ảnh cho bài ${base}`);
      localImg.set(path, URL.createObjectURL(blob));
      const alt = (file.name || 'Ảnh').replace(/\.[a-z0-9]+$/i, '').replace(/[[\]]/g, '');
      ta.value = ta.value.replace(tag, `![${/^image$/i.test(alt) ? 'Ảnh' : alt}](${path})`);
    } catch (e) {
      ta.value = ta.value.replace(tag, ''); toast('Không tải được ảnh: ' + e.message);
    }
    changed();
  }
}

/* ---------------- Dán từ Word / Google Docs ---------------- */
function onPaste(e) {
  const cd = e.clipboardData; if (!cd) return;
  const imgs = [...cd.files].filter((f) => f.type.startsWith('image/'));
  const html = cd.getData('text/html');
  if (imgs.length && !html) { e.preventDefault(); addImages(imgs); return; }
  if (!html || !/<(b|strong|h[1-6]|ul|ol|table|i|em|a)\b|font-weight:\s*(bold|[6-9]00)/i.test(html)) return; // chữ thường: để mặc định
  e.preventDefault();
  const md = htmlToMd(html);
  const ta = $('ed-body'), s = ta.selectionStart, v = ta.value;
  const pre = s && v[s - 1] !== '\n' ? '\n\n' : (s && v[s - 2] !== '\n' ? '\n' : '');
  ta.setRangeText(pre + md, s, ta.selectionEnd, 'end'); changed();
}
export function htmlToMd(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const SKIP = new Set(['STYLE', 'SCRIPT', 'META', 'TITLE', 'LINK', 'XML', 'HEAD']);
  const inl = (n) => {
    if (n.nodeType === 3) return n.nodeValue.replace(/\s+/g, ' ');
    if (n.nodeType !== 1 || SKIP.has(n.tagName)) return '';
    const st = n.getAttribute('style') || '', t = n.tagName;
    let s = [...n.childNodes].map(inl).join('');
    if (t === 'BR') return '  \n';
    if (t === 'IMG') { const src = n.getAttribute('src') || ''; return /^https?:/.test(src) ? `![${n.getAttribute('alt') || 'Ảnh'}](${src})` : ''; }
    if (t === 'A' && n.getAttribute('href') && /^https?:|^mailto:/.test(n.getAttribute('href'))) s = `[${s.trim()}](${n.getAttribute('href')})`;
    const bold = (/^(B|STRONG)$/.test(t) && !/font-weight:\s*(normal|[1-4]00)/.test(st)) || /font-weight:\s*(bold|[6-9]00)/.test(st);
    const ital = /^(I|EM)$/.test(t) || /font-style:\s*italic/.test(st);
    const wrap = (x, m) => { const a = x.match(/^\s*/)[0], b = x.match(/\s*$/)[0], c = x.trim(); return c ? a + m + c + m + b : x; };
    if (bold && !/^\s*\*\*/.test(s)) s = wrap(s, '**');
    if (ital) s = wrap(s, '*');
    return s;
  };
  const out = [];
  const list = (n, depth) => {
    let i = 0;
    for (const li of n.children) {
      if (li.tagName !== 'LI') continue;
      i += 1;
      const own = [...li.childNodes].filter((c) => !(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName))).map(inl).join('').trim();
      out.push('   '.repeat(depth) + (n.tagName === 'OL' ? `${i}. ` : '- ') + own);
      [...li.children].filter((c) => /^(UL|OL)$/.test(c.tagName)).forEach((c) => list(c, depth + 1));
    }
  };
  const block = (n) => {
    if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t) out.push(t.replace(/\s+/g, ' ')); return; }
    if (n.nodeType !== 1 || SKIP.has(n.tagName)) return;
    const t = n.tagName;
    if (/^H[1-6]$/.test(t)) { out.push(''); out.push((+t[1] <= 2 ? '## ' : '### ') + inl(n).replace(/\*\*/g, '').trim()); out.push(''); return; }
    if (t === 'UL' || t === 'OL') { out.push(''); list(n, 0); out.push(''); return; }
    if (t === 'BLOCKQUOTE') { out.push(''); inl(n).trim().split('\n').forEach((l) => out.push('> ' + l)); out.push(''); return; }
    if (t === 'HR') { out.push('', '---', ''); return; }
    if (t === 'TABLE') {
      const rows = [...n.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => inl(c).replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim()));
      if (!rows.length) return;
      const w = Math.max(...rows.map((r) => r.length));
      const line = (r) => '| ' + Array.from({ length: w }, (_, i) => r[i] || '').join(' | ') + ' |';
      out.push('', line(rows[0]), '|' + Array(w).fill('---').join('|') + '|', ...rows.slice(1).map(line), '');
      return;
    }
    if ([...n.children].some((c) => /^(P|DIV|H[1-6]|UL|OL|TABLE|BLOCKQUOTE|HR|SECTION)$/.test(c.tagName))) {
      [...n.childNodes].forEach(block); return;
    }
    if (/^(P|DIV)$/.test(t)) { const s = inl(n).trim(); if (s) out.push('', s, ''); return; }
    const s = inl(n).trim(); if (s) out.push(s);
  };
  [...doc.body.childNodes].forEach(block);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\*\*\s*\*\*/g, '').trim() + '\n';
}

/* ---------------- Đăng / xoá ---------------- */
async function saveIndex(mutate, message) { // đọc mới nhất → sửa → ghi; tự thử lại 1 lần nếu vừa có người sửa
  for (let attempt = 0; attempt < 2; attempt++) {
    const { list, sha } = await readIndex();
    const next = sortList(mutate(list.slice()));
    const text = JSON.stringify(shape === 'items' ? { items: next } : next, null, 2) + '\n';
    try { await api.putText(`content/${SECS[key].dir}/index.json`, text, sha, message); return next; }
    catch (e) { if (!/vừa được sửa/.test(e.message) || attempt) throw e; }
  }
}
function setBusy(b, msg) {
  busy = b; ['ed-pub', 'ed-del', 'btn-new'].forEach((id) => { $(id).disabled = b; });
  if (msg != null) $('ed-msg').textContent = msg;
}
async function publish() {
  if (busy) return;
  const title = $('ed-title').value.trim(), slug = slugify($('ed-slug').value || title), body = $('ed-body').value.trim();
  if (!title) { $('ed-msg').textContent = 'Bài cần có tiêu đề.'; $('ed-title').focus(); return; }
  if (!body) { $('ed-msg').textContent = 'Bài chưa có nội dung.'; $('ed-body').focus(); return; }
  if (/!\[Đang tải ảnh/.test(body)) { $('ed-msg').textContent = 'Đợi ảnh tải xong rồi đăng.'; return; }
  if (!editing && items.some((x) => x.slug === slug)) { $('ed-msg').textContent = 'Đã có bài dùng đường dẫn này — đổi tiêu đề hoặc đường dẫn.'; $('ed-slug').focus(); return; }
  const meta = { slug, title, date: $('ed-date').value || today(), category: $('ed-cat').value.trim(), summary: $('ed-sum').value.trim() };
  if (!meta.category) delete meta.category;
  if (!meta.summary) delete meta.summary;
  setBusy(true, 'Đang đăng lên GitHub…');
  try {
    const path = `content/${SECS[key].dir}/${slug}.md`;
    if (!editing) { const ex = await api.get(path); if (ex) throw new Error('Đã có bài dùng đường dẫn này — đổi tiêu đề hoặc đường dẫn.'); }
    await api.putText(path, body + '\n', mdSha, `Thủy Trần Invest: ${editing ? 'sửa' : 'đăng'} bài "${title}"`);
    items = await saveIndex((l) => [...l.filter((x) => x.slug !== slug), meta], `Thủy Trần Invest: cập nhật danh sách ${SECS[key].title}`);
    localStorage.removeItem(draftKey()); dirty = false;
    toast(editing ? 'Đã lưu — web cập nhật sau khoảng 1–2 phút' : 'Đã đăng — bài hiện trên web sau khoảng 1–2 phút');
    setBusy(false, ''); showList(key);
  } catch (e) { setBusy(false, e.message); }
}
let delArm = 0;
async function remove() {
  if (busy || !editing) return;
  if (Date.now() - delArm > 4000) { delArm = Date.now(); $('ed-del').textContent = 'Bấm lần nữa để xoá hẳn'; setTimeout(() => { if ($('ed-del')) $('ed-del').textContent = 'Xoá bài'; }, 4000); return; }
  setBusy(true, 'Đang xoá…');
  try {
    const slug = editing.slug;
    items = await saveIndex((l) => l.filter((x) => x.slug !== slug), `Thủy Trần Invest: xoá bài "${editing.title}"`);
    const f = await api.get(`content/${SECS[key].dir}/${slug}.md`);
    if (f) await api.del(`content/${SECS[key].dir}/${slug}.md`, f.sha, `Thủy Trần Invest: xoá bài "${editing.title}"`);
    localStorage.removeItem(draftKey()); dirty = false;
    toast('Đã xoá bài'); setBusy(false, ''); showList(key);
  } catch (e) { setBusy(false, e.message); }
}
