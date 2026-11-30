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