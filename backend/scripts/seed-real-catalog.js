import { randomUUID } from 'node:crypto';

import db from '../db.js';

const cleanDemo = process.argv.includes('--clean-demo');

const addDays = (days) =>
  new Date(Date.now() + days * 86400000).toLocaleDateString('sv-SE');

const img = (seed) => `https://picsum.photos/seed/${seed}/800/500`;

const slugify = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// hotels: [звёзды, название, цена за ночь, ₽]
// events: [название, категория, описание, цена, ₽]
// carriers: [название, класс, цена туда-обратно, ₽, описание]
// packages: [название, описание, дней, цена, скидка %, сезон, состав, транспорт]
const CATALOG = [
  {
    names: ['Россия'],
    en: 'Russia',
    iso: 'RU',
    cities: [
      {
        names: ['Санкт-Петербург'],
        en: 'Saint Petersburg',
        hotels: [
          [3, 'Hampton by Hilton Saint Petersburg ExpoForum', 5200],
          [4, 'Radisson Sonya Hotel, Saint-Petersburg', 8800],
          [5, 'Belmond Grand Hotel Europe', 27000]
        ],
        events: [
          ['Эрмитаж: главный музейный комплекс', 'Музеи', 'Парадные залы Зимнего дворца и коллекции мирового уровня.', 1200],
          ['Мариинский театр: вечер балета', 'Театр', 'Спектакль на исторической сцене Мариинского театра.', 6500]
        ]
      },
      {
        names: ['Сочи'],
        en: 'Sochi',
        hotels: [
          [3, 'ibis Sochi Centre', 4800],
          [4, 'Park Inn by Radisson Sochi City Centre', 7600],
          [5, 'Radisson Blu Paradise Resort & Spa, Sochi', 19000]
        ],
        events: [
          ['Олимпийский парк и трасса Формулы-1', 'Экскурсии', 'Прогулка по олимпийским объектам и музею автоспорта.', 1500],
          ['Роза Хутор: канатная дорога и горные тропы', 'Активный отдых', 'Подъём на канатных дорогах курорта и виды на Кавказ.', 3200]
        ]
      }
    ],
    carriers: [
      ['Победа', 'budget', 8500, 'Лоукостер, ручная кладь, перелёт туда и обратно'],
      ['S7 Airlines', 'standard', 15500, 'Перелёт туда и обратно, багаж 23 кг'],
      ['Аэрофлот', 'standard', 17500, 'Перелёт туда и обратно, багаж 23 кг'],
      ['Аэрофлот, бизнес-класс', 'premium', 42000, 'Бизнес-класс, багаж 2×32 кг, лаундж']
    ],
    packages: [
      ['Россия: Петербург и Сочи', 'Север и юг страны за одну поездку: музеи, театр и море.', 8, 64000, 10, 'Лето', 'Проживание в отелях 4★\nЗавтраки\nБилеты в Эрмитаж\nЭкскурсия по Олимпийскому парку', 'Перелёт Аэрофлотом, трансферы'],
      ['Санкт-Петербург: культурный уикенд', 'Короткая поездка в северную столицу с музеями и прогулками.', 4, 38000, 15, 'Зима', 'Проживание 4★\nЗавтраки\nБилет в Эрмитаж\nПешеходная экскурсия', 'Перелёт или поезд на выбор']
    ]
  },
  {
    names: ['Турция'],
    en: 'Turkey',
    iso: 'TR',
    cities: [
      {
        names: ['Стамбул'],
        en: 'Istanbul',
        hotels: [
          [3, 'Hotel Amira Istanbul', 4600],
          [4, 'Wyndham Istanbul Old City', 8200],
          [5, 'Çırağan Palace Kempinski Istanbul', 46000]
        ],
        events: [
          ['Круиз по Босфору', 'Экскурсии', 'Прогулка на теплоходе между Европой и Азией.', 2200],
          ['Собор Святой Софии и Голубая мечеть', 'Экскурсии', 'Обзорная экскурсия по главным памятникам Старого города.', 1800]
        ]
      },
      {
        names: ['Анталья'],
        en: 'Antalya',
        hotels: [
          [3, 'Tuvana Hotel', 5200],
          [4, 'Best Western Plus Khan Hotel', 7800],
          [5, 'Rixos Downtown Antalya', 21000]
        ],
        events: [
          ['Старый город Калеичи и водопад Дюден', 'Экскурсии', 'Прогулка по узким улицам порта и водопадам у моря.', 2400],
          ['Аквапарк The Land of Legends', 'Развлечения', 'Тематический парк и большой аквапарк на побережье.', 4800]
        ]
      }
    ],
    carriers: [
      ['Pegasus Airlines', 'budget', 21000, 'Перелёт с пересадкой, ручная кладь'],
      ['Аэрофлот', 'standard', 28000, 'Перелёт туда и обратно, багаж 23 кг'],
      ['Turkish Airlines', 'standard', 34000, 'Перелёт туда и обратно, багаж 23 кг, питание'],
      ['Turkish Airlines, бизнес-класс', 'premium', 78000, 'Бизнес-класс, багаж 2×32 кг, лаундж']
    ],
    packages: [
      ['Турция: Стамбул и Анталья', 'Город двух континентов и средиземноморский курорт.', 9, 98000, 15, 'Межсезонье', 'Проживание в отелях 4★\nЗавтраки\nКруиз по Босфору\nЭкскурсия в Калеичи', 'Перелёт, внутренний рейс, трансферы'],
      ['Анталья: отдых у моря', 'Неделя на побережье с питанием и экскурсиями.', 7, 72000, 20, 'Лето', 'Проживание в отеле 5★\nВсё включено\nТрансфер из аэропорта\nПосещение аквапарка', 'Перелёт, трансфер на автобусе']
    ]
  },
  {
    names: ['ОАЭ', 'Объединённые Арабские Эмираты', 'Объединенные Арабские Эмираты'],
    en: 'United Arab Emirates',
    iso: 'AE',
    cities: [
      {
        names: ['Дубай'],
        en: 'Dubai',
        hotels: [
          [3, 'Rove Downtown Dubai', 6200],
          [4, 'Novotel Dubai Al Barsha', 9800],
          [5, 'Atlantis The Palm', 38000]
        ],
        events: [
          ['Бурдж-Халифа: смотровая площадка At the Top', 'Экскурсии', 'Подъём на смотровую площадку самого высокого здания мира.', 4800],
          ['Сафари по пустыне', 'Активный отдых', 'Поездка на внедорожниках и ужин в лагере в пустыне.', 5200]
        ]
      },
      {
        names: ['Абу-Даби'],
        en: 'Abu Dhabi',
        hotels: [
          [3, 'Premier Inn Abu Dhabi Capital Centre', 6800],
          [4, 'Hilton Garden Inn Abu Dhabi Yas Island', 10500],
          [5, 'Emirates Palace Mandarin Oriental, Abu Dhabi', 42000]
        ],
        events: [
          ['Мечеть шейха Зайда', 'Экскурсии', 'Одна из крупнейших мечетей мира, вход свободный.', 0],
          ['Лувр Абу-Даби', 'Музеи', 'Музей мирового искусства под куполом из света и тени.', 2900]
        ]
      }
    ],
    carriers: [
      ['Air Arabia', 'budget', 24000, 'Перелёт с пересадкой, ручная кладь'],
      ['flydubai', 'standard', 33000, 'Перелёт туда и обратно, багаж 20 кг'],
      ['Аэрофлот', 'standard', 36000, 'Перелёт туда и обратно, багаж 23 кг'],
      ['Emirates, бизнес-класс', 'premium', 92000, 'Бизнес-класс, багаж 2×32 кг, лаундж']
    ],
    packages: [
      ['ОАЭ: Дубай и Абу-Даби', 'Небоскрёбы, пустыня и главная мечеть страны.', 8, 125000, 15, 'Зима', 'Проживание в отелях 4★\nЗавтраки\nСафари по пустыне\nЭкскурсия в мечеть шейха Зайда', 'Перелёт, трансферы между городами'],
      ['Дубай: городской отдых', 'Шесть дней в самом ярком городе региона.', 6, 98000, 10, 'Межсезонье', 'Проживание в отеле 4★\nЗавтраки\nПодъём на Бурдж-Халифа\nТрансфер из аэропорта', 'Перелёт, трансфер на автомобиле']
    ]
  },
  {
    names: ['Италия'],
    en: 'Italy',
    iso: 'IT',
    cities: [
      {
        names: ['Рим'],
        en: 'Rome',
        hotels: [
          [3, 'Hotel Cavour', 9500],
          [4, 'Hotel Artemide', 16500],
          [5, 'Hotel Hassler Roma', 72000]
        ],
        events: [
          ['Колизей и Римский форум', 'Экскурсии', 'Главные памятники античного Рима с гидом.', 3200],
          ['Музеи Ватикана и Сикстинская капелла', 'Музеи', 'Коллекции папских музеев и фрески Микеланджело.', 3800]
        ]
      },
      {
        names: ['Венеция'],
        en: 'Venice',
        hotels: [
          [3, 'Hotel Ai Cavalieri di Venezia', 11000],
          [4, 'Hotel Papadopoli Venezia - MGallery', 20000],
          [5, 'Hotel Danieli, a Luxury Collection Hotel, Venice', 68000]
        ],
        events: [
          ['Прогулка на гондоле по каналам', 'Развлечения', 'Получасовая прогулка по каналам старого города.', 4500],
          ['Базилика Святого Марка и Дворец дожей', 'Музеи', 'Символы Венецианской республики и площадь Сан-Марко.', 3400]
        ]
      }
    ],
    carriers: [
      ['Pegasus Airlines', 'budget', 38000, 'Перелёт с пересадкой в Стамбуле, ручная кладь'],
      ['Turkish Airlines', 'standard', 52000, 'Перелёт с пересадкой, багаж 23 кг, питание'],
      ['Qatar Airways', 'standard', 56000, 'Перелёт с пересадкой в Дохе, багаж 25 кг'],
      ['Emirates, бизнес-класс', 'premium', 120000, 'Бизнес-класс с пересадкой в Дубае, лаундж']
    ],
    packages: [
      ['Италия: Рим и Венеция', 'Античность и каналы в одной поездке.', 8, 165000, 10, 'Весна', 'Проживание в отелях 4★\nЗавтраки\nКолизей и Форум\nПрогулка на гондоле', 'Перелёт с пересадкой, поезд между городами'],
      ['Рим: вечный город за 5 дней', 'Древний Рим, Ватикан и итальянская кухня.', 5, 98000, 15, 'Осень', 'Проживание 4★\nЗавтраки\nМузеи Ватикана\nТрансфер из аэропорта', 'Перелёт с пересадкой']
    ]
  },
  {
    names: ['Франция'],
    en: 'France',
    iso: 'FR',
    cities: [
      {
        names: ['Париж'],
        en: 'Paris',
        hotels: [
          [3, 'ibis Paris Bastille Opéra', 12500],
          [4, 'Novotel Paris Centre Tour Eiffel', 21000],
          [5, 'Hôtel Plaza Athénée', 105000]
        ],
        events: [
          ['Лувр: главные залы', 'Музеи', 'Мона Лиза, Венера Милосская и коллекции мирового искусства.', 2900],
          ['Круиз по Сене на теплоходе Bateaux Mouches', 'Экскурсии', 'Часовая прогулка мимо главных достопримечательностей.', 2200]
        ]
      },
      {
        names: ['Ницца'],
        en: 'Nice',
        hotels: [
          [3, 'ibis Nice Centre Gare', 9800],
          [4, 'Hotel Aston La Scala', 16500],
          [5, 'Hôtel Negresco', 52000]
        ],
        events: [
          ['Английская набережная и Старый город', 'Экскурсии', 'Пешая прогулка по набережной и рынку Кур-Салея.', 1500],
          ['Поездка в Монако и Ментону', 'Экскурсии', 'Однодневная поездка по Лазурному берегу.', 6800]
        ]
      }
    ],
    carriers: [
      ['Pegasus Airlines', 'budget', 40000, 'Перелёт с пересадкой в Стамбуле, ручная кладь'],
      ['Turkish Airlines', 'standard', 55000, 'Перелёт с пересадкой, багаж 23 кг, питание'],
      ['Qatar Airways', 'standard', 58000, 'Перелёт с пересадкой в Дохе, багаж 25 кг'],
      ['Emirates, бизнес-класс', 'premium', 125000, 'Бизнес-класс с пересадкой в Дубае, лаундж']
    ],
    packages: [
      ['Франция: Париж и Лазурный берег', 'Столица моды и курорты Ривьеры.', 9, 185000, 10, 'Лето', 'Проживание в отелях 4★\nЗавтраки\nЛувр\nПоездка в Монако', 'Перелёт с пересадкой, поезд в Ниццу'],
      ['Париж: весенняя романтика', 'Пять дней в Париже с круизом по Сене.', 5, 110000, 20, 'Весна', 'Проживание 4★\nЗавтраки\nКруиз по Сене\nБилет в Лувр', 'Перелёт с пересадкой']
    ]
  },
  {
    names: ['Япония'],
    en: 'Japan',
    iso: 'JP',
    cities: [
      {
        names: ['Токио'],
        en: 'Tokyo',
        hotels: [
          [3, 'Hotel Gracery Shinjuku', 13000],
          [4, 'Keio Plaza Hotel Tokyo', 19500],
          [5, 'Park Hyatt Tokyo', 85000]
        ],
        events: [
          ['teamLab Planets Tokyo', 'Музеи', 'Цифровые инсталляции, в которые можно войти.', 3800],
          ['Tokyo Skytree: смотровая площадка', 'Экскурсии', 'Вид на город с высоты более 350 метров.', 2300]
        ]
      },
      {
        names: ['Киото'],
        en: 'Kyoto',
        hotels: [
          [3, 'Hotel Gracery Kyoto Sanjo', 10500],
          [4, 'The Royal Park Hotel Kyoto Sanjo', 21000],
          [5, 'The Ritz-Carlton, Kyoto', 95000]
        ],
        events: [
          ['Храм Фусими Инари', 'Экскурсии', 'Тысячи красных ворот тории на склоне горы, вход свободный.', 0],
          ['Храм Киёмидзу-дэра и район Хигасияма', 'Экскурсии', 'Деревянный храм на склоне и старинные улочки.', 1500]
        ]
      }
    ],
    carriers: [
      ['Air China', 'budget', 52000, 'Перелёт с пересадкой в Пекине, ручная кладь'],
      ['Turkish Airlines', 'standard', 78000, 'Перелёт с пересадкой в Стамбуле, багаж 23 кг'],
      ['Qatar Airways', 'standard', 82000, 'Перелёт с пересадкой в Дохе, багаж 25 кг'],
      ['Qatar Airways, бизнес-класс', 'premium', 165000, 'Бизнес-класс, багаж 2×32 кг, лаундж']
    ],
    packages: [
      ['Япония: Токио и Киото', 'Мегаполис будущего и древняя столица.', 10, 260000, 10, 'Весна', 'Проживание в отелях 4★\nЗавтраки\nteamLab Planets\nХрам Фусими Инари', 'Перелёт с пересадкой, скоростной поезд'],
      ['Япония: осенние клёны', 'Осень в Киото и Токио с экскурсиями по храмам.', 9, 240000, 15, 'Осень', 'Проживание в отелях 4★\nЗавтраки\nХрам Киёмидзу-дэра\nTokyo Skytree', 'Перелёт с пересадкой, скоростной поезд']
    ]
  }
];

function tableColumns(table) {
  return db.prepare(`PRAGMA table_info(${table})`).all();
}

function insertRow(table, known) {
  const names = [];
  const values = [];

  for (const column of tableColumns(table)) {
    if (Object.hasOwn(known, column.name)) {
      names.push(column.name);
      values.push(known[column.name]);
    } else if (
      column.notnull &&
      column.dflt_value === null &&
      column.pk === 0
    ) {
      throw new Error(
        `В таблице ${table} есть обязательная колонка «${column.name}», ` +
          'для которой у скрипта нет значения. Пришлите схему таблицы.'
      );
    }
  }

  db.prepare(
    `INSERT INTO ${table} (${names.join(', ')})
     VALUES (${names.map(() => '?').join(', ')})`
  ).run(...values);
}

function findIdByName(table, idColumn, names, where = '', params = []) {
  const rows = db
    .prepare(
      `SELECT ${idColumn} AS id, name_ru AS name FROM ${table} ${where}`
    )
    .all(...params);

  const wanted = names.map((name) => name.toLowerCase());

  return (
    rows.find((row) => wanted.includes(String(row.name).toLowerCase()))
      ?.id ?? null
  );
}

const stats = { countries: 0, cities: 0, hotels: 0, carriers: 0, events: 0, packages: 0 };

function ensureCountry(entry) {
  const found = findIdByName('countries', 'country_id', entry.names);

  if (found) {
    db.prepare('UPDATE countries SET is_active = 1 WHERE country_id = ?').run(found);

    return found;
  }

  const id = randomUUID();

  insertRow('countries', {
    country_id: id,
    name_ru: entry.names[0],
    name_en: entry.en,
    iso_code: entry.iso,
    code: entry.iso,
    country_code: entry.iso,
    slug: slugify(entry.en),
    is_active: 1
  });

  stats.countries += 1;

  return id;
}

function ensureCity(countryId, entry) {
  const found = findIdByName(
    'cities',
    'city_id',
    entry.names,
    'WHERE country_id = ?',
    [countryId]
  );

  if (found) {
    db.prepare('UPDATE cities SET is_active = 1 WHERE city_id = ?').run(found);

    return found;
  }

  const id = randomUUID();

  insertRow('cities', {
    city_id: id,
    country_id: countryId,
    name_ru: entry.names[0],
    name_en: entry.en,
    slug: slugify(entry.en),
    is_active: 1
  });

  stats.cities += 1;

  return id;
}

function removeDemoData() {
  const queries = [
    "DELETE FROM hotels WHERE name LIKE 'Отель «Уют», %' OR name LIKE 'Гранд Отель %' OR name LIKE '% Палас'",
    "DELETE FROM carriers WHERE name IN ('ЭкономАвиа', 'Скайлайн', 'Prime Airways')",
    "DELETE FROM events WHERE title LIKE 'Гастрономический фестиваль: %' OR title = 'Ночной концерт под открытым небом'",
    "DELETE FROM packages WHERE title LIKE '%: классический маршрут' OR title LIKE '%: всё включено'"
  ];

  queries.forEach((sql) => db.prepare(sql).run());

  const hasTable = (name) =>
    Boolean(
      db
        .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
        .get(name)
    );

  const targets = [
    ['hotel', 'hotels', 'hotel_id'],
    ['carrier', 'carriers', 'carrier_id'],
    ['event', 'events', 'event_id'],
    ['package', 'packages', 'package_id']
  ];

  for (const table of ['reviews', 'photos']) {
    if (!hasTable(table)) {
      continue;
    }

    for (const [type, source, idColumn] of targets) {
      db.prepare(
        `DELETE FROM ${table}
         WHERE target_type = ? AND target_id NOT IN (SELECT ${idColumn} FROM ${source})`
      ).run(type);
    }
  }
}

const run = db.transaction(() => {
  if (cleanDemo) {
    removeDemoData();
  }

  const hasHotel = db.prepare('SELECT 1 FROM hotels WHERE city_id = ? AND name = ?');
  const hasCarrier = db.prepare('SELECT 1 FROM carriers WHERE country_id = ? AND name = ?');
  const hasEvent = db.prepare('SELECT 1 FROM events WHERE city_id = ? AND title = ?');
  const hasPackage = db.prepare('SELECT 1 FROM packages WHERE country_id = ? AND title = ?');

  const insertHotel = db.prepare(`
    INSERT INTO hotels (hotel_id, city_id, name, stars, price_per_night, image_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertCarrier = db.prepare(`
    INSERT INTO carriers (carrier_id, country_id, name, kind, tier, price, description)
    VALUES (?, ?, ?, 'air', ?, ?, ?)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO events (event_id, city_id, title, description, category, image_url, starts_at, ends_at, price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPackage = db.prepare(`
    INSERT INTO packages (package_id, country_id, title, description, days, price, discount_percent, season, includes, transport, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const country of CATALOG) {
    const countryId = ensureCountry(country);
    const countrySlug = slugify(country.en);

    for (const city of country.cities) {
      const cityId = ensureCity(countryId, city);
      const citySlug = slugify(city.en);

      for (const [stars, name, price] of city.hotels) {
        if (!hasHotel.get(cityId, name)) {
          insertHotel.run(randomUUID(), cityId, name, stars, price, img(`${citySlug}-h${stars}`));
          stats.hotels += 1;
        }
      }

      city.events.forEach(([title, category, description, price], index) => {
        if (!hasEvent.get(cityId, title)) {
          insertEvent.run(
            randomUUID(), cityId, title, description, category,
            img(`${citySlug}-e${index}`), addDays(0), addDays(365), price
          );
          stats.events += 1;
        }
      });
    }

    for (const [name, tier, price, description] of country.carriers) {
      const key = `${name}`;

      const exists = db
        .prepare('SELECT 1 FROM carriers WHERE country_id = ? AND name = ? AND tier = ?')
        .get(countryId, key, tier);

      if (!exists && !hasCarrier.get(countryId, key)) {
        insertCarrier.run(randomUUID(), countryId, name, tier, price, description);
        stats.carriers += 1;
      }
    }

    country.packages.forEach(
      ([title, description, days, price, discount, season, includes, transport], index) => {
        if (!hasPackage.get(countryId, title)) {
          insertPackage.run(
            randomUUID(), countryId, title, description, days, price,
            discount, season, includes, transport,
            img(`${countrySlug}-p${index}`)
          );
          stats.packages += 1;
        }
      }
    );
  }
});

run();

console.log('Готово. Добавлено:', stats);