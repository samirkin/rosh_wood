// Крок 2 входу: GitHub повертає код, міняємо його на токен і передаємо вікну адмінки.
// Токен віддається лише вікну з тієї самої адреси, на якій працює ця функція.
'use strict';
const { finish } = require('./_page.js');

module.exports = async (req, res) => {
  const origin = `https://${req.headers.host}`;
  res.setHeader('Set-Cookie', 'oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  const query = new URL(req.url, origin).searchParams;
  const cookie = (req.headers.cookie || '').match(/(?:^|;\s*)oauth_state=([a-f0-9]+)/);
  const code = query.get('code');
  if (!code || !cookie || cookie[1] !== query.get('state')) {
    return finish(res, origin, 'error', { provider: 'github', error: 'Вход прерван. Попробуйте ещё раз.' });
  }
  try {
    const reply = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const data = await reply.json();
    if (!data.access_token) throw new Error(data.error_description || data.error || 'нет токена');
    return finish(res, origin, 'success', { provider: 'github', token: data.access_token });
  } catch (e) {
    return finish(res, origin, 'error', { provider: 'github', error: 'GitHub не выдал доступ: ' + e.message });
  }
};
