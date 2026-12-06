import db from '../db.js';

const columns = db.prepare('PRAGMA table_info(packages)').all();

function addColumn(name) {
  if (!columns.some((column) => column.name === name)) {
    db.exec(`ALTER TABLE packages ADD COLUMN ${name} TEXT`);
    console.log(`Добавлена колонка ${name}.`);
  }
}

addColumn('carrier_name');
addColumn('hotel_name');
addColumn('program_events');

const packages = db
  .prepare(
    `SELECT package_id AS id, country_id AS countryId,
            carrier_name AS carrierName, hotel_name AS hotelName,
            program_events AS programEvents
     FROM packages`
  )
  .all();

const pickCarrier = db.prepare(`
  SELECT name FROM carriers
  WHERE country_id = ? AND is_active = 1
  ORDER BY CASE tier WHEN 'standard' THEN 0 ELSE 1 END, price
  LIMIT 1
`);

const pickHotel = db.prepare(`
  SELECT h.name AS name, h.stars AS stars, c.name_ru AS city
  FROM hotels AS h
  JOIN cities AS c ON c.city_id = h.city_id
  WHERE c.country_id = ? AND h.is_active = 1
  ORDER BY ABS(h.stars - 4), h.price_per_night
  LIMIT 1
`);

const pickEvents = db.prepare(`
  SELECT e.title AS title
  FROM events AS e
  JOIN cities AS c ON c.city_id = e.city_id
  WHERE c.country_id = ? AND e.is_active = 1
  ORDER BY e.is_permanent DESC, e.title
  LIMIT 3
`);

const update = db.prepare(`
  UPDATE packages
  SET carrier_name = ?, hotel_name = ?, program_events = ?
  WHERE package_id = ?
`);

let filled = 0;

db.transaction(() => {
  packages.forEach((item) => {
    const carrier = item.carrierName || pickCarrier.get(item.countryId)?.name || null;

    const hotelRow = pickHotel.get(item.countryId);

    const hotel =
      item.hotelName ||
      (hotelRow
        ? `${hotelRow.name} (${hotelRow.stars}★), ${hotelRow.city}`
        : null);

    const events =
      item.programEvents ||
      pickEvents
        .all(item.countryId)
        .map((row) => row.title)
        .join('\n') ||
      null;

    update.run(carrier, hotel, events, item.id);
    filled += 1;
  });
})();

console.log(`Обновлено готовых туров: ${filled}.`);