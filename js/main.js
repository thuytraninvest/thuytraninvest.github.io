// Điểm khởi động: khai báo các trang và dựng menu chính
import { $, el } from './lib/dom.js?v=202612242326';
import { route, fallback, afterChange, resolve, navigate } from './router.js?v=202612242326';
import { SECTORS, sectorBySlug } from './sectors/index.js?v=202612242326';
import * as home from './pages/home.js?v=202612242326';
import * as data from './pages/data.js?v=202612242326';
import * as content from './pages/content.js?v=202612242326';
import * as kafi from './pages/kafi.js?v=202612242326';
import * as macro from './pages/macro.js?v=202612242326';
import * as commodities from './pages/commodities.js?v=202612242326';
import * as chartPage from './pages/chart.js?v=202612242326';
import * as screener from './pages/screener.js?v=202612242326';
import { dropCharts } from './lib/charts.js?v=202612242326';

const view = $('view');
const page = (fn) => (p) => { dropCharts(); chartPage.dispose(); return fn(p); }; // dọn biểu đồ trang cũ trước khi vẽ trang mới

/* ---------- Bản đồ trang ---------- */
route('/', page(() => home.render(view)));
route('/so-lieu', () => navigate(`/so-lieu/${SECTORS[0].slug}/tong-quan`, { replace: true }));
route('/so-lieu/:slug/:tab?', page((p) => data.render(view, { slug: p.slug, tab: p.tab || 'tong-quan', query: p.query })));
route('/bai-viet', page((p) => content.renderList(view, 'bai-viet', p)));
route('/bai-viet/:slug', page((p) => content.renderItem(view, 'bai-viet', p)));
route('/dau-tu', page((p) => content.renderList(view, 'dau-tu', p)));
route('/dau-tu/:slug', page((p) => content.renderItem(view, 'dau-tu', p)));
route('/kafi', page(() => kafi.render(view)));
route('/hang-hoa', page((p) => commodities.render(view, p)));
route('/vi-mo', page((p) => macro.render(view, p)));
route('/chart', page((p) => chartPage.render(view, p)));
route('/bo-loc', page(() => screener.render(view))); // B191: Bộ lọc thay mục Đầu tư trên menu
fallback(() => { view.innerHTML = '<main><div class="card empty"><h2>Không tìm thấy trang</h2><a class="btn" href="#/">Về trang chủ</a></div></main>'; });

/* ---------- Menu chính ---------- */
const NAV = [
  { href: '#/', label: 'Trang chủ', match: (p) => p === '/' },
  { menu: 'data', match: (p) => p.startsWith('/so-lieu') },
  { href: '#/vi-mo', label: 'Vĩ mô', match: (p) => p.startsWith('/vi-mo') },
  { href: '#/hang-hoa', label: 'Hàng hóa', match: (p) => p.startsWith('/hang-hoa') },
  { href: '#/chart', label: 'Chart', match: (p) => p.startsWith('/chart') },
  { href: '#/bo-loc', label: 'Bộ lọc', match: (p) => p.startsWith('/bo-loc') },
  { href: '#/bai-viet', label: 'Bài viết', match: (p) => p.startsWith('/bai-viet') },
  { href: '#/kafi', label: 'KAFI', match: (p) => p.startsWith('/kafi') },
];

function buildNav() {
  const nav = $('main-nav');
  nav.replaceChildren(...NAV.map((n) => {
    if (n.menu !== 'data') return el('a', { class: 'nav-link', href: n.href }, n.label);
    const wrap = el('div', { class: 'dropdown', id: 'dd-data' });
    const btn = el('button', { class: 'nav-link dd-btn', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    btn.innerHTML = '<span class="dd-label">Dữ liệu DN</span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const menu = el('div', { class: 'dd-menu', role: 'menu' });
    SECTORS.forEach((s) => {
      const a = el('a', { class: 'dd-item', href: `#/so-lieu/${s.slug}`, role: 'menuitem', 'data-slug': s.slug }, s.label);
      if (s.comingSoon) a.appendChild(el('span', { class: 'dd-badge' }, 'Sắp có'));
      menu.appendChild(a);
    });
    menu.appendChild(el('div', { class: 'dd-sep' }));
    menu.appendChild(el('a', { class: 'dd-item', href: '#/', role: 'menuitem' }, 'Trang chủ'));
    btn.onclick = (e) => { e.stopPropagation(); toggle(wrap); };
    wrap.append(btn, menu);
    return wrap;
  }));
  document.addEventListener('click', () => toggle($('dd-data'), false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle($('dd-data'), false); });
}
function toggle(wrap, force) {
  const open = force ?? !wrap.classList.contains('open');
  wrap.classList.toggle('open', open);
  wrap.querySelector('.dd-btn').setAttribute('aria-expanded', String(open));
}

afterChange((path) => {
  const links = $('main-nav').children;
  NAV.forEach((n, i) => links[i].classList.toggle('active', n.match(path)));
  const slug = path.startsWith('/so-lieu/') ? path.split('/')[2] : null;
  const sc = slug && sectorBySlug(slug);
  $('dd-data').querySelector('.dd-label').textContent = 'Dữ liệu DN'; // giữ tên cố định, không đổi theo ngành đang xem
  $('dd-data').querySelectorAll('.dd-item[data-slug]').forEach((a) => a.classList.toggle('current', a.dataset.slug === slug));
  toggle($('dd-data'), false);
});

buildNav();
resolve();
