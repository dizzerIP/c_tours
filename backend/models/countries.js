import { randomUUID } from 'node:crypto';

import db from '../db.js';

const selectPublicCountries = db.prepare(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu
  FROM countries
  WHERE is_active = 1
  ORDER BY name_ru
`);

const selectAdminCountries = db.prepare(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu,
    is_active AS isActive
  FROM countries
  ORDER BY name_ru
`);

const selectCountryById = db.prepare(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu,
    is_active AS isActive
  FROM countries
  WHERE country_id = ?
`);

const insertCountry = db.prepare(`
  INSERT INTO countries (country_id, name_ru, is_active)
  VALUES (@countryId, @nameRu, 1)
`);

const updateCountry = db.prepare(`
  UPDATE countries
  SET
    name_ru = @nameRu,
    is_active = @isActive
  WHERE country_id = @countryId
`);

export function getCountries() {
  return selectPublicCountries.all();
}

export function getAdminCountries() {
  return selectAdminCountries.all();
}

export function getCountryById(countryId) {
  return selectCountryById.get(countryId);
}

export function createCountry({ nameRu }) {
  const countryId = randomUUID();

  insertCountry.run({ countryId, nameRu });

  return getCountryById(countryId);
}

export function saveCountry({ countryId, nameRu, isActive }) {
  updateCountry.run({ countryId, nameRu, isActive });

  return getCountryById(countryId);
}