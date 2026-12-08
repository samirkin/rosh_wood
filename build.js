// Збирає сайт у dist/: шаблон src/index.template.html + вміст content/*.json.
// Запуск: node build.js. Залежностей немає.
// Якщо у вмісті помилка, збірка зупиняється з поясненням, а на Vercel лишається попередня версія сайту.
'use strict';
const fs = require('fs');
const path = require('path');
const adminConfig = require('./admin/config.js');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const LANGS = ['az', 'en', 'ua', 'ru'];
const STATIC = ['img', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'site.webmanifest', 'robots.txt', 'sitemap.xml'];

const fail = (msg) => { throw new Error(msg); };
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', name), 'utf8'));
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const clean = (s) => String(s == null ? '' : s).trim();

// Порожній переклад замінюється азербайджанським.
function tr(value, where, required = true) {
  const az = clean(value && value.az);
  if (!az && required) fail(`${where}: не заповнено азербайджанський текст (AZ)`);
  const out = {};
  for (const l of LANGS) out[l] = clean(value && value[l]) || az;
  return out;
}
// Атрибути data-az…data-ru плюс видимий азербайджанський текст. Перемикач мов вставляє значення як HTML,
// тому введене в адмінці екранується двічі: як HTML і як атрибут.
const i18n = (map) => LANGS.map((l) => `data-${l}="${escAttr(escHtml(map[l]))}"`).join(' ') + '>' + escHtml(map.az);
// Тексти секцій (content/texts.json) містять розмітку (<br>, <strong>), їх вставляємо як HTML.
const i18nHtml = (map) => LANGS.map((l) => `data-${l}="${escAttr(map[l] || map.az)}"`).join(' ') + '>' + map.az;

// Ширина й висота з заголовка файлу, щоб сторінка не стрибала під час завантаження фото.
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const type = b.toString('ascii', 12, 16);
    if (type === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (type === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (type === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; }
  }
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

// Значення з адмінки "/img/…" → атрибути src, width, height.
function image(value, where) {
  const rel = clean(value).replace(/^\//, '');
  if (!rel.startsWith('img/') || rel.split('/').includes('..')) fail(`${where}: фото має бути в папці img/ (отримано "${value}")`);
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) fail(`${where}: файл фото не знайдено: ${rel}`);
  const size = imageSize(file);
  const dims = size ? ` width="${size[0]}" height="${size[1]}"` : '';
  return `src="${escAttr(encodeURI(rel))}"${dims}`;
}
const position = (p) => {
  const v = clean(p) || '50% 50%';
  if (!/^\d{1,3}% \d{1,3}%$/.test(v)) fail(`Неправильне положення фото: "${v}"`);
  return v === '50% 50%' ? '' : ` style="object-position:${v}"`;
};
const altAttrs = (map) => `alt="${escAttr(map.az)}" data-alt-en="${escAttr(map.en)}" data-alt-ua="${escAttr(map.ua)}" data-alt-ru="${escAttr(map.ru)}"`;

function renderNumbers() {
  return read('numbers.json').items.map((n, i) => {
    if (!Number.isInteger(n.value) || n.value < 0) fail(`Цифри, блок ${i + 1}: потрібне ціле число`);
    const suffix = clean(n.suffix) ? `<i>${escHtml(clean(n.suffix))}</i>` : '';
    return `<div class="num"><b><em data-count="${n.value}">${n.value}</em>${suffix}</b><span ${i18n(tr(n.label, `Цифри, блок ${i + 1}`))}</span></div>`;
  }).join('\n      ');
}

function visibleWorks(categories) {
  const known = new Set(categories.map((c) => c.id));
  return (read('gallery.json').items || []).filter((w) => !w.hidden).map((w, i) => {
    const where = `Галерея, робота ${i + 1} (${clean(w.title && w.title.az) || 'без назви'})`;
    if (!known.has(w.category)) fail(`${where}: невідома категорія "${w.category}"`);
    if (!w.photos || !w.photos.length) fail(`${where}: додайте хоча б одне фото`);
    return { ...w, where, title: tr(w.title, where), description: tr(w.description, where, false) };
  });
}

function renderCategories(categories, works) {
  return categories.filter((c) => works.some((w) => w.category === c.id)).map((c) =>
    `        <li><button type="button" class="wf" data-f="${escAttr(c.id)}" aria-pressed="false"><span ${i18n(tr(c.name, `Категорія ${c.id}`))}</span><sup aria-hidden="true"></sup></button></li>`
  ).join('\n');
}

function renderGallery(works) {
  return works.map((w) => {
    const multi = w.photos.length > 1;
    const imgs = w.photos.map((p, i) =>
      `<img${i === 0 ? ' class="on"' : ''} ${image(p.image, w.where)} loading="lazy" ${altAttrs(w.title)}${position(p.position)}>`).join('');
    const dots = multi ? `<span class="dots" aria-hidden="true">${w.photos.map((p, i) => (i ? '<i></i>' : '<i class="on"></i>')).join('')}</span>` : '';
    const desc = w.description.az ? `<span ${i18n(w.description)}</span>` : '';
    return `<figure class="work" data-cat="${escAttr(w.category)}"><button type="button" class="work-ph${multi ? ' multi' : ''}" aria-label="${escAttr(w.title.az)}">${imgs}${dots}</button><figcaption><b ${i18n(w.title)}</b>${desc}</figcaption></figure>`;
  }).join('\n      ');
}

const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"${on ? '' : ' style="opacity:.25"'}><use href="#rv-star"/></svg>`;

function visibleReviews() {
  return (read('reviews.json').items || []).filter((r) => !r.hidden);
}

function renderReviews(reviews) {
  return reviews.map((r, i) => {
    const where = `Відгук ${i + 1}`;
    const name = tr(r.name, `${where}, ім'я`);
    const product = tr(r.product, `${where}, що замовляли`);
    const text = tr(r.text, `${where}, текст`);
    const stars = r.stars == null ? 5 : Number(r.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail(`${where}: оцінка має бути від 1 до 5`);
    const initials = name.az.split(/\s+/).slice(0, 2).map((s) => s.charAt(0)).join('').toLocaleUpperCase('az');
    return `<article class="rv-card${i === 0 ? ' is-open' : ''}" tabindex="0" role="button" aria-expanded="${i === 0}">
      <div class="rv-ph"><img ${image(r.photo, where)} loading="lazy" ${altAttrs(product)}${position(r.position)}></div>
      <div class="rv-body">
      <div class="rv-top">
        <div class="rv-stars" role="img" aria-label="${stars} / 5">${[1, 2, 3, 4, 5].map((n) => STAR(n <= stars)).join('')}</div>
        <div class="rv-ini" aria-hidden="true">${escHtml(initials)}</div>
      </div>
      <blockquote ${i18n(text)}</blockquote>
      <cite><b class="rv-who" ${i18n(name)}</b><span ${i18n(product)}</span></cite>
      </div>
    </article>`;
  }).join('\n    ');
}

function contacts() {
  const c = read('contacts.json');
  const digits = (v, where) => {
    const d = clean(v).replace(/\D/g, '');
    if (d.length < 7 || d.length > 15) fail(`${where}: перевірте номер "${v}"`);
    return d;
  };
  const ig = clean(c.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').replace(/\/.*$/, '');
  if (!/^[A-Za-z0-9._]+$/.test(ig)) fail(`Instagram: перевірте назву акаунта "${c.instagram}"`);
  return {
    phone: escHtml(clean(c.phone)).replace(/"/g, '&quot;'),
    tel: '+' + digits(c.phone, 'Телефон'),
    wa: digits(c.whatsapp || c.phone, 'WhatsApp'),
    ig,
  };
}

function renderPage() {
  const categories = read('categories.json').items;
  const works = visibleWorks(categories);
  const reviews = visibleReviews();
  const texts = read('texts.json');
  const values = {
    numbers: renderNumbers(),
    categories: renderCategories(categories, works),
    gallery: renderGallery(works),
    reviews: renderReviews(reviews),
    reviews_total: String(reviews.length),
    ...contacts(),
  };
  let page = fs.readFileSync(path.join(ROOT, 'src', 'index.template.html'), 'utf8').replace(/\r\n/g, '\n');
  page = page.replace(/%%if_reviews%%([\s\S]*?)%%end_if%%/g, (m, inner) => (reviews.length ? inner : ''));
  page = page.replace(/%%t:([\w]+)%%/g, (m, key) => (texts[key] ? i18nHtml(texts[key]) : fail(`texts.json: немає тексту "${key}"`)));
  return page.replace(/%%([a-z_]+)%%/g, (m, key) => (key in values ? values[key] : fail(`Шаблон: невідома мітка ${m}`)));
}

// Гілка й адреса для входу в адмінку підставляються самі: на Vercel із його змінних, локально з .git.
function adminSettings() {
  const env = process.env;
  let branch = env.VERCEL_GIT_COMMIT_REF;
  if (!branch) {
    try { branch = fs.readFileSync(path.join(ROOT, '.git', 'HEAD'), 'utf8').match(/refs\/heads\/(.+)/)[1].trim(); }
    catch (e) { branch = 'main'; }
  }
  const host = env.VERCEL_ENV === 'production' ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_BRANCH_URL;
  return { branch, baseUrl: `https://${host || 'roshwood.vercel.app'}` };
}

function build() {
  const page = renderPage(); // спершу все перевіряємо, лише потім пишемо
  const config = adminConfig({ ...adminSettings(), categories: read('categories.json').items });
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'admin'), { recursive: true });
  for (const item of STATIC) {
    const from = path.join(ROOT, item);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(DIST, item), { recursive: true });
  }
  fs.writeFileSync(path.join(DIST, 'index.html'), page);
  fs.copyFileSync(path.join(ROOT, 'admin', 'index.html'), path.join(DIST, 'admin', 'index.html'));
  fs.writeFileSync(path.join(DIST, 'admin', 'config.yml'), JSON.stringify(config, null, 2) + '\n'); // JSON є коректним YAML
  console.log(`Готово: dist/ (адмінка: гілка ${config.backend.branch}, вхід ${config.backend.base_url})`);
}

try { build(); } catch (e) { console.error('ПОМИЛКА ЗБІРКИ: ' + e.message); process.exit(1); }
