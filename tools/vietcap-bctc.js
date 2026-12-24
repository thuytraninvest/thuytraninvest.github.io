/* Thủy Trần Invest — nút tải BCTC hàng loạt từ Vietcap IQ.
   Chạy trên trang trading.vietcap.com.vn (đã đăng nhập). Dùng phiên đăng nhập sẵn có của bạn trên trang này,
   gọi đúng nút "Tải xuống" của Vietcap cho từng mã, gom lại thành 1 file .zip để thả vào Admin › Cập nhật BCTC.
   Không gửi gì đi đâu khác ngoài Vietcap. */
(function (run) {
  var s = document.createElement('script'); s.src = 'https://thuytraninvest.github.io/tools/vietcap-codes.js?t=' + Date.now();
  var done = false, go = function () { if (!done) { done = true; run(); } }; s.onload = go; s.onerror = go; setTimeout(go, 4000); document.body.appendChild(s);
})(function () {
  if (window.__tfinVC) { window.__tfinVC.style.display = 'block'; return; }
  var CODES = window.__TTI_CODES || ["VCB", "BID", "CTG", "TCB", "VPB", "MBB", "ACB", "HDB", "STB", "SHB", "LPB", "VIB", "TPB", "EIB", "MSB", "OCB", "ABB", "BAB", "BVB", "KLB", "NAB", "NVB", "PCB", "PGB", "SGB", "SSB", "VAB", "VBB", "SSI", "VND", "HCM", "VCI", "VIX", "MBS", "FTS", "SHS", "BSI", "DSE", "CTS", "VDS", "ORS", "VCK", "VPX", "TCX", "LPS", "KAI", "BCM", "CEO", "DIG", "DXG", "HDC", "HDG", "IDC", "KBC", "KDH", "NLG", "NTL", "NVL", "PDR", "SIP", "SZC", "TCH", "VGC", "VHM", "ACV", "ANV", "BAF", "BFC", "BMP", "BSR", "CII", "CMG", "CSV", "CTD", "CTR", "DBC", "DCM", "DDV", "DGC", "DGW", "DHC", "DMX", "DPG", "DPM", "DPR", "DRI", "ELC", "FOX", "FPT", "FRT", "GAS", "GDA", "GEE", "GEX", "GMD", "GVR", "HAG", "HAH", "HHV", "HPG", "HSG", "HVN", "KSB", "LAS", "MSN", "MSR", "MWG", "NKG", "NT2", "NTP", "OIL", "PAN", "PC1", "PET", "PHR", "PLX", "PNJ", "POW", "PTB", "PVD", "PVP", "PVS", "PVT", "QNS", "REE", "SAB", "SBT", "SCS", "SLS", "VCG", "VGI", "VGS", "VHC", "VIC", "VJC", "VLB", "VNM", "VOS", "VPL", "VSC", "VTP"]; // danh sách mới nhất nạp từ tools/vietcap-codes.js (B76), dự phòng danh sách gắn sẵn
  var API = 'https://iq.vietcap.com.vn/api/iq-insight-service/v1/company/';
  var d = new Date(), stamp = d.getDate() + '_' + (d.getMonth() + 1) + '_' + d.getFullYear();
  var G = '#227C45';
  var box = document.createElement('div'); window.__tfinVC = box;
  box.style.cssText = 'position:fixed;top:70px;right:20px;z-index:2147483647;width:380px;background:#fff;color:#1a1a1a;border:2px solid ' + G + ';border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.25);font:14px/1.45 Arial,sans-serif;padding:14px';
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="color:' + G + ';font-size:15px">Tải BCTC Vietcap → Thủy Trần Invest</b><span id="tv-x" style="cursor:pointer;font-size:18px;color:#888">×</span></div>' +
    '<div style="font-size:12px;color:#555;margin-bottom:4px">Danh sách mã (sửa / thêm được, cách nhau bằng dấu phẩy hoặc xuống dòng):</div>' +
    '<textarea id="tv-codes" style="width:100%;height:90px;box-sizing:border-box;font:12px monospace;border:1px solid #ccc;border-radius:6px;padding:6px"></textarea>' +
    '<div style="display:flex;gap:8px;margin:10px 0"><button id="tv-go" style="flex:1;background:' + G + ';color:#fff;border:0;border-radius:8px;padding:9px;font-weight:700;cursor:pointer">Bắt đầu tải</button><button id="tv-stop" style="background:#eee;border:0;border-radius:8px;padding:9px 12px;cursor:pointer" disabled>Dừng</button></div>' +
    '<div style="height:8px;background:#e8efe9;border-radius:4px;overflow:hidden"><div id="tv-bar" style="height:100%;width:0;background:' + G + ';transition:width .2s"></div></div>' +
    '<div id="tv-st" style="margin-top:8px;font-size:13px"></div><div id="tv-err" style="margin-top:6px;font-size:12px;color:#B42318;max-height:90px;overflow:auto"></div>';
  document.body.appendChild(box);
  var $ = function (id) { return box.querySelector('#' + id); };
  $('tv-codes').value = CODES.join(', ');
  $('tv-x').onclick = function () { box.style.display = 'none'; };
  var stop = false; $('tv-stop').onclick = function () { stop = true; };

  function token() { var m = document.cookie.match(/(?:^|; )access_token=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; }
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) { // [{name, data:Uint8Array}] — kiểu "store" (không nén), đủ cho Admin đọc
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, f.data);
      var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + sz;
    });
    var cs = central.reduce(function (s, x) { return s + x.length; }, 0);
    var e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }
  function one(code, tries) {
    return fetch(API + code + '/financial-statement/export?language=1', { headers: { Authorization: 'Bearer ' + token(), Accept: 'application/json' } })
      .then(function (r) { if (r.status === 401 || r.status === 403) throw new Error('AUTH'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (b) { var u = new Uint8Array(b); if (u.length < 2000 || u[0] !== 0x50 || u[1] !== 0x4B) throw new Error(u.length < 2000 ? 'không có trên Vietcap' : 'file lạ'); return u; })
      .catch(function (e) { if (e.message === 'AUTH' || tries <= 0) throw e; return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return one(code, tries - 1); }); });
  }
  $('tv-go').onclick = function () {
    if (!token()) { $('tv-st').innerHTML = '<b style="color:#B42318">Chưa đăng nhập Vietcap.</b> Đăng nhập rồi bấm lại.'; return; }
    var list = $('tv-codes').value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).filter(function (c, i, a) { return a.indexOf(c) === i; });
    if (!list.length) return;
    stop = false; $('tv-go').disabled = true; $('tv-stop').disabled = false; $('tv-err').innerHTML = '';
    var got = [], bad = [], i = 0, done = 0, N = list.length, authFail = false;
    function step() {
      $('tv-bar').style.width = (100 * done / N) + '%';
      $('tv-st').textContent = 'Đã tải ' + got.length + '/' + N + ' mã' + (bad.length ? ' · lỗi ' + bad.length : '') + '…';
    }
    function worker() {
      if (stop || authFail || i >= N) return Promise.resolve();
      var code = list[i++];
      return one(code, 2).then(function (u) { got.push({ name: code + '_BCTC_' + stamp + '.xlsx', data: u }); }, function (e) {
        if (e.message === 'AUTH') authFail = true; bad.push(code + ': ' + (e.message === 'AUTH' ? 'phiên đăng nhập hết hạn' : e.message));
      }).then(function () { done++; step(); return new Promise(function (ok) { setTimeout(ok, 250); }); }).then(worker);
    }
    step();
    Promise.all([worker(), worker(), worker()]).then(function () {
      $('tv-go').disabled = false; $('tv-stop').disabled = true; $('tv-bar').style.width = '100%';
      if (bad.length) $('tv-err').innerHTML = 'Không tải được: ' + bad.join(' · ');
      if (authFail) { $('tv-st').innerHTML = '<b style="color:#B42318">Phiên Vietcap hết hạn.</b> Tải lại trang (F5), đăng nhập rồi bấm lại.'; }
      if (!got.length) { if (!authFail) $('tv-st').textContent = 'Không tải được mã nào.'; return; }
      var z = zip(got), name = 'BCTC_Vietcap_' + got.length + 'ma_' + stamp + '.zip';
      window.__tfinVCzip = z;
      if (!window.__TFIN_NODL) { var a = document.createElement('a'); a.href = URL.createObjectURL(z); a.download = name; document.body.appendChild(a); HTMLAnchorElement.prototype.click.call(a); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 5000); }
      $('tv-st').innerHTML = (authFail ? '' : '<b style="color:' + G + '">Xong!</b> ') + 'Đã lưu <b>' + name + '</b> (' + got.length + '/' + N + ' mã, ' + (z.size / 1048576).toFixed(1) + ' MB). Thả file này vào Admin › Cập nhật BCTC.' + (stop ? ' (đã dừng giữa chừng)' : '');
    });
  };
});
