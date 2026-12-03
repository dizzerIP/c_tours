export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function addDays(value, days) {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

export function todayString() {
  return new Date().toLocaleDateString('sv-SE');
}

const SEASONS = [
  {
    id: 'high',
    label: 'Высокий сезон',
    hotelFactor: 1.25,
    transportFactor: 1.15,
    test: (month, day) =>
      (month >= 6 && month <= 8) ||
      (month === 12 && day >= 20) ||
      (month === 1 && day <= 10)
  },
  {
    id: 'low',
    label: 'Низкий сезон',
    hotelFactor: 0.9,
    transportFactor: 0.95,
    test: (month, day) =>
      month === 11 ||
      (month === 12 && day < 20) ||
      (month === 1 && day > 10) ||
      month === 2 ||
      month === 3
  },
  {
    id: 'regular',
    label: 'Обычный сезон',
    hotelFactor: 1,
    transportFactor: 1,
    test: () => true
  }
];

export function getSeason(value) {
  const [, month, day] = value.split('-').map(Number);

  const season = SEASONS.find((entry) => entry.test(month, day));

  return {
    id: season.id,
    label: season.label,
    hotelFactor: season.hotelFactor,
    transportFactor: season.transportFactor
  };
}