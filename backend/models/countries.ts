import { randomUUID } from 'node:crypto';

import db from '../db.js';
import type { AdminCountry, Country } from '../types.js';

const selectPublicCountries = db.prepare<[], Country>(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu
  FROM countries
  WHERE is_active = 1
  ORDER BY name_ru
`);

const selectAdminCountries = db.prepare<[], AdminCountry>(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu,
    is_active AS isActive
  FROM countries
  ORDER BY name_ru
`);

const selectCountryById = db.prepare<[string], AdminCountry>(`
  SELECT
    country_id AS countryId,
    name_ru AS nameRu,
    is_active AS isActive
  FROM countries
  WHERE country_id = ?
`);

const insertCountry = db.prepare<{ countryId: string; nameRu: string }>(`
  INSERT INTO countries (country_id, name_ru, is_active)
  VALUES (@countryId, @nameRu, 1)
`);

const updateCountry = db.prepare<{
  countryId: string;
  nameRu: string;
  isActive: number;
}>(`
  UPDATE countries
  SET
    name_ru = @nameRu,
    is_active = @isActive
  WHERE country_id = @countryId
`);

export function getCountries(): Country[] {
  return selectPublicCountries.all();
}

export function getAdminCountries(): AdminCountry[] {
  return selectAdminCountries.all();
}

export function getCountryById(countryId: string): AdminCountry | undefined {
  return selectCountryById.get(countryId);
}

export function createCountry({ nameRu }: { nameRu: string }): AdminCountry | undefined {
  const countryId = randomUUID();

  insertCountry.run({ countryId, nameRu });

  return getCountryById(countryId);
}

export function saveCountry({
  countryId,
  nameRu,
  isActive
}: {
  countryId: string;
  nameRu: string;
  isActive: number;
}): AdminCountry | undefined {
  updateCountry.run({ countryId, nameRu, isActive });

  return getCountryById(countryId);
}