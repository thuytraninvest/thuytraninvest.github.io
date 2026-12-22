// BÀI VIẾT & ĐẦU TƯ: cùng một khuôn — danh sách lấy từ content/<mục>/index.json, nội dung từng bài là file Markdown
import { el, getJSON } from '../lib/dom.js?v=202612222102';
import { fmtDate } from '../lib/format.js?v=202612222102';
import { postItem } from './home.js?v=202612222102';

export const SECTIONS = {
  'bai-viet': { dir: 'posts', title: 'Bài viết', intro: 'Phân tích, nhận định thị trường và kiến thức đầu tư.', empty: 'Chưa có bài viết nào. Bài mới sẽ xuất hiện tại đây.' },
  'dau-tu': { dir: 'invest', title: 'Đầu tư', intro: 'Ý tưởng đầu tư, danh mục theo dõi và cập nhật định kỳ.', empty: 'Mục Đầu tư đang được xây dựng.' },
};

const fresh = () => `t=${Math.floor(Date.now() / 60000)}`; // bài mới đăng hiện ngay, không chờ cache

export async function loadIndex(sec) {
  const data = await getJSON(`content/${sec.dir}/index.json?${fresh()}`).catch(() => []);
  const items = Array.isArray(data) ? data : (data.items || []);
  return items.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export async function renderList(root, key, { query }) {
  const sec = SECTIONS[key];
  document.title = `${sec.title} — Thủy Trần Invest`;
  document.getElementById('foot-note').textContent = '';
  const items = await loadIndex(sec);
  const cats = [...new Set(items.map((p) => p.category).filter(Boolean))];
  const cur = query.get('muc') || '';
  root.innerHTML = '<main><div class="page-h"><div><h1></h1><p></p></div></div><div class="filters" id="cat-row"></div><div class="post-list" id="list"></div></main>';
  root.querySelector('h1').textContent = sec.title;
  root.querySelector('.page-h p').textContent = sec.intro;
  const row = root.querySelector('#cat-row');
  if (cats.length) {
    const seg = el('div', { class: 'chips' });
    ['', ...cats].forEach((c) => seg.appendChild(el('a', { class: 'chip', href: `#/${key}${c ? '?muc=' + encodeURIComponent(c) : ''}`, 'aria-pressed': String(c === cur) }, c || 'Tất cả')));
    row.appendChild(seg);
  } else row.remove();
  const list = root.querySelector('#list');
  const shown = items.filter((p) => !cur || p.category === cur);
  if (!shown.length) list.appendChild(el('div', { class: 'card empty' }, sec.empty));
  shown.forEach((p) => list.appendChild(postItem(p, `#/${key}/`)));
}

export async function renderItem(root, key, { slug }) {
  const sec = SECTIONS[key];
  const items = await loadIndex(sec);
  const p = items.find((x) => x.slug === slug);
  document.getElementById('foot-note').textContent = '';
  if (!p) {
    root.innerHTML = `<main><div class="card empty"><h2>Không tìm thấy nội dung</h2><a class="btn" href="#/${key}">Quay lại ${sec.title}</a></div></main>`;
    return;
  }
  document.title = `${p.title} — Thủy Trần Invest`;
  root.innerHTML = '<main class="article-wrap"><a class="back"></a><article class="card article"><div class="post-meta"></div><h1></h1><div class="article-body"></div></article></main>';
  const back = root.querySelector('.back'); back.href = `#/${key}`; back.textContent = `← ${sec.title}`;
  root.querySelector('.post-meta').textContent = [p.date && fmtDate(p.date), p.category].filter(Boolean).join(' · ');
  root.querySelector('h1').textContent = p.title;
  const md = await fetch(`content/${sec.dir}/${encodeURIComponent(slug)}.md?${fresh()}`).then((r) => (r.ok ? r.text() : ''));
  // Nội dung Markdown do TFin tự soạn (không nhận từ người dùng ngoài)
  root.querySelector('.article-body').innerHTML = md ? window.marked.parse(md) : '<p class="note">Nội dung đang được cập nhật.</p>';
}
