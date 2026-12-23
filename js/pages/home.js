// TRANG CHỦ: tổng hợp nhanh các ngành + lối vào Bài viết (Đầu tư là tab riêng trên menu)
import { el } from '../lib/dom.js?v=202612232253';
import { fmt, withUnit, qLabel, pctChg, chgHtml, fmtDate } from '../lib/format.js?v=202612232253';
import { SECTORS } from '../sectors/index.js?v=202612232253';
import { loadSector, sumEnt } from './data.js?v=202612232253';
import { loadIndex, SECTIONS } from './content.js?v=202612232253';
import { getJSON } from '../lib/dom.js?v=202612232253';

// Mỗi ngành một "biến số sống còn" — chỉnh nội dung tại đây
const FOCUS = [
  { slug: 'ngan-hang', label: 'Ngân hàng', lead: 'Chất lượng lợi nhuận đi kèm chất lượng tài sản',
    metrics: ['Tăng trưởng tín dụng, huy động', 'NIM', 'Nợ xấu và nợ nhóm 2', 'LLR bao phủ nợ xấu'] },
  { slug: 'chung-khoan', label: 'Chứng khoán', lead: 'Lợi nhuận gắn với thanh khoản và quy mô vốn',
    metrics: ['Môi giới', 'Cho vay margin', 'Tự doanh', 'IB (ngân hàng đầu tư)'] },
  { slug: 'bat-dong-san', label: 'Bất động sản', lead: 'Bán hàng đi trước, lợi nhuận theo sau',
    metrics: ['Presales', 'Backlog', 'Người mua trả tiền trước', 'Hàng tồn kho', 'Nợ vay', 'Quỹ đất'] },
  { slug: 'san-xuat', label: 'Sản xuất', lead: 'Tăng trưởng đến từ công suất và giá bán',
    metrics: ['Quy mô nhà máy, cửa hàng', 'Tồn kho', 'Giá nguyên vật liệu', 'Biên gộp'] },
];

export async function render(root) {
  document.title = 'Thủy Trần Invest — Dữ liệu & phân tích đầu tư';
  document.getElementById('foot-note').textContent = '';
  root.innerHTML = `
  <main class="home">
    <section class="hero">
      <div>
        <div class="hero-eyebrow">Trust · Finance · Independence</div>
        <p>Số liệu tài chính các ngành niêm yết được tổng hợp mỗi quý, trình bày bằng biểu đồ trực quan, so sánh được giữa các doanh nghiệp.</p>
        <div class="hero-cta"><a class="btn" href="#/so-lieu/ngan-hang">Xem số liệu</a><a class="btn ghost" href="#/bai-viet">Đọc bài viết</a></div>
      </div>
    </section>
    <section class="focus" id="diem-can-soi">
      <div class="section-t">Điểm cần soi theo ngành</div>
      <div class="grid g4" id="home-focus"></div>
    </section>
    <div style="margin-top:28px">
      <div><div class="section-t" style="margin-top:0">Bài viết mới</div><div id="home-posts"></div></div>
    </div>
    <section class="about" id="ve-tfin">
      <div class="section-t">Về Thủy Trần Invest</div>
      <div class="grid g3">
        <details class="card about-card">
          <summary><div class="about-letter">T</div><div><h3>Trust</h3><div class="about-slogan">Tin vào số liệu</div></div><span class="about-more">Xem thêm</span></summary>
          <p>Mọi quyết định tài chính đều bắt đầu từ niềm tin, và niềm tin phải đến từ số liệu thật. Thủy Trần Invest tổng hợp báo cáo của các doanh nghiệp ngân hàng, chứng khoán, bất động sản, sản xuất... thành biểu đồ rõ ràng, có nguồn gốc. Bạn tự nhìn, tự so sánh, tự kết luận, không cần nghe lời đồn hay "tin nội bộ". Uy tín không đến từ lời hứa, mà từ từng con số được trình bày minh bạch.</p>
        </details>
        <details class="card about-card">
          <summary><div class="about-letter">F</div><div><h3>Finance</h3><div class="about-slogan">Hiểu về tài chính</div></div><span class="about-more">Xem thêm</span></summary>
          <p>Tài chính không chỉ dành cho người trong ngành, cũng không chỉ xoay quanh chứng khoán. Tài chính hiện diện trong mọi quyết định liên quan đến tiền bạc: từ chi tiêu, tiết kiệm, vay mua nhà, mua xe đến lựa chọn đầu tư vào cổ phiếu, trái phiếu, vàng, chứng chỉ quỹ hay bất động sản.</p>
          <p>Rộng hơn, đó còn là câu chuyện về doanh nghiệp, ngành nghề và kinh tế vĩ mô: lãi suất, tỷ giá, lạm phát, tín dụng và chính sách Nhà nước – những yếu tố định hình dòng tiền và cơ hội đầu tư.</p>
          <p>Thủy Trần Invest ra đời để giúp bạn hiểu tài chính một cách đơn giản. Không có một công thức tài chính đúng cho tất cả, chỉ có lựa chọn phù hợp nhất với từng người.</p>
        </details>
        <details class="card about-card">
          <summary><div class="about-letter">in</div><div><h3>Independence</h3><div class="about-slogan">Tự do để nói Không</div></div><span class="about-more">Xem thêm</span></summary>
          <p>Tự do tài chính không phải là sở hữu thật nhiều tiền, mà là khi tiền bạc không còn quyết định thay bạn cách sống. Khi tài sản và nguồn thu nhập đủ vững vàng, bạn có quyền nói KHÔNG:</p>
          <ul>
            <li><b>Công việc không phù hợp.</b> Bạn có quyền từ chối một môi trường độc hại, một công việc khiến mình kiệt sức hay những cơ hội đi ngược lại nguyên tắc cá nhân.</li>
            <li><b>Những mối quan hệ tiêu hao.</b> Bạn không cần duy trì những cuộc gặp gỡ xã giao hay các mối quan hệ chỉ vì lợi ích hoặc áp lực.</li>
            <li><b>Cuộc đua vật chất.</b> Bạn không cần mua sắm để chứng minh bản thân, không phải chạy theo tiêu chuẩn sống của người khác, bởi bạn hiểu mình thực sự cần gì.</li>
          </ul>
        </details>
      </div>
    </section>
    <section id="home-contact" style="margin-top:28px"></section>
  </main>`;

  const fb = root.querySelector('#home-focus');
  FOCUS.forEach((f) => {
    const sc = SECTORS.find((x) => x.slug === f.slug) || {};
    const live = sc.slug && !sc.comingSoon;
    const card = el(live ? 'a' : 'div', { class: 'card focus-card', ...(live ? { href: `#/so-lieu/${f.slug}` } : {}) });
    card.append(el('span', { class: 'focus-sector' }, f.label), el('div', { class: 'focus-lead' }, f.lead));
    const chips = el('div', { class: 'focus-chips' });
    f.metrics.forEach((m) => chips.appendChild(el('span', { class: 'focus-chip' }, m)));
    card.append(chips);
    fb.appendChild(card);
  });

  const posts = await loadIndex(SECTIONS['bai-viet']);
  const pb = root.querySelector('#home-posts');
  if (!posts.length) pb.appendChild(el('div', { class: 'card empty-sm' }, 'Chưa có bài viết.'));
  posts.slice(0, 3).forEach((p) => pb.appendChild(postTitle(p, '#/bai-viet/')));

  // B180 (Khoa 22/12): khung liên hệ giống cuối trang KAFI — dùng chung thông tin ở content/kafi.json (sửa ở Admin → KAFI là đổi cả 2 nơi)
  try {
    const c = (await getJSON(`content/kafi.json?t=${Math.floor(Date.now() / 60000)}`)).contact;
    if (c && c.name) {
      const info = el('div', { class: 'kc-info' }), tel = el('a', { class: 'kc-phone', href: `tel:${c.phone}` }, c.phoneText || c.phone);
      info.append(el('b', { class: 'kc-name' }, c.name), el('span', { class: 'kc-sep' }), tel, el('span', { class: 'kc-sep' }), el('span', { class: 'kc-title' }, c.title || ''));
      const box = el('div', { class: 'kafi-contact' }); box.append(info);
      if (c.zalo) box.append(el('a', { class: 'kc-btn', href: c.zalo, target: '_blank', rel: 'noopener' }, c.button || 'Tư vấn qua Zalo →'));
      root.querySelector('#home-contact').append(box);
    }
  } catch (e) { /* không tải được thì bỏ qua khung liên hệ */ }

}

// Trang chủ: chỉ hiện tiêu đề, bấm vào mở bài đầy đủ
function postTitle(p, base) {
  return el('a', { class: 'card post-title-row', href: base + p.slug }, p.title);
}

export function postItem(p, base = '#/bai-viet/') {
  const a = el('a', { class: 'card post-item', href: base + p.slug });
  const meta = [p.date && fmtDate(p.date), p.category].filter(Boolean).join(' · ');
  if (meta) a.appendChild(el('div', { class: 'post-meta' }, meta));
  a.appendChild(el('h3', {}, p.title));
  if (p.summary) a.appendChild(el('p', {}, p.summary));
  return a;
}
