(function () {
  // If already logged in, skip to menu
  if (Store.get('gitm_user')) {
    window.location.href = 'menu.html';
    return;
  }

  const form = document.getElementById('loginForm');
  const err = document.getElementById('errorMsg');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('username').value.trim();
    const pass = document.getElementById('password').value;

    if (user.length < 2) { err.textContent = '⚠ Operator ID too short'; return; }
    if (pass !== 'ghost') { err.textContent = '⚠ Invalid access code (hint: ghost)'; return; }

    err.textContent = '';
    Store.set('gitm_user', user);
    Store.set('gitm_login_ts', Date.now());

    // Init stats if missing
    if (!Store.get('gitm_stats')) {
      Store.set('gitm_stats', { runs: 0, escapes: 0, bestChaos: 0 });
    }

    window.location.href = 'menu.html';
  });
})();