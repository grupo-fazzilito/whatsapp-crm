// Web chat demo page (public/webchat-demo.html). An external file, not an
// inline script: the page's CSP only runs same-origin scripts.
(function () {
  var params = new URLSearchParams(location.search);
  var key = params.get('key');
  var status = document.getElementById('status');
  document.getElementById('k').value = key || '';
  document.getElementById('reset').onclick = function () {
    if (key) localStorage.removeItem('cnxwc:' + key);
    location.reload();
  };
  if (!key) {
    status.className = 'warn';
    status.textContent = 'No key: add ?key=pk_… to the URL.';
    return;
  }
  var s = document.createElement('script');
  s.src = '/widget.js';
  s.async = true;
  s.setAttribute('data-key', key);
  if (params.get('lang')) s.setAttribute('data-lang', params.get('lang'));
  if (params.get('open') === '1') s.setAttribute('data-open', 'true');
  document.body.appendChild(s);
  status.textContent = 'Widget loaded from ' + location.origin + ' with key ' + key;
})();
