export function formatPrice(price) {
  const value = Number(price);

  if (!Number.isFinite(value)) {
    return '';
  }

  return `${value.toLocaleString('ru-RU')} ₽`;
}

export function formatDuration(minutes) {
  const total = Number(minutes);

  if (!Number.isFinite(total) || total <= 0) {
    return '';
  }

  const hours = Math.floor(total / 60);
  const rest = total % 60;

  if (hours === 0) {
    return `${rest} мин.`;
  }

  if (rest === 0) {
    return `${hours} ч.`;
  }

  return `${hours} ч. ${rest} мин.`;
}

export function formatShortDate(value) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short'
  });
}

export function pluralDays(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return 'день';
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'дня';
  }

  return 'дней';
}