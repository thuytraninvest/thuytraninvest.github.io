// KAFI: bảng so sánh các gói ở trên, bấm vào từng gói để xem chi tiết — nội dung ở content/kafi.json
import { el, getJSON } from '../lib/dom.js?v=202612232036';

// tạo phần tử có con (chuỗi hoặc phần tử)
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => e.append(k)); return e; };

function detail(p) {
  const box = h('div', { class: 'kafi-detail' },
    h('div', { class: 'kafi-cols' },
      h('div', {}, h('div', { class: 'kafi-lbl' }, 'Phù hợp với'), h('ul', { class: 'kafi-ul' }, ...p.fit.map((x) => h('li', {}, x)))),
      h('div', {}, h('div', { class: 'kafi-lbl' }, 'Chi tiết sản phẩm'), h('ul', { class: 'kafi-ul' }, ...p.details.map((x) => h('li', {}, x))))));
  (p.lists || []).forEach((l) => box.append(h('details', { class: 'kafi-list' }, h('summary', {}, `Danh mục ${l.name}`), h('p', {}, l.codes))));
  if (p.link) box.append(h('a', { class: 'kafi-link', href: p.link, target: '_blank', rel: 'noopener' }, 'Xem quy định gói trên kafi.vn →'));
  return box;
}

export async function render(root) {
  document.title = 'KAFI — Thủy Trần Invest';
  document.getElementById('foot-note').textContent = '';
  const K = await getJSON(`content/kafi.json?t=${Math.floor(Date.now() / 60000)}`);
  root.innerHTML = '<main><div class="page-h"><div><h1></h1><p></p></div></div>'
    + '<div class="card kafi-box"><div class="tbl-wrap"><table class="tbl kafi-tbl" id="kafi-cmp"></table></div></div>'
    + '<p class="note kafi-src"></p><div id="kafi-recruit"></div><div id="kafi-contact"></div></main>';
  root.querySelector('h1').textContent = K.title;
  root.querySelector('.page-h p').textContent = K.intro;
  root.querySelector('.kafi-src').textContent = K.source;
  // nút mở tài khoản (góc phải tiêu đề)
  if (K.signup) root.querySelector('.page-h').append(h('a', { class: 'kc-btn kafi-signup', href: K.signup.url, target: '_blank', rel: 'noopener' }, K.signup.text + ' →'));

  const t = root.querySelector('#kafi-cmp');
  const body = h('tbody', {});
  K.products.forEach((p) => {
    const row = h('tr', { class: 'kafi-row', tabindex: '0', 'aria-expanded': 'false' },
      h('td', {}, h('b', {}, p.name)), h('td', { class: 'l' }, p.rate), h('td', { class: 'l' }, p.fit[0]),
      h('td', { class: 'kafi-more' }, h('span', {}, 'Xem chi tiết'), h('span', { class: 'kafi-chev' }, '›')));
    const more = h('tr', { class: 'kafi-exp hidden' }, h('td', { colspan: '4' }, detail(p)));
    const toggle = () => {
      const open = row.getAttribute('aria-expanded') !== 'true';
      // chỉ mở 1 gói tại một thời điểm: đóng các gói khác
      if (open) body.querySelectorAll('.kafi-row[aria-expanded="true"]').forEach((r) => { if (r !== row) r.click(); });
      row.setAttribute('aria-expanded', String(open)); more.classList.toggle('hidden', !open);
      row.querySelector('.kafi-more span').textContent = open ? 'Thu gọn' : 'Xem chi tiết';
    };
    row.onclick = toggle;
    row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
    body.append(row, more);
  });
  // Tuyển dụng (dưới bảng sản phẩm)
  if (K.recruit) {
    const r = root.querySelector('#kafi-recruit');
    r.append(h('div', { class: 'section-t' }, K.recruit.title),
      h('div', { class: 'grid g2 kafi-rc' }, ...K.recruit.blocks.map((b) => h('div', { class: 'card' },
        h('div', { class: 'kafi-lbl' }, b.name), h('ul', { class: 'kafi-ul' }, ...b.items.map((x) => h('li', {}, x)))))));
  }
  // Dòng liên hệ (cuối trang)
  if (K.contact) {
    const c = K.contact;
    root.querySelector('#kafi-contact').append(h('div', { class: 'kafi-contact' },
      h('div', { class: 'kc-info' },
        h('b', { class: 'kc-name' }, c.name), h('span', { class: 'kc-sep' }),
        h('a', { class: 'kc-phone', href: `tel:${c.phone}` }, c.phoneText || c.phone), h('span', { class: 'kc-sep' }),
        h('span', { class: 'kc-title' }, c.title)),
      c.zalo ? h('a', { class: 'kc-btn', href: c.zalo, target: '_blank', rel: 'noopener' }, c.button || 'Tư vấn qua Zalo →') : ''));
  }
  t.append(h('thead', {}, h('tr', {}, h('th', {}, 'Gói'), h('th', { class: 'l' }, 'Lãi suất'), h('th', { class: 'l' }, 'Phù hợp với'), h('th', {}, ''))), body);
}
