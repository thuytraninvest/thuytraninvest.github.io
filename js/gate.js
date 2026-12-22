/* B179 (Khoa 22/12): cổng mã truy cập cho cả web + dùng thử miễn phí mỗi ngày (phương án A — chặn người xem bình thường).
   Danh sách mã ở config/access.json: chỉ lưu mã đã băm (SHA-256), ghi chú, hạn dùng, bật/tắt. Quản lý ở Admin → "Mã truy cập".
   Dùng thử: đếm thời gian xem (chỉ khi tab đang mở trên màn hình) theo ngày giờ VN; hết hạn mức thì khoá đến hôm sau.
   Lưu ý: đây là cánh cửa khép, không phải khoá thật — người rành kỹ thuật vẫn lách được (xem phương án B). */
(function () {
  const K_CODE = 'tti-code', K_TRIAL = 'tti-trial';
  const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } } };
  const vnDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const norm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
  const fmtD = (d) => (d ? d.split('-').reverse().join('/') : '');
  async function check(cfg, code) {
    const h = await sha('tti:' + norm(code)), e = (cfg.codes || []).find((x) => x.h === h);
    if (!e) return { ok: false, msg: 'Mã không đúng. Kiểm tra lại hoặc liên hệ để nhận mã.' };
    if (e.on === false) return { ok: false, msg: 'Mã này đã bị khoá.' };
    if (e.exp && e.exp < vnDay()) return { ok: false, msg: `Mã đã hết hạn ngày ${fmtD(e.exp)}.` };
    return { ok: true, e };
  }
  // giao diện
  const css = `#tti-gate{position:fixed;inset:0;z-index:99999;background:rgba(12,38,24,.55);backdrop-filter:blur(10px) saturate(.9);-webkit-backdrop-filter:blur(10px) saturate(.9);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit;animation:ttiF .25s ease}
@keyframes ttiF{from{opacity:0}to{opacity:1}}@keyframes ttiU{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#tti-gate .b{background:#fff;border-radius:20px;box-shadow:0 24px 60px rgba(0,0,0,.28);max-width:400px;width:100%;overflow:hidden;animation:ttiU .3s ease}
#tti-gate .hd{background:linear-gradient(135deg,#14532D 0%,#227C45 100%);padding:22px 26px 20px;color:#fff;position:relative}
#tti-gate .hd .lg0{display:inline-flex;align-items:center;justify-content:center;background:#fff;border-radius:12px;padding:6px 10px;margin-bottom:14px}#tti-gate .hd img{height:30px;display:block}
#tti-gate .hd h2{font-size:20px;line-height:1.3;margin:0 0 4px;font-weight:700;color:#fff}#tti-gate .hd p{margin:0;font-size:13.5px;opacity:.85;line-height:1.5}
#tti-gate .bd{padding:20px 26px 22px}
#tti-gate ul{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:9px}#tti-gate li{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;color:#2b3a32;line-height:1.45}
#tti-gate li i{flex:none;width:20px;height:20px;border-radius:50%;background:#EAF5EE;color:#227C45;font-style:normal;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;margin-top:1px}
#tti-gate .btn1,#tti-gate .btn2{display:block;width:100%;font:inherit;font-size:15px;font-weight:700;border-radius:12px;padding:12px;cursor:pointer;transition:transform .08s,box-shadow .15s}
#tti-gate .btn1{border:0;background:#227C45;color:#fff;box-shadow:0 6px 16px rgba(34,124,69,.28)}#tti-gate .btn1:hover{box-shadow:0 8px 20px rgba(34,124,69,.38)}#tti-gate .btn1:active,#tti-gate .btn2:active{transform:scale(.985)}#tti-gate .btn1[disabled]{opacity:.6}
#tti-gate .btn2{margin-top:10px;background:#fff;color:#14532D;border:1.5px solid #CFE3D6}#tti-gate .btn2:hover{background:#F4FAF6}
#tti-gate .btn2 small{display:block;font-weight:500;font-size:12px;color:#6b7c72;margin-top:2px}
#tti-gate .code{width:100%;box-sizing:border-box;font:inherit;font-size:28px;font-weight:700;letter-spacing:14px;text-indent:14px;text-align:center;padding:12px 8px;border:1.5px solid #CFE3D6;border-radius:14px;margin:4px 0 6px;color:#14532D;background:#F8FBF9;outline:none;font-variant-numeric:tabular-nums}
#tti-gate .code:focus{border-color:#227C45;background:#fff;box-shadow:0 0 0 4px rgba(34,124,69,.12)}#tti-gate .code::placeholder{color:#C3D3C9;letter-spacing:10px}
#tti-gate .er{color:#b3261e;font-size:13px;min-height:19px;margin:2px 0 10px;text-align:center}
#tti-gate .bk{display:block;margin:12px auto 0;background:none;border:0;color:#5b6b62;font:inherit;font-size:13px;cursor:pointer}#tti-gate .bk:hover{color:#14532D}
#tti-gate .ct{font-size:12.5px;color:#6b7c72;text-align:center;margin-top:16px;padding-top:14px;border-top:1px solid #EEF2EF}
#tti-gate .tm{display:flex;gap:10px;align-items:center;background:#FFF6E5;color:#7a5200;border-radius:12px;padding:10px 12px;font-size:13px;margin-bottom:14px}
#tti-bar{margin-left:auto;display:flex;align-items:center;gap:10px;font-size:13px;color:#14532D;white-space:nowrap}
#tti-bar span{background:#EEF6F0;border:1px solid #DCE9E0;border-radius:999px;padding:5px 11px}#tti-bar b{font-weight:700}
#tti-bar button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:7px 14px;background:#227C45;color:#fff;cursor:pointer}#tti-bar button:hover{background:#14532D}
#tti-bar .lb{font-style:normal}@media (max-width:1240px) and (min-width:1001px){#tti-bar .lb{display:none}#tti-bar{gap:6px}#tti-bar span{padding:5px 9px}#tti-bar button{padding:7px 11px}}
@media (max-width:1120px) and (min-width:1001px){#tti-bar span{display:none}} /* màn ~1024px: menu chiếm gần hết, chỉ để nút Đăng nhập */
@media (max-width:560px){#tti-bar{gap:6px;font-size:12px}#tti-bar span{padding:4px 9px}#tti-bar button{padding:6px 11px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  let CFG = null, timer = null;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function showGate(reason) {
    const old = document.getElementById('tti-gate'); if (old) old.remove();
    const bar = document.getElementById('tti-bar'); if (bar && reason !== 'code') bar.remove(); // bấm Đăng nhập lúc đang xem thử: giữ đồng hồ, đóng được
    const g = document.createElement('div'); g.id = 'tti-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true');
    const lim = (CFG && CFG.trialMin != null) ? CFG.trialMin : 10, contact = esc((CFG && CFG.contact) || 'Liên hệ Thủy Trần Invest để nhận mã truy cập.');
    const head = (t, sub) => `<div class="hd"><span class="lg0"><img src="assets/img/logo.png" alt="Thủy Trần Invest"></span><h2>${t}</h2><p>${sub}</p></div>`;
    const login = (msg) => `${head('Đăng nhập', 'Nhập mã truy cập 6 số Thủy Trần Invest đã gửi cho bạn.')}
      <div class="bd">${msg ? `<div class="tm">⏱ <span>${msg}</span></div>` : ''}<form><input class="code" autocomplete="off" inputmode="numeric" maxlength="6" spellcheck="false" placeholder="••••••" aria-label="Mã truy cập 6 số">
        <div class="er" aria-live="polite"></div><button type="submit" class="btn1">Vào xem</button></form>
        ${reason === 'code' && timer ? '<button type="button" class="bk">Để sau, xem thử tiếp</button>' : ''}<div class="ct">${contact}</div></div>`;
    const card = document.createElement('div'); card.className = 'b'; g.appendChild(card);
    const bindLogin = () => {
      const f = card.querySelector('form'), inp = card.querySelector('.code'), er = card.querySelector('.er'), btn = f.querySelector('button');
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); er.textContent = ''; };
      f.onsubmit = async (ev) => { ev.preventDefault(); if (!norm(inp.value)) return; btn.disabled = true; er.textContent = '';
        const r = await check(CFG, inp.value); btn.disabled = false;
        if (!r.ok) { er.textContent = r.msg; inp.select(); return; }
        ls.set(K_CODE, norm(inp.value)); g.remove(); if (timer) { clearInterval(timer); timer = null; } };
      const bk = card.querySelector('.bk'); if (bk) bk.onclick = () => g.remove();
      setTimeout(() => inp.focus(), 50);
    };
    const showLogin = () => { card.innerHTML = login(reason === 'trial' ? `Bạn đã dùng hết ${lim} phút xem thử hôm nay. Nhập mã để xem tiếp, hoặc quay lại vào ngày mai.` : ''); bindLogin(); };
    showLogin();
    document.body.appendChild(g);
  }
  function startTrial() {
    const lim = ((CFG && CFG.trialMin != null) ? CFG.trialMin : 10) * 60e3;
    let t = ls.get(K_TRIAL); if (!t || t.d !== vnDay()) t = { d: vnDay(), ms: 0 };
    if (!lim) { showGate('code'); return; } // admin đặt 0 phút = không cho xem thử
    if (t.ms >= lim) { showGate('trial'); return; }
    const bar = document.createElement('div'); bar.id = 'tti-bar';
    bar.innerHTML = '<span><i class="lb">Xem thử · </i>còn <b>--</b></span><button type="button">Đăng nhập</button>';
    bar.querySelector('button').onclick = () => showGate('code');
    const top = document.querySelector('header.top .top-in') || document.querySelector('header.top'); if (top) top.appendChild(bar); else document.body.prepend(bar); // B181: gọn trên thanh menu, góc phải
    let last = Date.now(), n = 0;
    const tick = () => {
      const now = Date.now(), dt = Math.min(now - last, 5000); last = now;
      if (t.d !== vnDay()) t = { d: vnDay(), ms: 0 }; // qua ngày mới
      if (document.visibilityState === 'visible' && !document.getElementById('tti-gate')) t.ms += dt;
      const left = Math.max(0, lim - t.ms), b = bar.querySelector('b'); if (b) b.textContent = left < 60e3 ? 'dưới 1 phút' : `${Math.ceil(left / 60e3)} phút`; // chỉ hiện phút, không đếm giây
      if (++n % 5 === 0 || left <= 0) ls.set(K_TRIAL, t);
      if (left <= 0) { clearInterval(timer); timer = null; ls.set(K_TRIAL, t); showGate('trial'); }
    };
    tick(); timer = setInterval(tick, 1000);
    addEventListener('pagehide', () => { if (timer) ls.set(K_TRIAL, t); }); // tải lại / đóng trang: lưu ngay, không bị cộng lại vài giây
  }
  async function init() {
    try { CFG = await fetch(`config/access.json?t=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)); } catch (e) { CFG = null; }
    if (!CFG || !CFG.on) return; // chưa bật cổng (hoặc không tải được cấu hình) -> mở web bình thường
    const saved = ls.get(K_CODE);
    if (saved) { const r = await check(CFG, saved); if (r.ok) return; ls.del(K_CODE); } // mã bị khoá / hết hạn / bị xoá -> phải nhập lại
    startTrial();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
