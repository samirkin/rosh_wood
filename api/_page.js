// Спільна частина входу (файли з "_" Vercel не публікує як окремі адреси).
'use strict';

const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

function html(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(body);
}

// Передає результат входу вікну адмінки. Отримати його може лише вікно з тієї самої адреси.
function finish(res, origin, status, payload) {
  const message = js(`authorization:github:${status}:${JSON.stringify(payload)}`);
  html(res, 200, `<!doctype html><meta charset="utf-8"><title>Вход</title><p>Вход… Это окно закроется само.</p><script>
(function () {
  var origin = ${js(origin)};
  if (!window.opener) return;
  window.addEventListener('message', function (e) {
    if (e.origin === origin) window.opener.postMessage(${message}, origin);
  });
  window.opener.postMessage('authorizing:github', origin);
})();
</script>`);
}

module.exports = { html, finish };
