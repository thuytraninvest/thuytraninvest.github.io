// Trang quản trị TFin (bản GitHub Pages): bật/tắt biểu đồ, lưu thẳng config/display.json vào kho GitHub
import { $, el } from './lib/dom.js?v=202701011515';
import { withAbbr } from './lib/abbr.js?v=202701011515';
import { initPosts, showList, isDirty } from './admin-posts.js?v=202701011515';
import { initFormulas } from './admin-formulas.js?v=202701011515';
import { initBctc, renderSaved } from './admin-bctc.js?v=202701011515';
import { initMacro, renderMacro } from './admin-macro.js?v=202701011515';
import { initShare, renderShare } from './admin-share.js?v=202701011515'; // B211: thị phần môi giới HOSE
import { initProjects, renderProjects } from './admin-projects.js?v=202701011515'; // B177: dữ liệu dự án BĐS/KCN
import { initAccess, renderAccess, accessDirty } from './admin-access.js?v=202701011515'; // B179: mã truy cập
import { initKafi, loadKafi, kafiDirty } from './admin-kafi.js?v=202701011515';
import { initOrder, renderOrder, orderDirty } from './admin-order.js?v=202701011515'; // B183: thứ tự Vĩ mô & Hàng hóa

const SECTOR_LABEL = { 'ngan-hang': 'Ngân hàng', 'chung-khoan': 'Chứng khoán', 'bat-dong-san': 'Bất động sản', 'san-xuat': 'Sản xuất' };
const FILE = 'config/display.json';
const LS = 'tfin_admin_github';
const REMOVED = new Set(['san-xuat|Tài sản & nguồn vốn|Diễn biến hoạt động kinh doanh vốn', 'san-xuat|Tài sản & nguồn vốn|Đầu tư tài chính ngắn hạn và dài hạn', 'bat-dong-san|Tài sản & nguồn vốn|Diễn biến hoạt động kinh doanh vốn', 'bat-dong-san|Tài sản & nguồn vốn|Đầu tư tài chính ngắn hạn và dài hạn', 'san-xuat|Vốn lưu động|Phải thu ngắn hạn', 'san-xuat|Vốn lưu động|Phải thu dài hạn', 'bat-dong-san|Vốn lưu động|Phải thu ngắn hạn', 'bat-dong-san|Vốn lưu động|Phải thu dài hạn', 'san-xuat|Vốn lưu động|Vòng quay hàng tồn kho', 'bat-dong-san|Vốn lưu động|Vòng quay hàng tồn kho', 'san-xuat|Hiệu quả & dòng tiền|Tương quan dòng tiền HĐKD và nghĩa vụ lãi tích luỹ', 'san-xuat|Hiệu quả & dòng tiền|Nghĩa vụ lãi tích luỹ', 'bat-dong-san|Hiệu quả & dòng tiền|Tương quan dòng tiền HĐKD và nghĩa vụ lãi tích luỹ', 'bat-dong-san|Hiệu quả & dòng tiền|Nghĩa vụ lãi tích luỹ', 'san-xuat|Kết quả kinh doanh|Lợi nhuận Tài chính', 'bat-dong-san|Kết quả kinh doanh|Lợi nhuận Tài chính', 'san-xuat|Kết quả kinh doanh|Biểu đồ doanh thu và lợi nhuận gộp', 'san-xuat|Kết quả kinh doanh|Biểu đồ doanh thu và lợi nhuận ròng', 'san-xuat|Kết quả kinh doanh|Lợi nhuận gộp', 'san-xuat|Kết quả kinh doanh|Lợi nhuận sau thuế', 'bat-dong-san|Kết quả kinh doanh|Biểu đồ doanh thu và lợi nhuận gộp', 'bat-dong-san|Kết quả kinh doanh|Biểu đồ doanh thu và lợi nhuận ròng', 'bat-dong-san|Kết quả kinh doanh|Lợi nhuận gộp', 'bat-dong-san|Kết quả kinh doanh|Lợi nhuận sau thuế', /* B147: chart đã gộp */ 'chung-khoan|Sinh lời|Biên lợi nhuận gộp', 'chung-khoan|Sinh lời|Doanh thu', 'chung-khoan|Môi giới|BLN Môi giới',
  'san-xuat|Kết quả kinh doanh|Biên lợi nhuận', 'bat-dong-san|Kết quả kinh doanh|Biên lợi nhuận',
  'chung-khoan|Cho vay margin|Tăng trưởng số tiền Margin cho vay', 'chung-khoan|Cho vay margin|Cho vay ký quỹ', 'chung-khoan|Tự doanh|Mảng Tự doanh', 'chung-khoan|Tự doanh|Hiệu suất đầu tư mảng tự doanh', 'chung-khoan|Tự doanh|BLN Tự doanh', 'chung-khoan|Tự doanh|Cơ cấu tài sản tự doanh', 'chung-khoan|Tự doanh|Tỷ trọng lãi FVTPL', 'chung-khoan|Tự doanh|Giá gốc FVTPL', 'chung-khoan|Tự doanh|Giá gốc AFS', 'chung-khoan|Tự doanh|Giá gốc HTM', 'chung-khoan|Tự doanh|Giá gốc đầu tư tài chính', 'chung-khoan|Xếp hạng|Biên lợi nhuận gộp (%)', 'chung-khoan|Xếp hạng|Tỷ trọng DT môi giới (%)', 'chung-khoan|Xếp hạng|Tăng trưởng margin (%)', 'chung-khoan|Xếp hạng|Margin rate (%)', 'chung-khoan|Xếp hạng|Tỷ lệ margin ĐANG CHO VAY (%)', 'chung-khoan|Xếp hạng|Tổng tài sản / VCSH (%)', 'chung-khoan|Xếp hạng|Tăng trưởng LNTT YoY (%)', 'chung-khoan|Xếp hạng|Take rate môi giới (%)', 'chung-khoan|So sánh|Sinh lời|Biên lợi nhuận gộp (%)']); // B103, B104
const SHOW_AS = { 'ngan-hang|Tăng trưởng LNTT': 'Lợi nhuận trước thuế và tăng trưởng YoY', 'ngan-hang|Cơ cấu nợ phải trả có lãi (2)': 'Tỷ trọng nợ phải trả có lãi', 'ngan-hang|Cơ cấu tài sản có lãi (2)': 'Tỷ trọng tài sản có lãi', 'ngan-hang|Cơ cấu danh mục đầu tư (2)': 'Tỷ trọng danh mục đầu tư', 'ngan-hang|Tăng trưởng tín dụng': 'Tăng trưởng tín dụng (khi xem theo năm)', 'ngan-hang|Tăng trưởng tín dụng (2)': 'Tăng trưởng tín dụng (khi xem theo quý)', 'bat-dong-san|Nợ phải trả / Tổng tài sản': 'Nợ phải trả và nợ phải trả / Tổng tài sản', 'san-xuat|CP bán hàng & QLDN / Doanh thu': 'Chi phí bán hàng & quản lý / Doanh thu', 'ngan-hang|Tỷ lệ thanh khoản LDR': 'Tỷ lệ thanh khoản LDR (đã vẽ chung trong chart LDR)', 'ngan-hang|Tiền gửi của TCTD khác / Nợ phải trả': 'Tiền gửi của TCTD khác / Nợ phải trả (web không hiện, đã thay bằng "Phụ thuộc vốn liên ngân hàng")', 'san-xuat|DGW doanh thu': 'Doanh thu của DGW', 'san-xuat|DGW lợi nhuận': 'Lợi nhuận của DGW', 'san-xuat|DGW cơ cấu doanh thu': 'Cơ cấu doanh thu của DGW', 'san-xuat|DGW tỷ trọng doanh thu': 'Tỷ trọng doanh thu của DGW', 'san-xuat|DGW tăng trưởng các mảng': 'Tăng trưởng các mảng của DGW (YoY)', 'san-xuat|DGW mảng Máy tính xách tay & MTB': 'Mảng máy tính xách tay & máy tính bảng', 'san-xuat|DGW mảng Điện thoại di động': 'Mảng điện thoại di động', 'san-xuat|DGW mảng Thiết bị văn phòng': 'Mảng thiết bị văn phòng', 'san-xuat|DGW mảng Đồ gia dụng': 'Mảng đồ gia dụng', 'san-xuat|DGW mảng Hàng tiêu dùng': 'Mảng hàng tiêu dùng', 'san-xuat|HPG sản lượng quý': 'Sản lượng tiêu thụ thép theo sản phẩm (nghìn tấn)', 'san-xuat|HPG cơ cấu': 'Cơ cấu sản lượng tiêu thụ theo sản phẩm (%)', 'san-xuat|HPG sản lượng tháng': 'Sản lượng tiêu thụ theo tháng (nghìn tấn) (chỉ khi xem theo quý)', 'san-xuat|HPG xuất khẩu': 'Sản lượng xuất khẩu / nội địa (nghìn tấn)', 'san-xuat|HPG Thép xây dựng': 'Thép xây dựng — sản lượng & tăng trưởng YoY', 'san-xuat|HPG Thép cuộn cán nóng (HRC)': 'Thép cuộn cán nóng (HRC) — sản lượng & tăng trưởng YoY', 'san-xuat|HPG Phôi thép (billet & slab)': 'Phôi thép — sản lượng & tăng trưởng YoY', 'san-xuat|HPG Ống thép': 'Ống thép — sản lượng & tăng trưởng YoY', 'san-xuat|HPG Tôn mạ': 'Tôn mạ — sản lượng & tăng trưởng YoY', 'san-xuat|BHX cửa hàng': 'Bách Hóa Xanh: số cửa hàng và doanh thu/cửa hàng', 'san-xuat|ĐMX cửa hàng': 'Điện Máy Xanh (gồm Era Blue): số cửa hàng và doanh thu/cửa hàng', 'san-xuat|Chuỗi nhỏ cửa hàng': 'Số cửa hàng An Khang, AVA Kids, Era Blue (khi gộp)', 'san-xuat|An Khang cửa hàng': 'Nhà thuốc An Khang: số cửa hàng (khi tách riêng)', 'san-xuat|Ava Kids cửa hàng': 'AVA Kids: số cửa hàng (khi tách riêng)', 'san-xuat|Era Blue cửa hàng': 'Era Blue (Indonesia): số cửa hàng (khi tách riêng)', 'san-xuat|DT tháng MWG': 'Doanh thu theo tháng của MWG', 'san-xuat|Tỷ trọng lũy kế': 'Tỷ trọng doanh thu lũy kế của MWG', 'san-xuat|Tỷ trọng tháng': 'Tỷ trọng doanh thu theo tháng của MWG', 'san-xuat|POW sản lượng': 'Sản lượng điện theo nhà máy (triệu kWh)', 'san-xuat|POW doanh thu': 'Doanh thu bán điện theo nhà máy (tỷ đồng)', 'san-xuat|POW tỷ trọng sản lượng': 'Tỷ trọng sản lượng điện theo nhà máy', 'san-xuat|POW tỷ trọng doanh thu': 'Tỷ trọng doanh thu bán điện theo nhà máy', 'san-xuat|POW Cà Mau 1&2': 'Cà Mau 1&2: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Nhơn Trạch 1': 'Nhơn Trạch 1: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Nhơn Trạch 2': 'Nhơn Trạch 2: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Nhơn Trạch 3&4': 'Nhơn Trạch 3&4: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Vũng Áng 1': 'Vũng Áng 1: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Hủa Na': 'Hủa Na: sản lượng, doanh thu và giá bán bình quân', 'san-xuat|POW Đakđrinh': 'Đakđrinh: doanh thu và tăng trưởng YoY', 'san-xuat|VHC cơ cấu sản phẩm': 'Cơ cấu doanh thu VHC theo sản phẩm', 'san-xuat|VHC tỷ trọng sản phẩm': 'Tỷ trọng doanh thu VHC theo sản phẩm', 'san-xuat|VHC tăng trưởng sản phẩm': 'Tăng trưởng doanh thu theo sản phẩm (YoY)', 'san-xuat|VHC sản phẩm Cá tra': 'Cá tra: doanh thu và tăng trưởng YoY', 'san-xuat|VHC sản phẩm Phụ phẩm': 'Phụ phẩm: doanh thu và tăng trưởng YoY', 'san-xuat|VHC sản phẩm Collagen & gelatin': 'Collagen & gelatin: doanh thu và tăng trưởng YoY', 'san-xuat|VHC sản phẩm Sản phẩm GTGT': 'Sản phẩm GTGT: doanh thu và tăng trưởng YoY', 'san-xuat|VHC sản phẩm Sản phẩm khác': 'Sản phẩm khác: doanh thu và tăng trưởng YoY', 'san-xuat|VHC cơ cấu thị trường': 'Cơ cấu doanh thu VHC theo thị trường', 'san-xuat|VHC tỷ trọng thị trường': 'Tỷ trọng doanh thu VHC theo thị trường', 'san-xuat|VHC tăng trưởng thị trường': 'Tăng trưởng doanh thu theo thị trường (YoY)', 'san-xuat|VHC thị trường Mỹ': 'Mỹ: doanh thu và tăng trưởng YoY', 'san-xuat|VHC thị trường EU': 'EU: doanh thu và tăng trưởng YoY', 'san-xuat|VHC thị trường Trung Quốc': 'Trung Quốc: doanh thu và tăng trưởng YoY', 'san-xuat|VHC thị trường Thị trường khác': 'Thị trường khác: doanh thu và tăng trưởng YoY', 'ngan-hang|Chi phí tín dụng': 'Chi phí tín dụng (4 quý gần nhất)', 'san-xuat|Doanh thu': 'Doanh thu, lợi nhuận và tăng trưởng YoY', 'bat-dong-san|Doanh thu': 'Doanh thu, lợi nhuận và tăng trưởng YoY', 'san-xuat|Cơ cấu doanh thu': 'Cơ cấu doanh thu & lợi nhuận', 'bat-dong-san|Cơ cấu doanh thu': 'Cơ cấu doanh thu & lợi nhuận', 'san-xuat|Hàng tồn kho': 'Hàng tồn kho & vòng quay', 'bat-dong-san|Hàng tồn kho': 'Hàng tồn kho & vòng quay', 'bat-dong-san|Tỷ trọng khoản phải thu': 'Phải thu ngắn hạn & dài hạn', 'san-xuat|Biểu đồ lưu chuyển dòng tiền': 'Lưu chuyển tiền tệ', 'bat-dong-san|Biểu đồ lưu chuyển dòng tiền': 'Lưu chuyển tiền tệ', 'san-xuat|Crack spread 3-2-1': 'Crack spread 3-2-1 (BSR) & giá dầu Brent', 'bat-dong-san|Dự án KCN': 'Dự án khu công nghiệp (KBC, IDC, SZC, BCM, VGC, SIP)', 'bat-dong-san|Dự án': 'Danh mục dự án nhà ở (12 mã BĐS dân cư)', 'ngan-hang|Ngành|Toàn ngành · Dư nợ tín dụng và tăng trưởng': 'Toàn ngành · Dư nợ tín dụng, tiền gửi và tăng trưởng', 'ngan-hang|Ngành|Toàn ngành · Tốc độ hình thành nợ xấu mới': 'Toàn ngành · Tốc độ hình thành và xử lý nợ xấu', /* B139: tên chart Chi tiết khớp web */ 'chung-khoan|Biên LNTT': 'Doanh thu, LNTT', 'chung-khoan|Mảng cho vay': 'Biên lợi nhuận cho vay', 'chung-khoan|Cấu trúc phân bổ tài sản': 'Tỷ trọng phân bổ tài sản', 'chung-khoan|Tài sản tự doanh': 'Tài sản & hiệu suất tự doanh', 'chung-khoan|Xếp hạng|Biên LN môi giới (%)': 'Biên LN & tỷ trọng DT môi giới', 'chung-khoan|Xếp hạng|Biên LNTT (%)': 'Biên LNTT & tăng trưởng LNTT', 'chung-khoan|Xếp hạng|Take rate cổ phiếu (%)': 'Take rate cổ phiếu & môi giới (gồm phái sinh)', 'chung-khoan|Xếp hạng|Margin spread (%)': 'Margin: lãi suất, spread & tỷ lệ đang cho vay' }; // B101: tên chart trên web khác khóa config
const short = (n) => n.replace(/ \(%\)$/, '');

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3200);
}

/* ================= Kết nối GitHub ================= */
let GH = null; // { owner, repo, branch, token }
function loadGH() { try { GH = JSON.parse(localStorage.getItem(LS)); } catch { GH = null; } return GH; }
function guessRepo() { // đoán kho từ địa chỉ web: <owner>.github.io[/<repo>]
  const h = location.hostname;
  if (!h.endsWith('.github.io')) return {};
  const owner = h.replace('.github.io', ''), seg = location.pathname.split('/').filter(Boolean)[0];
  return { owner, repo: seg && seg !== 'admin.html' ? seg : h };
}
const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
const b64encode = (s) => { const b = new TextEncoder().encode(s); let x = ''; b.forEach((c) => { x += String.fromCharCode(c); }); return btoa(x); };
async function gh(method, body, path = FILE) {
  const url = `https://api.github.com/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`
    + (method === 'GET' ? `?ref=${encodeURIComponent(GH.branch)}&t=${Date.now()}` : '');
  const r = await fetch(url, {
    method, cache: 'no-store',
    headers: { Authorization: `Bearer ${GH.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404 && method === 'GET' && path !== FILE) return null; // file chưa có
  if (r.status === 401) throw new Error('Token không hợp lệ hoặc đã hết hạn.');
  if (r.status === 403) throw new Error('Token chưa có quyền ghi (Contents: Read and write) cho kho này.');
  if (r.status === 404) throw new Error('Không tìm thấy kho hoặc file — kiểm tra tên tài khoản, kho, nhánh.');
  if (r.status === 409 || (r.status === 422 && /sha/i.test(j.message || ''))) throw new Error('File vừa được sửa ở nơi khác — tải lại trang rồi làm lại.');
  if (!r.ok) throw new Error(j.message || `GitHub báo lỗi ${r.status}`);
  return j;
}
// Đọc/ghi file bất kỳ trong kho — dùng cho Bài viết & Đầu tư
const api = {
  async get(path) {
    const j = await gh('GET', null, path); if (!j) return null;
    if (j.content == null || (j.encoding === 'none')) { // file > 1MB: lấy qua download_url
      const t = await fetch(j.download_url, { cache: 'no-store' }).then((x) => x.text()); return { sha: j.sha, text: t };
    }
    return { sha: j.sha, text: b64decode(j.content) };
  },
  put: (path, b64, sha, message) => gh('PUT', { message, content: b64, branch: GH.branch, ...(sha ? { sha } : {}) }, path),
  putText: (path, text, sha, message) => api.put(path, b64encode(text), sha, message),
  del: (path, sha, message) => gh('DELETE', { message, sha, branch: GH.branch }, path),
};

// Ghi nhiều file trong 1 commit (Git Data API) — dùng cho Cập nhật BCTC
async function ghGit(method, sub, body) {
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}/git/${sub}`, {
    method, cache: 'no-store',
    headers: { Authorization: `Bearer ${GH.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Token không hợp lệ hoặc đã hết hạn.');
  if (r.status === 403) throw new Error('Token chưa có quyền ghi (Contents: Read and write) cho kho này.');
  if (!r.ok) throw new Error(j.message || `GitHub báo lỗi ${r.status}`);
  return j;
}
async function commitFiles(files, message) {
  const ref = await ghGit('GET', `ref/heads/${encodeURIComponent(GH.branch)}`);
  const base = await ghGit('GET', `commits/${ref.object.sha}`);
  const tree = [];
  for (const f of files) {
    const b = await ghGit('POST', 'blobs', { content: f.b64 != null ? f.b64 : b64encode(f.text), encoding: 'base64' }); // f.b64: file nhị phân (xlsx)
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
  }
  const t = await ghGit('POST', 'trees', { base_tree: base.tree.sha, tree });
  const c = await ghGit('POST', 'commits', { message, tree: t.sha, parents: [ref.object.sha] });
  await ghGit('PATCH', `refs/heads/${encodeURIComponent(GH.branch)}`, { sha: c.sha });
  return c.sha;
}

function showSetup(msg) {
  ['pane-bctc', 'pane-fx', 'pane-display', 'pane-posts', 'pane-editor', 'pane-access', 'pane-order', 'adm-tabs'].forEach((id) => $(id).classList.add('hidden')); $('btn-disconnect').classList.add('hidden');
  $('gh-setup').classList.remove('hidden');
  const g = GH || guessRepo();
  $('gh-owner').value = g.owner || ''; $('gh-repo').value = g.repo || ''; $('gh-branch').value = g.branch || 'main';
  $('gh-err').textContent = msg || '';
}
$('gh-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  GH = { owner: $('gh-owner').value.trim(), repo: $('gh-repo').value.trim(), branch: $('gh-branch').value.trim() || 'main', token: $('gh-token').value.trim() };
  try { await load(); localStorage.setItem(LS, JSON.stringify(GH)); $('gh-token').value = ''; }
  catch (err) { $('gh-err').textContent = err.message; }
});
$('btn-disconnect').onclick = () => { localStorage.removeItem(LS); GH = null; showSetup('Đã ngắt kết nối. Token đã được xoá khỏi máy này.'); };

/* ================= Hiển thị biểu đồ ================= */
let CFG = {}, SAVED = '', SHA = null, curSector = null;

async function load() {
  const j = await gh('GET');
  SHA = j.sha; CFG = JSON.parse(b64decode(j.content)); SAVED = JSON.stringify(CFG);
  $('gh-setup').classList.add('hidden'); $('btn-disconnect').classList.remove('hidden'); $('adm-tabs').classList.remove('hidden');
  showPane(curPane);
  const SO = Object.keys(SECTOR_LABEL), sectors = Object.keys(CFG).filter((k) => !k.startsWith('_')).sort((a, b) => (SO.indexOf(a) + 1 || 99) - (SO.indexOf(b) + 1 || 99)); // B102: thứ tự ngành như web
  if (!sectors.includes(curSector)) curSector = sectors[0];
  $('disp-sector').replaceChildren(...sectors.map((s) => {
    const b = el('button', { 'data-v': s, 'aria-pressed': String(s === curSector) }, SECTOR_LABEL[s] || s);
    b.onclick = () => { curSector = s; $('disp-sector').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); };
    return b;
  }));
  render(); updateBar();
}

const savedVal = (path) => path.reduce((o, k) => (o == null ? o : o[k]), JSON.parse(SAVED));
function chk(label, obj, key, path) {
  const lab = el('label', { class: 'chk' });
  const inp = el('input', { type: 'checkbox' }); inp.checked = obj[key] !== false;
  const sync = () => { lab.classList.toggle('off', !inp.checked); lab.classList.toggle('changed', (savedVal(path) !== false) !== inp.checked); };
  inp.onchange = () => { obj[key] = inp.checked; sync(); updateBar(); };
  sync(); lab.append(inp, el('span', {}, label)); return lab;
}
function setAll(box, on) { box.querySelectorAll('input[type=checkbox]').forEach((i) => { if (i.checked !== on) { i.checked = on; i.onchange(); } }); }

function render() {
  const body = $('disp-body'); body.replaceChildren();
  const sec = CFG[curSector] || {};
  // B102: xếp các phần theo thứ tự trên web (Mã hiển thị → Ngành → Cơ cấu → Chi tiết → Xếp hạng → So sánh); phần lạ để cuối
  const SC_OV = new Set(); // ngành còn tab Tổng quan trên web (hiện không còn ngành nào)
  const TAB_ORDER = ['Mã hiển thị', 'Ngành', 'Cơ cấu', 'Chi tiết', 'Tách biểu đồ KPI', 'Xếp hạng', 'So sánh'];
  const rank = (t) => { const i = TAB_ORDER.indexOf(t); return i < 0 ? 99 : i; };
  for (const [tab, items] of Object.entries(sec).sort((a, b) => rank(a[0]) - rank(b[0]))) {
    if (tab === 'Tổng quan' && sec['Xếp hạng'] && !SC_OV.has(curSector)) continue; // B102: web đã bỏ tab Tổng quan — ô còn lại (Bảng chỉ số) hiện trong phần Xếp hạng
    const card = el('div', { class: 'card disp-tab' });
    card.appendChild(el('h3', {}, tab));
    const plain = el('div', { class: 'chk-grid' });
    const canOrder = ORDER_TABS.includes(tab); // danh sách biểu đồ có thứ tự trên web: kéo-thả để đổi thứ tự
    for (const [k, v] of Object.entries(items)) if (typeof v === 'boolean' && !REMOVED.has(`${curSector}|${tab}|${k}`)) { const lab = chk(SHOW_AS[`${curSector}|${tab}|${k}`] || withAbbr(k), items, k, [curSector, tab, k]); if (canOrder) dragFlat(lab, items, k, tab); plain.appendChild(lab); }
    if (tab === 'Xếp hạng' && sec['Tổng quan'] && !SC_OV.has(curSector)) { // B102: bảng chỉ số ở cuối phần Xếp hạng (khóa cũ 'Tổng quan' trong config)
      const ov = sec['Tổng quan'];
      for (const [k, v] of Object.entries(ov)) if (typeof v === 'boolean') plain.appendChild(chk(k + ' (cuối trang)', ov, k, [curSector, 'Tổng quan', k]));
    }
    if (plain.children.length) card.appendChild(plain);
    for (const [k, v] of Object.entries(items)) {
      if (typeof v !== 'object' || v === null) continue; // nhóm lồng: "Biểu đồ chỉ số"
      for (const [cat, inds] of Object.entries(v)) {
        const box = el('div', { class: 'cat' }), ch = el('div', { class: 'cat-h' });
        ch.appendChild(el('span', {}, `${k} · ${cat}`));
        const acts = el('span'), on = el('button', { class: 'mini', type: 'button' }, 'Hiện hết'), off = el('button', { class: 'mini', type: 'button' }, 'Ẩn hết');
        acts.append(on, off); ch.appendChild(acts); box.appendChild(ch);
        const g = el('div', { class: 'chk-grid' });
        Object.keys(inds).forEach((n) => {
          if ((k === 'Biểu đồ' && tab === 'Chi tiết' && REMOVED.has(`${curSector}|${cat}|${n}`)) || REMOVED.has(`${curSector}|${tab}|${cat}|${n}`)) return; // B103: chart Khoa đã bỏ — không hiện trong admin (vẫn tắt trong config)
          const lab = chk((k === 'Biểu đồ' && SHOW_AS[curSector + '|' + n]) || short(n), inds, n, [curSector, tab, k, cat, n]);
          if (k === 'Biểu đồ') dragItem(lab, v, cat, n);
          else if (ORDER_KEYS.includes(k)) dragFlat(lab, inds, n); // chỉ số: đổi thứ tự trong cùng nhóm
          g.appendChild(lab);
        });
        if (k === 'Biểu đồ') dropZone(g, v, cat);
        on.onclick = () => setAll(g, true); off.onclick = () => setAll(g, false);
        box.appendChild(g); card.appendChild(box);
      }
    }
    body.appendChild(card);
  }
}
/* ---- kéo-thả đổi thứ tự trong danh sách phẳng (Ngân hàng: Ngành, Cơ cấu) ---- */
const ORDER_TABS = ['Ngành', 'Xếp hạng', 'Cơ cấu'], ORDER_KEYS = ['Chỉ số', 'Biểu đồ chỉ số'];
let DRAGF = null; // { items, key }
function dragFlat(lab, items, key) {
  lab.draggable = true; lab.classList.add('drag');
  lab.title = 'Kéo để đổi thứ tự hiển thị trên web';
  lab.addEventListener('dragstart', (e) => { DRAGF = { items, key }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', key); lab.classList.add('dragging'); });
  lab.addEventListener('dragend', () => { DRAGF = null; lab.classList.remove('dragging'); document.querySelectorAll('.drop-before').forEach((x) => x.classList.remove('drop-before')); });
  lab.addEventListener('dragover', (e) => { if (!DRAGF || DRAGF.items !== items) return; e.preventDefault(); lab.classList.add('drop-before'); });
  lab.addEventListener('dragleave', () => lab.classList.remove('drop-before'));
  lab.addEventListener('drop', (e) => {
    if (!DRAGF || DRAGF.items !== items || DRAGF.key === key) return; e.preventDefault(); e.stopPropagation();
    const mv = DRAGF.key, ent = Object.entries(items).filter(([k]) => k !== mv), val = items[mv];
    ent.splice(ent.findIndex(([k]) => k === key), 0, [mv, val]); // đặt trước biểu đồ được thả lên
    for (const k of Object.keys(items)) delete items[k];
    Object.assign(items, Object.fromEntries(ent));
    render(); updateBar();
  });
}
/* ---- kéo-thả biểu đồ giữa các nhóm / đổi thứ tự (chỉ mục "Biểu đồ") ---- */
let DRAG = null; // { grp, cat, key }
function dragItem(lab, grp, cat, key) {
  lab.draggable = true; lab.classList.add('drag');
  lab.title = 'Kéo để chuyển sang nhóm khác hoặc đổi thứ tự';
  lab.addEventListener('dragstart', (e) => { DRAG = { grp, cat, key }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', key); lab.classList.add('dragging'); });
  lab.addEventListener('dragend', () => { DRAG = null; lab.classList.remove('dragging'); document.querySelectorAll('.drop-before,.drop-over').forEach((x) => x.classList.remove('drop-before', 'drop-over')); });
  lab.addEventListener('dragover', (e) => { if (!DRAG || DRAG.grp !== grp) return; e.preventDefault(); lab.classList.add('drop-before'); });
  lab.addEventListener('dragleave', () => lab.classList.remove('drop-before'));
  lab.addEventListener('drop', (e) => { if (!DRAG || DRAG.grp !== grp) return; e.preventDefault(); e.stopPropagation(); moveChart(grp, DRAG.cat, DRAG.key, cat, key); });
}
function dropZone(g, grp, cat) {
  g.addEventListener('dragover', (e) => { if (!DRAG || DRAG.grp !== grp) return; e.preventDefault(); g.classList.add('drop-over'); });
  g.addEventListener('dragleave', (e) => { if (!g.contains(e.relatedTarget)) g.classList.remove('drop-over'); });
  g.addEventListener('drop', (e) => { if (!DRAG || DRAG.grp !== grp) return; e.preventDefault(); moveChart(grp, DRAG.cat, DRAG.key, cat, null); });
}
// chuyển biểu đồ 'key' từ nhóm 'from' sang nhóm 'to', đặt trước 'before' (null = cuối nhóm)
function moveChart(grp, from, key, to, before) {
  if (key === before) return;
  const val = grp[from][key];
  const src = Object.entries(grp[from]).filter(([k]) => k !== key);
  if (from !== to) { grp[from] = Object.fromEntries(src); }
  const base = from === to ? src : Object.entries(grp[to]);
  const i = before == null ? base.length : base.findIndex(([k]) => k === before);
  base.splice(i < 0 ? base.length : i, 0, [key, val]);
  // giữ thứ tự các nhóm như cũ
  const order = Object.keys(grp), out = {};
  for (const c of order) out[c] = c === to ? Object.fromEntries(base) : grp[c];
  for (const c of order) delete grp[c];
  Object.assign(grp, out);
  render(); updateBar();
}
// số biểu đồ đổi nhóm / nhóm bị đổi thứ tự so với bản đã lưu
function layoutChanges(a, b) {
  let n = 0;
  const walk = (x, y) => {
    for (const k of Object.keys(x || {})) {
      if (k === 'Biểu đồ' && typeof x[k] === 'object') {
        const where = (o) => { const m = {}; for (const [c, ks] of Object.entries(o || {})) Object.keys(ks || {}).forEach((kk, i) => { m[kk] = c; }); return m; };
        const wa = where(x[k]), wb = where((y || {})[k]);
        for (const kk of Object.keys(wa)) if (wb[kk] && wb[kk] !== wa[kk]) n++;
        for (const c of Object.keys(x[k])) {
          const sa = Object.keys(x[k][c] || {}).filter((kk) => wb[kk] === c), sb = Object.keys(((y || {})[k] || {})[c] || {}).filter((kk) => wa[kk] === c);
          if (sa.join('|') !== sb.join('|')) n++;
        }
      } else if (typeof x[k] === 'object' && x[k]) {
        // danh sách bật/tắt bị đổi thứ tự (kéo-thả) cũng tính là 1 thay đổi
        const ka = Object.keys(x[k]).filter((kk) => typeof x[k][kk] === 'boolean'), yk = (y || {})[k] || {}, kb = Object.keys(yk).filter((kk) => ka.includes(kk));
        if (ka.length > 1 && ka.filter((kk) => kb.includes(kk)).join('|') !== kb.join('|')) n++;
        walk(x[k], yk);
      }
    }
  };
  walk(a, b); return n;
}
function countChanges() {
  let n = 0;
  const walk = (a, b) => { for (const k of Object.keys(a)) { if (typeof a[k] === 'object' && a[k]) walk(a[k], (b || {})[k] || {}); else if (typeof a[k] === 'boolean' && a[k] !== ((b || {})[k] !== false)) n++; } };
  walk(CFG, JSON.parse(SAVED)); return n + layoutChanges(CFG, JSON.parse(SAVED));
}
function countOff(o) { let n = 0; for (const v of Object.values(o || {})) { if (v === false) n++; else if (typeof v === 'object' && v) n += countOff(v); } return n; }
function updateBar() {
  const n = countChanges();
  $('save-msg').textContent = n ? `${n} thay đổi chưa lưu (tất cả các ngành)` : `Đã lưu · ${countOff(CFG[curSector])} mục đang ẩn ở ngành này`;
  $('save-msg').classList.toggle('dirty', !!n);
  $('btn-save').disabled = !n;
}
// Gộp thay đổi của mình (so với bản đã tải) vào bản mới nhất trên GitHub — khi file vừa được sửa ở nơi khác
function mergeInto(latest, mine, base) {
  const walk = (L, M, B) => {
    for (const k of Object.keys(M)) {
      const m = M[k], b = (B || {})[k];
      if (k === 'Biểu đồ' && typeof m === 'object' && m && JSON.stringify(m) !== JSON.stringify(b)) {
        // bố cục biểu đồ (kéo-thả): lấy theo bản của mình, giữ thêm biểu đồ mới chỉ có trên bản mới nhất
        const all = new Set(Object.values(m).flatMap((o) => Object.keys(o || {})));
        const out = JSON.parse(JSON.stringify(m));
        // B113: bật/tắt từng biểu đồ mà mình KHÔNG đổi thì lấy theo bản mới nhất (tránh ghi đè thay đổi ở nơi khác bằng bản cũ)
        const flat = (x) => Object.assign({}, ...Object.values(x || {}).map((o) => o || {})), fb = flat(b), fl = flat(L[k]);
        for (const o of Object.values(out)) for (const kk of Object.keys(o || {})) if (o[kk] === fb[kk] && kk in fl) o[kk] = fl[kk];
        for (const g of Object.keys(out)) if (!Object.keys(out[g] || {}).length && !(g in (L[k] || {}))) delete out[g]; // nhóm rỗng đã xóa ở bản mới nhất
        for (const [g, o] of Object.entries(L[k] || {})) for (const [kk, v] of Object.entries(o || {})) if (!all.has(kk)) (out[g] = out[g] || {})[kk] = v;
        L[k] = out; continue;
      }
      if (typeof m === 'object' && m) { if (typeof L[k] !== 'object' || !L[k]) L[k] = {}; walk(L[k], m, b); }
      else if (m !== b) L[k] = m;
    }
  };
  walk(latest, mine, base); return latest;
}
$('btn-save').onclick = async () => {
  $('btn-save').disabled = true; $('save-msg').textContent = 'Đang lưu lên GitHub…';
  const put = () => gh('PUT', { message: 'Thủy Trần Invest: cập nhật hiển thị biểu đồ', content: b64encode(JSON.stringify(CFG, null, 2) + '\n'), sha: SHA, branch: GH.branch });
  try {
    let j;
    try { j = await put(); } catch (e) {
      if (!/sửa ở nơi khác/.test(e.message)) throw e;
      // file đã đổi ở nơi khác: lấy bản mới nhất, gộp thay đổi của mình vào rồi lưu lại
      const g = await gh('GET');
      CFG = mergeInto(JSON.parse(b64decode(g.content)), CFG, JSON.parse(SAVED)); SHA = g.sha;
      j = await put();
    }
    SHA = j.content.sha; SAVED = JSON.stringify(CFG); render(); updateBar();
    toast('Đã lưu tất cả thay đổi — web cập nhật sau khoảng 1–3 phút');
  } catch (e) { toast(e.message); updateBar(); }
};
$('btn-reset').onclick = () => {
  const walk = (o) => { for (const k of Object.keys(o)) { if (o[k] === false) o[k] = true; else if (typeof o[k] === 'object' && o[k]) walk(o[k]); } };
  walk(CFG[curSector] || {}); render(); updateBar();
};
window.addEventListener('beforeunload', (e) => { if ((SAVED && countChanges()) || isDirty() || kafiDirty() || accessDirty() || orderDirty()) { e.preventDefault(); e.returnValue = ''; } });

/* ================= Chuyển mục: Hiển thị biểu đồ / Bài viết / Đầu tư ================= */
let curPane = sessionStorage.getItem('tfin_admin_pane') || 'display';
function showPane(p) {
  curPane = p; sessionStorage.setItem('tfin_admin_pane', p);
  $('adm-tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pane === p)));
  $('pane-display').classList.toggle('hidden', p !== 'display');
  $('pane-bctc').classList.toggle('hidden', p !== 'bctc');
  $('pane-fx').classList.toggle('hidden', p !== 'fx');
  $('pane-kafi').classList.toggle('hidden', p !== 'kafi');
  $('pane-note').classList.toggle('hidden', p !== 'note');
  $('pane-access').classList.toggle('hidden', p !== 'access');
  $('pane-order').classList.toggle('hidden', p !== 'order');
  if (p === 'order' && GH) renderOrder();
  if (p === 'access' && GH) renderAccess();
  if (p === 'kafi') loadKafi().catch((e) => toast(e.message));
  if (p === 'bctc' && GH) { renderSaved(); renderMacro(); renderShare(); renderProjects(); } // danh sách file đã lưu + tín dụng toàn hệ thống (cần đã kết nối GitHub)
  if (p === 'display' || p === 'bctc' || p === 'fx' || p === 'kafi' || p === 'note' || p === 'access' || p === 'order') { $('pane-posts').classList.add('hidden'); $('pane-editor').classList.add('hidden'); }
  else showList(p);
}
$('adm-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pane]'); if (!b || b.dataset.pane === curPane && b.dataset.pane === 'display') return;
  if (curPane === 'display' && countChanges()) { toast('Bạn còn thay đổi biểu đồ chưa lưu — bấm “Lưu thay đổi” trước.'); return; }
  if (curPane === 'kafi' && kafiDirty()) { toast('Bạn còn thay đổi trang KAFI chưa lưu — bấm “Lưu thay đổi” trước.'); return; }
  if (curPane === 'order' && orderDirty()) { toast('Bạn còn thay đổi thứ tự Vĩ mô / Hàng hóa chưa lưu — bấm “Lưu thứ tự” trước.'); return; }
  if (curPane === 'access' && accessDirty()) { toast('Bạn còn thay đổi mã truy cập chưa lưu — bấm “Lưu thay đổi” trước.'); return; }
  showPane(b.dataset.pane);
});
initPosts({ api, toast });
initBctc({ api, toast, commitFiles });
initMacro({ api, toast }); initShare({ api, toast });
initProjects({ api, toast, commitFiles });
initAccess({ api, toast });
initOrder({ api, toast });
initFormulas();
initKafi({ api, toast });

/* ================= Khởi động ================= */
if (loadGH()) load().catch((e) => showSetup(e.message)); else showSetup();
