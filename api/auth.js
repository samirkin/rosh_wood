// Крок 1 входу в адмінку: перенаправляє на GitHub.
// Потрібні змінні середовища Vercel: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET.
'use strict';
const crypto = require('crypto');

module.exports = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Не задано GITHUB_CLIENT_ID у налаштуваннях Vercel.');
  }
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
};
