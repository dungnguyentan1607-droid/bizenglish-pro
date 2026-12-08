/* Đăng nhập qua Google Sheet (Apps Script) → giải mã enc/data.js → chạy app. Phiên lưu trên máy đến khi đăng xuất. */
(function () {
  const SKEY = 'bizpro.session', esc = U.esc, gate = document.getElementById('gate');
  let ses = null;
  try { ses = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { }
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unlock(k) {
    if (!window.crypto || !crypto.subtle) throw new Error('nosubtle');
    const key = await crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ENC.iv) }, key, b64(ENC.ct));
    Object.assign(window.DATA, JSON.parse(new TextDecoder().decode(pt)));
  }
  async function api(body) {
    if (!window.API_URL) throw new Error('Web chưa được nối với máy chủ đăng nhập.');
    const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify(body) });
    return r.json();
  }
  const errMsg = e => e.message === 'nosubtle' ? 'Trình duyệt này không mở được nội dung. Hãy dùng link chính thức (https) trên Chrome, Edge hoặc Safari bản mới.'
    : e.name === 'OperationError' ? 'Web vừa được cập nhật. Hãy tải lại trang (Ctrl+F5) rồi đăng nhập lại.'
    : e instanceof TypeError ? 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.' : e.message;
  const pw = (id, ac, extra) => `<div class="pw"><input class="field" type="password" id="${id}" autocomplete="${ac}" required ${extra || ''}><button type="button" data-eye title="Hiện/ẩn mật khẩu">👁</button></div>`;
  const eyes = el => el.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; });

  function start() {
    Store.use(ses.user);
    const ab = document.getElementById('acctBtn');
    ab.innerHTML = '👤 <span class="lbl">' + esc(ses.name) + '</span>'; ab.title = 'Tài khoản: ' + ses.user; ab.onclick = account; ab.classList.remove('hidden');
    gate.classList.add('hidden'); gate.innerHTML = '';
    startApp();
  }

  function login(msg) {
    gate.classList.remove('hidden');
    gate.innerHTML = `<form class="gate-box" id="lf">
      <div class="brand-main">biz<b>.</b></div><div class="brand-sub">ENGLISH HUB</div>
      <h2>Đăng nhập</h2><p class="muted">Dùng tài khoản bạn được cấp khi mua khóa học.</p>
      <label for="lu">Tên đăng nhập</label><input class="field" id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      <label for="lp">Mật khẩu</label>${pw('lp', 'current-password')}
      <button class="btn primary" type="submit">Đăng nhập</button>
      <div class="gate-msg">${esc(msg || '')}</div>
      <p class="muted" style="font-size:14px;margin-top:10px">Quên mật khẩu? Nhắn cho người đã cấp tài khoản để được đặt lại.</p></form>`;
    eyes(gate);
    const f = gate.querySelector('#lf'), m = f.querySelector('.gate-msg'), b = f.querySelector('[type=submit]');
    f.querySelector('#lu').focus();
    f.onsubmit = async e => {
      e.preventDefault(); m.className = 'gate-msg ok'; m.textContent = 'Đang kiểm tra…'; b.disabled = true;
      try {
        const r = await api({ action: 'login', user: f.querySelector('#lu').value, pass: f.querySelector('#lp').value });
        if (!r.ok) throw new Error(r.msg || 'Đăng nhập không thành công.');
        await unlock(r.key);
        ses = { user: r.user, name: r.name, key: r.key };
        try { localStorage.setItem(SKEY, JSON.stringify(ses)); } catch (e2) { }
        start();
      } catch (err) { m.className = 'gate-msg'; m.textContent = errMsg(err); b.disabled = false; }
    };
  }

  function account() {
    const d = document.createElement('div'); d.className = 'gate ov';
    d.innerHTML = `<form class="gate-box"><button type="button" class="gate-x" data-x title="Đóng">✕</button>
      <div class="kicker">Tài khoản</div><h2>${esc(ses.name)}</h2><p class="muted">Tên đăng nhập: <b>${esc(ses.user)}</b></p>
      <h3 style="margin-top:24px;font-size:22px">Đổi mật khẩu</h3>
      <label>Mật khẩu hiện tại</label>${pw('o', 'current-password')}
      <label>Mật khẩu mới (4–50 ký tự)</label>${pw('n1', 'new-password', 'minlength="4" maxlength="50"')}
      <label>Nhập lại mật khẩu mới</label>${pw('n2', 'new-password', 'minlength="4" maxlength="50"')}
      <button class="btn primary" type="submit">Đổi mật khẩu</button><div class="gate-msg"></div>
      <button type="button" class="btn" data-out style="margin-top:4px">Đăng xuất</button></form>`;
    document.body.appendChild(d); eyes(d);
    const f = d.querySelector('form'), m = d.querySelector('.gate-msg'), b = f.querySelector('[type=submit]'), v = id => f.querySelector('#' + id).value;
    const close = () => d.remove();
    d.querySelector('[data-x]').onclick = close;
    d.onclick = e => { if (e.target === d) close(); };
    d.querySelector('[data-out]').onclick = () => { try { localStorage.removeItem(SKEY); } catch (e) { } location.hash = ''; location.reload(); };
    f.onsubmit = async e => {
      e.preventDefault(); m.className = 'gate-msg';
      if (v('n1') !== v('n2')) { m.textContent = 'Hai lần nhập mật khẩu mới không khớp.'; return; }
      if (v('n1') === v('o')) { m.textContent = 'Mật khẩu mới phải khác mật khẩu hiện tại.'; return; }
      m.className = 'gate-msg ok'; m.textContent = 'Đang lưu…'; b.disabled = true;
      try {
        const r = await api({ action: 'change', user: ses.user, pass: v('o'), newPass: v('n1') });
        if (!r.ok) throw new Error(r.msg || 'Không đổi được mật khẩu.');
        f.reset(); m.className = 'gate-msg ok'; m.textContent = 'Đã đổi mật khẩu. Lần sau hãy đăng nhập bằng mật khẩu mới.';
      } catch (err) { m.className = 'gate-msg'; m.textContent = errMsg(err); }
      b.disabled = false;
    };
  }

  if (!window.ENC) { gate.innerHTML = '<div class="gate-box"><h2>Thiếu dữ liệu</h2><p class="muted">Không tải được nội dung bài học. Hãy tải lại trang.</p></div>'; return; }
  if (ses && ses.key) unlock(ses.key).then(start, () => { ses = null; try { localStorage.removeItem(SKEY); } catch (e) { } login('Hãy đăng nhập lại.'); });
  else login();
})();
