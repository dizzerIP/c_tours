import { randomUUID } from 'node:crypto';

import db from '../db.js';

const PERMANENT_START = '2020-01-01';
const PERMANENT_END = '2099-12-31';

const columns = db.prepare('PRAGMA table_info(events)').all();

if (!columns.some((column) => column.name === 'is_permanent')) {
  db.exec(
    'ALTER TABLE events ADD COLUMN is_permanent INTEGER NOT NULL DEFAULT 0'
  );

  console.log('Добавлена колонка is_permanent.');
}

// Долгие «круглогодичные» события становятся постоянными.
const marked = db
  .prepare(
    `UPDATE events
     SET is_permanent = 1, starts_at = ?, ends_at = ?
     WHERE julianday(ends_at) - julianday(starts_at) >= 300`
  )
  .run(PERMANENT_START, PERMANENT_END);

console.log(`Постоянных событий: ${marked.changes}.`);

const today = new Date().toLocaleDateString('sv-SE');
const thisYear = Number(today.slice(0, 4));

// Ближайший период в году: ещё идущий или будущий.
function nextRange(start, end) {
  const crossesYear = end < start;

  for (const year of [thisYear - 1, thisYear, thisYear + 1]) {
    const range = {
      startsAt: `${year}-${start}`,
      endsAt: `${crossesYear ? year + 1 : year}-${end}`
    };

    if (range.endsAt >= today) {
      return range;
    }
  }

  return null;
}

// [город, название, категория, описание, цена, начало MM-DD, конец MM-DD]
const DATED = [
  ['Санкт-Петербург', 'Белые ночи: ночная прогулка по Неве', 'Фестивали', 'Светлые ночи, разводные мосты и праздничные программы на набережных.', 2500, '05-25', '07-15'],
  ['Сочи', 'Горнолыжный сезон на Роза Хутор', 'Активный отдых', 'Катание на трассах разной сложности и прокат снаряжения на курорте.', 4500, '12-01', '04-30'],
  ['Стамбул', 'Фестиваль тюльпанов в парках Стамбула', 'Фестивали', 'Миллионы цветущих тюльпанов в парках города.', 0, '04-01', '04-30'],
  ['Анталья', 'Кинофестиваль «Золотой апельсин»', 'Кино', 'Международный кинофестиваль с показами и церемониями.', 2500, '10-08', '10-15'],
  ['Дубай', 'Dubai Shopping Festival', 'Фестивали', 'Скидки, концерты и фейерверки по всему городу.', 0, '12-15', '01-29'],
  ['Абу-Даби', 'Гран-при Абу-Даби Формулы-1', 'Спорт', 'Финальный этап чемпионата мира на трассе Яс-Марина.', 28000, '12-04', '12-06'],
  ['Рим', 'Рождественские ярмарки на площади Навона', 'Фестивали', 'Праздничные ярмарки, вертепы и сладости.', 0, '12-01', '01-06'],
  ['Венеция', 'Венецианский карнавал', 'Фестивали', 'Костюмированные шествия и балы на площади Сан-Марко.', 3500, '02-01', '02-17'],
  ['Париж', 'Фестиваль музыки (Fête de la Musique)', 'Музыка', 'Бесплатные концерты на улицах и площадях города.', 0, '06-21', '06-21'],
  ['Ницца', 'Карнавал в Ницце', 'Фестивали', 'Парады цветочных колесниц и костюмированные шествия.', 3200, '02-13', '03-01'],
  ['Токио', 'Цветение сакуры (ханами)', 'Природа', 'Пикники и прогулки под цветущей сакурой в парках Уэно и Синдзюку.', 0, '03-20', '04-10'],
  ['Киото', 'Фестиваль Гион Мацури', 'Фестивали', 'Месяц шествий с украшенными колесницами по улицам города.', 0, '07-01', '07-31']
];

const cities = db
  .prepare('SELECT city_id AS id, name_ru AS name FROM cities')
  .all();

const findEvent = db.prepare(
  'SELECT event_id FROM events WHERE city_id = ? AND title = ?'
);

const insertEvent = db.prepare(`
  INSERT INTO events (
    event_id, city_id, title, description, category,
    image_url, starts_at, ends_at, price, is_permanent
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
`);

const updateEvent = db.prepare(`
  UPDATE events
  SET starts_at = ?, ends_at = ?, is_permanent = 0
  WHERE event_id = ?
`);

let added = 0;
let moved = 0;
let skipped = 0;

db.transaction(() => {
  DATED.forEach(([cityName, title, category, description, price, from, to], index) => {
    const city = cities.find(
      (entry) => String(entry.name).toLowerCase() === cityName.toLowerCase()
    );

    if (!city) {
      skipped += 1;
      return;
    }

    const range = nextRange(from, to);

    if (!range) {
      return;
    }

    const existing = findEvent.get(city.id, title);

    if (existing) {
      updateEvent.run(range.startsAt, range.endsAt, existing.event_id);
      moved += 1;

      return;
    }

    insertEvent.run(
      randomUUID(),
      city.id,
      title,
      description,
      category,
      `https://picsum.photos/seed/dated-${index}/800/500`,
      range.startsAt,
      range.endsAt,
      price
    );

    added += 1;
  });
})();

console.log(
  `Сезонных событий добавлено: ${added}, обновлено: ${moved}, пропущено (нет города): ${skipped}.`
);