// Вхід в адмінку. Два способи:
//  1) пароль редактора (без акаунта GitHub): змінні ADMIN_PASSWORD і EDITOR_TOKEN;
//  2) власний акаунт GitHub: змінні GITHUB_CLIENT_ID і GITHUB_CLIENT_SECRET.
// EDITOR_TOKEN — fine-grained ключ GitHub тільки для репозиторію сайту (Contents: read and write).
'use strict';
const crypto = require('crypto');
const { html, finish } = require('./_page.js');

const MIN_PASSWORD = 12;
const DELAY_MS = 2000; // пауза після невдалої спроби

const same = (a, b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(),
  crypto.createHash('sha256').update(b).digest()
);

function form(res, status, error, withGithub) {
  html(res, status, `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Rosh Wood — вход</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#141210;color:#E6E1D8;font:16px system-ui,sans-serif}
main{width:min(320px,calc(100vw - 40px))}
h1{font-size:20px;font-weight:500;margin:0 0 20px}
label{display:block;margin-bottom:8px}
input,button{box-sizing:border-box;width:100%;font:inherit;padding:12px;border-radius:4px}
input{border:1px solid #868078;background:#1B1713;color:inherit}
button{margin-top:14px;border:0;background:#A8906B;color:#17130E;font-weight:600;cursor:pointer}
p{color:#f0a58f;margin:14px 0 0}
a{display:block;margin-top:28px;color:#9A9287;font-size:14px;text-align:center}
</style></head><body><main>
<h1>Rosh Wood — управление сайтом</h1>
<form method="post" action="/api/auth">
<label for="p">Пароль</label>
<input id="p" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Войти</button>
${error ? `<p role="alert">${error}</p>` : ''}
</form>
${withGithub ? '<a href="/api/auth?github=1">Войти через свой аккаунт GitHub</a>' : ''}
</main></body></html>`);
}

function toGithub(res, clientId) {
  const state = crypto.randomBytes(16).toString('hex');
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', clientId);
  // Репозиторій публічний, тому доступу до приватних не просимо
  url.searchParams.set('scope', 'public_repo,read:user,user:email');
  url.searchParams.set('state', state);
  res.statusCode = 302;
  res.setHeader('Set-Cookie', `oauth_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Location', url.toString());
  res.end();
}

// Vercel зазвичай уже розбирає тіло форми в req.body; інакше читаємо самі.
async function readPassword(req) {
  let body = req.body;
  if (body === undefined) {
    body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 4096) return '';
    }
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') return new URLSearchParams(body).get('password') || '';
  return typeof body.password === 'string' ? body.password : '';
}

module.exports = async (req, res) => {
  const origin = `https://${req.headers.host}`;
  const query = new URL(req.url, origin).searchParams;
  const { GITHUB_CLIENT_ID: clientId, ADMIN_PASSWORD: password, EDITOR_TOKEN: token } = process.env;
  const byPassword = Boolean(password && token);

  if (!byPassword || query.get('github') === '1') {
    if (clientId) return toGithub(res, clientId);
    return html(res, 500, '<meta charset="utf-8">Вхід не налаштований: у Vercel не задані ADMIN_PASSWORD і EDITOR_TOKEN або GITHUB_CLIENT_ID.');
  }
  if (password.length < MIN_PASSWORD) {
    return html(res, 500, `<meta charset="utf-8">ADMIN_PASSWORD закороткий: потрібно щонайменше ${MIN_PASSWORD} символів.`);
  }
  if (req.method !== 'POST') return form(res, 200, '', Boolean(clientId));

  if (!same(await readPassword(req), password)) {
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    return form(res, 401, 'Неверный пароль', Boolean(clientId));
  }
  return finish(res, origin, 'success', { provider: 'github', token });
};
