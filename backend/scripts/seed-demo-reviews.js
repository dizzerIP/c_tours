import { randomUUID } from 'node:crypto';

import db from '../db.js';

const TARGETS = [
  { type: 'hotel', table: 'hotels', idColumn: 'hotel_id' },
  { type: 'carrier', table: 'carriers', idColumn: 'carrier_id' },
  { type: 'event', table: 'events', idColumn: 'event_id' },
  { type: 'package', table: 'packages', idColumn: 'package_id' }
];

const AUTHORS = [
  'Анна', 'Дмитрий', 'Мария', 'Сергей', 'Елена', 'Игорь',
  'Ольга', 'Павел', 'Наталья', 'Андрей', 'Ксения', 'Алексей'
];

const TEMPLATES = {
  hotel: [
    [5, 'Очень понравилось расположение и чистота в номере. Завтраки разнообразные, персонал вежливый.'],
    [5, 'Отличный отель для отдыха: тихо, удобная кровать, быстро заселили.'],
    [4, 'Хороший вариант за свои деньги. Номер светлый, до центра легко добраться.'],
    [4, 'Всё соответствует описанию. Хотелось бы побольше выбора на ужин.'],
    [3, 'В целом нормально, но в сезон многолюдно.']
  ],
  carrier: [
    [5, 'Рейс прошёл без задержек, вежливый экипаж, багаж выдали быстро.'],
    [5, 'Комфортный перелёт, удобные кресла, регистрация онлайн заняла пару минут.'],
    [4, 'Хорошее соотношение цены и качества. Питание на борту простое, но достаточное.'],
    [4, 'Всё чётко по расписанию. Багаж пришёл вовремя, к сервису претензий нет.'],
    [3, 'Нормально за свою цену, но места для ног немного.']
  ],
  event: [
    [5, 'Незабываемое впечатление! Отлично организовано, всё прошло по программе.'],
    [5, 'Ходили всей семьёй, понравилось всем. Рекомендую бронировать заранее.'],
    [4, 'Интересно и познавательно. Немного не хватило времени, чтобы всё осмотреть.'],
    [4, 'Хорошая организация, понятные указатели. Было многолюдно, но это ожидаемо.'],
    [3, 'Неплохо, но ожидал чуть большего размаха.']
  ],
  package: [
    [5, 'Тур продуман до мелочей: всё включено, ничего не пришлось организовывать самому.'],
    [5, 'Поездка превзошла ожидания. Программа насыщенная, но без спешки.'],
    [4, 'Хороший тур за свою цену. Свободного времени могло быть чуть больше.'],
    [4, 'Всё было согласовано заранее, менеджер оперативно отвечал на вопросы.'],
    [3, 'В целом достойно, но в пик сезона хотелось бы больше свободного времени.']
  ]
};

function pick(list, count) {
  return [...list].sort(() => Math.random() - 0.5).slice(0, count);
}

const hasDemo = db.prepare(`
  SELECT 1 FROM reviews
  WHERE target_type = ? AND target_id = ? AND is_demo = 1
`);

const insert = db.prepare(`
  INSERT INTO reviews (
    review_id, target_type, target_id, user_id,
    author_name, rating, body, is_demo, created_at
  )
  VALUES (?, ?, ?, NULL, ?, ?, ?, 1, ?)
`);

let created = 0;

db.transaction(() => {
  for (const target of TARGETS) {
    const ids = db
      .prepare(`SELECT ${target.idColumn} AS id FROM ${target.table}`)
      .all();

    for (const { id } of ids) {
      if (hasDemo.get(target.type, id)) {
        continue;
      }

      const templates = pick(TEMPLATES[target.type], 3);
      const authors = pick(AUTHORS, 3);

      templates.forEach(([rating, body], index) => {
        const daysAgo = 5 + Math.floor(Math.random() * 170);

        insert.run(
          randomUUID(),
          target.type,
          id,
          authors[index],
          rating,
          body,
          new Date(Date.now() - daysAgo * 86400000).toISOString()
        );

        created += 1;
      });
    }
  }
})();