// Danh sách ngành trong mục Số liệu. Thêm ngành mới: tạo file cấu hình + file data/sectors/<key>.json rồi khai báo ở đây.
import bank from './bank.js?v=202701011458';
import securities from './securities.js?v=202701011458';
import realestate from './realestate.js?v=202701011458';
import production from './production.js?v=202701011458';

export const SECTORS = [
  bank,
  securities,
  realestate,
  production,
];
export const sectorBySlug = (slug) => SECTORS.find((s) => s.slug === slug);
