import db from '../db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS packages_text_backup (
    package_id TEXT PRIMARY KEY,
    description TEXT,
    includes TEXT
  )
`);

db.exec(`
  INSERT OR IGNORE INTO packages_text_backup (package_id, description, includes)
  SELECT package_id, description, includes FROM packages
`);

const packages = db
  .prepare(`
    SELECT
      p.package_id AS id,
      p.title,
      p.days,
      p.season,
      p.discount_percent AS discount,
      p.carrier_name AS carrierName,
      p.hotel_name AS hotelName,
      p.program_events AS programEvents,
      p.country_id AS countryId,
      co.name_ru AS country
    FROM packages AS p
    JOIN countries AS co ON co.country_id = p.country_id
    ORDER BY p.title
  `)
  .all();

const pickCities = db.prepare(`
  SELECT DISTINCT c.name_ru AS name
  FROM cities AS c
  JOIN hotels AS h ON h.city_id = c.city_id
  WHERE c.country_id = ? AND c.is_active = 1 AND h.is_active = 1
  ORDER BY c.name_ru
  LIMIT 3
`);

const pickCarrier = db.prepare(`
  SELECT kind, description FROM carriers
  WHERE country_id = ? AND name = ?
  LIMIT 1
`);

const update = db.prepare(
  'UPDATE packages SET description = ?, includes = ? WHERE package_id = ?'
);

const lowerFirst = (text) =>
  text ? text.charAt(0).toLowerCase() + text.slice(1) : text;

const stripDot = (text) => String(text || '').replace(/[.\s]+$/, '');

const OPENINGS = [
  (p, nights) =>
    `Тур «${p.title}» рассчитан на ${p.days} дн. (${nights} ноч.) и знакомит с главными местами направления «${p.country}».`,
  (p) =>
    `Поездка «${p.title}» продолжается ${p.days} дн. и позволяет увидеть лучшее, что есть в направлении «${p.country}», без спешки.`,
  (p) =>
    `Программа «${p.title}» занимает ${p.days} дн. и подойдёт тем, кто хочет за одну поездку познакомиться с направлением «${p.country}».`
];

const CLOSINGS = [
  'Цена указана за одного человека, а менеджер после заявки подтвердит даты и поможет с документами.',
  'После отправки заявки менеджер свяжется с вами, уточнит детали и ответит на вопросы по поездке.'
];

const SEASONS = {
  Зима: 'Зимой туристов меньше, поэтому очереди к главным местам короче, а вечерние прогулки проходят в праздничной атмосфере; возьмите тёплую одежду и удобную обувь.',
  Весна:
    'Весной погода мягкая, всё вокруг цветёт, а цены на проживание ещё не достигли летнего пика.',
  Лето: 'Летом дни длинные и тёплые, поэтому на экскурсии и прогулки остаётся больше времени; не забудьте солнцезащитный крем и головной убор.',
  Осень:
    'Осенью спадает жара, комфортно гулять и ездить по окрестностям, а в ресторанах начинается сезон местной кухни.'
};

const SEASON_DEFAULT =
  'В межсезонье поток туристов небольшой, поэтому проще попасть в музеи и рестораны без долгих очередей, а проживание обходится заметно дешевле.';

const CARRIER_LEAD = {
  air: 'Перелёт выполняет',
  train: 'В путь вы отправитесь поездом',
  bus: 'Переезд организован автобусом',
  ship: 'Путь проходит на пароме'
};

function buildTexts(item, index) {
  const nights = Math.max(item.days - 1, 0);

  const cities = pickCities.all(item.countryId).map((row) => row.name);

  const events = String(item.programEvents || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const carrierRow = item.carrierName
    ? pickCarrier.get(item.countryId, item.carrierName)
    : null;

  const sentences = [OPENINGS[index % OPENINGS.length](item, nights)];

  if (cities.length > 0) {
    sentences.push(`Маршрут охватывает города: ${cities.join(', ')}.`);
  }

  if (item.carrierName) {
    const lead = CARRIER_LEAD[carrierRow?.kind] ?? 'Дорогу организует';
    const note = carrierRow?.description
      ? ` (${lowerFirst(stripDot(carrierRow.description))})`
      : '';

    sentences.push(`${lead} ${item.carrierName}${note}.`);
  }

  if (item.hotelName) {
    sentences.push(
      `Все ${nights} ноч. вы живёте в отеле ${item.hotelName}, завтрак входит в стоимость.`
    );
  }

  if (events.length > 0) {
    sentences.push(`Среди мероприятий поездки: ${events.join(', ')}.`);
  }

  const seasonText = SEASONS[item.season] ?? SEASON_DEFAULT;

  sentences.push(seasonText);

  let closing = CLOSINGS[index % CLOSINGS.length];

  if (item.discount > 0) {
    closing += ` Сейчас на тур действует скидка ${item.discount}%.`;
  }

  sentences.push(closing);

  let description = sentences.join(' ');

  if (description.length > 1000) {
    description = sentences
      .filter((sentence) => sentence !== seasonText)
      .join(' ');
  }

  const includes = [];

  if (item.carrierName) {
    const prefix = carrierRow?.kind === 'air' || !carrierRow ? 'Перелёт' : 'Проезд';
    const details = carrierRow?.description
      ? `: ${lowerFirst(stripDot(carrierRow.description))}`
      : '';

    includes.push(`${prefix} ${item.carrierName}${details}`);
  }

  if (item.hotelName) {
    includes.push(`Проживание ${nights} ноч.: ${item.hotelName}, завтраки`);
  }

  includes.push('Трансфер от места прибытия до отеля и обратно');

  events.slice(0, 3).forEach((title) => {
    includes.push(`Посещение: ${title}`);
  });

  includes.push('Медицинская страховка на весь период поездки');
  includes.push('Поддержка менеджера на связи до конца поездки');

  return { description, includes: includes.join('\n') };
}

let updated = 0;

db.transaction(() => {
  packages.forEach((item, index) => {
    const { description, includes } = buildTexts(item, index);

    update.run(description, includes, item.id);

    updated += 1;
  });
})();

console.log(`Обновлено готовых туров: ${updated}.`);
console.log('Старые тексты сохранены в таблице packages_text_backup.');