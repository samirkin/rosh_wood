// Налаштування адмінки (Sveltia CMS). Під час збірки перетворюється на admin/config.yml.
// Назви полів і підказки російською: так просили редактори.
'use strict';

const text = (name, label, widget = 'string', required = true, hint) => ({
  name,
  label,
  widget: 'object',
  collapsed: false,
  ...(hint ? { hint } : {}),
  fields: [
    { name: 'az', label: 'AZ (азербайджанский, основной)', widget, required },
    { name: 'en', label: 'EN (английский)', widget, required: false },
    { name: 'ua', label: 'UA (украинский)', widget, required: false },
    { name: 'ru', label: 'RU (русский)', widget, required: false },
  ],
});

const POSITION = {
  name: 'position',
  label: 'Положение фото в кадре',
  widget: 'select',
  default: '50% 50%',
  hint: 'Какую часть фото показывать, если оно обрезается по краям',
  options: [
    { label: 'По центру', value: '50% 50%' },
    { label: 'Самый верх', value: '50% 0%' },
    { label: 'Ближе к верху', value: '50% 25%' },
    { label: 'Чуть ниже центра', value: '50% 62%' },
    { label: 'Ближе к низу', value: '50% 78%' },
    { label: 'Самый низ', value: '50% 100%' },
    { label: 'Левый край', value: '0% 50%' },
    { label: 'Правый край', value: '100% 50%' },
  ],
};

const HIDDEN = { name: 'hidden', label: 'Скрыть на сайте', widget: 'boolean', default: false, required: false };

module.exports = ({ branch, baseUrl, categories }) => ({
  backend: {
    name: 'github',
    repo: 'samirkin/rosh_wood',
    branch,
    base_url: baseUrl,
    auth_endpoint: 'api/auth',
    auth_methods: ['oauth'],
  },
  media_folder: 'img',
  public_folder: '/img',
  media_libraries: {
    all: { transformations: { raster_image: { format: 'webp', quality: 85, width: 1600, height: 1600 } } },
  },
  collections: [
    {
      name: 'site',
      label: 'Содержимое сайта',
      files: [
        {
          name: 'gallery',
          label: 'Галерея («Наши работы»)',
          file: 'content/gallery.json',
          format: 'json',
          fields: [
            {
              name: 'items',
              label: 'Работы',
              label_singular: 'работу',
              widget: 'list',
              collapsed: true,
              add_to_top: true,
              summary: '{{title.az}}',
              hint: 'Порядок здесь = порядок на сайте. Первые 9 видны сразу.',
              fields: [
                text('title', 'Название'),
                {
                  name: 'category',
                  label: 'Категория',
                  widget: 'select',
                  options: categories.map((c) => ({ label: c.name.ru || c.name.az, value: c.id })),
                },
                {
                  name: 'photos',
                  label: 'Фотографии',
                  label_singular: 'фото',
                  widget: 'list',
                  min: 1,
                  hint: 'Первое фото — обложка карточки',
                  fields: [{ name: 'image', label: 'Фото', widget: 'image' }, POSITION],
                },
                text('description', 'Описание (материал, цвет)', 'string', false),
                HIDDEN,
              ],
            },
          ],
        },
        {
          name: 'reviews',
          label: 'Отзывы',
          file: 'content/reviews.json',
          format: 'json',
          fields: [
            {
              name: 'items',
              label: 'Отзывы',
              label_singular: 'отзыв',
              widget: 'list',
              collapsed: true,
              summary: '{{name.az}}',
              fields: [
                text('name', 'Имя клиента'),
                text('product', 'Что заказывали'),
                text('text', 'Текст отзыва', 'text'),
                { name: 'stars', label: 'Оценка (звёзды)', widget: 'number', value_type: 'int', min: 1, max: 5, default: 5 },
                { name: 'photo', label: 'Фото', widget: 'image' },
                POSITION,
                HIDDEN,
              ],
            },
          ],
        },
        {
          name: 'contacts',
          label: 'Контакты',
          file: 'content/contacts.json',
          format: 'json',
          fields: [
            { name: 'phone', label: 'Телефон', widget: 'string', hint: 'Как показывать на сайте, например +994 50 000 00 00' },
            { name: 'whatsapp', label: 'Номер WhatsApp', widget: 'string' },
            { name: 'instagram', label: 'Instagram (имя аккаунта без @)', widget: 'string', pattern: ['^[A-Za-z0-9._]+$', 'Только латинские буквы, цифры, точка и _'] },
          ],
        },
        {
          name: 'numbers',
          label: 'Цифры («Rosh Wood в цифрах»)',
          file: 'content/numbers.json',
          format: 'json',
          fields: [
            {
              name: 'items',
              label: 'Блоки',
              widget: 'list',
              min: 4,
              max: 4,
              allow_add: false,
              allow_remove: false,
              summary: '{{value}}{{suffix}} {{label.az}}',
              fields: [
                { name: 'value', label: 'Число', widget: 'number', value_type: 'int', min: 0 },
                { name: 'suffix', label: 'Знак после числа (+, % или пусто)', widget: 'string', required: false },
                text('label', 'Подпись'),
              ],
            },
          ],
        },
      ],
    },
  ],
});
