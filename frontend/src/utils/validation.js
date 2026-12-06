export const NAME_PATTERN = /^\p{L}[\p{L}\s'’.-]*$/u;

export const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export const PHONE_PATTERN = /^\+7\d{10}$/;

/* ---------- Фильтры при вводе ---------- */

// Имя: только буквы любого алфавита, пробел, дефис, апостроф, точка.
export function sanitizeName(value) {
  return value
    .replace(/[^\p{L}\s'’.-]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s'’.-]+/, '')
    .slice(0, 100);
}

// Телефон: всегда +7 и не более 10 цифр после него.
export function sanitizePhone(value) {
  let digits = value.replace(/\D/g, '');

  if (digits.startsWith('7') || digits.startsWith('8')) {
    digits = digits.slice(1);
  }

  return `+7${digits.slice(0, 10)}`;
}

// Почта: латиница, цифры и . _ % + - @ , только один знак @.
export function sanitizeEmail(value) {
  const cleaned = value.replace(/[^A-Za-z0-9._%+@-]/g, '').slice(0, 254);
  const at = cleaned.indexOf('@');

  if (at === -1) {
    return cleaned;
  }

  return (
    cleaned.slice(0, at + 1) +
    cleaned.slice(at + 1).replace(/@/g, '')
  );
}

// Однострочный текст (названия, адреса): без управляющих
// символов, угловых скобок и повторных пробелов.
export function sanitizeLine(value, max = 120) {
  return value
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\s+/, '')
    .slice(0, max);
}

// Многострочный текст (описания): то же, но переносы строк разрешены.
export function sanitizeText(value, max = 2000) {
  return value
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F<>]/g, '')
    .slice(0, max);
}

// Целое число (ночи, количество, цена без копеек).
export function sanitizeInteger(value, max = 9) {
  return value.replace(/\D/g, '').slice(0, max);
}

// Сумма: цифры и одна точка, не более двух знаков после неё.
export function sanitizeMoney(value) {
  const cleaned = value.replace(',', '.').replace(/[^\d.]/g, '');
  const [whole, ...rest] = cleaned.split('.');

  if (rest.length === 0) {
    return whole.slice(0, 9);
  }

  return `${whole.slice(0, 9)}.${rest.join('').slice(0, 2)}`;
}

/* ---------- Проверка при отправке ---------- */

export function validateName(value, { required = true } = {}) {
  const name = value.trim();

  if (!name) {
    return required ? 'Введите имя.' : '';
  }

  if (name.length < 2) {
    return 'Имя слишком короткое.';
  }

  if (name.length > 100) {
    return 'Имя не должно превышать 100 символов.';
  }

  if (!NAME_PATTERN.test(name)) {
    return 'Имя может содержать только буквы, пробелы, дефис и апостроф.';
  }

  return '';
}

export function validateEmail(value, { required = false } = {}) {
  const email = value.trim();

  if (!email) {
    return required ? 'Введите электронную почту.' : '';
  }

  if (
    email.length > 254 ||
    email.split('@')[0].length > 64 ||
    email.includes('..') ||
    !EMAIL_PATTERN.test(email)
  ) {
    return 'Введите корректный адрес электронной почты.';
  }

  return '';
}

export function validatePhone(value) {
  if (!PHONE_PATTERN.test(value)) {
    return 'Введите номер в формате +79991234567.';
  }

  return '';
}

// Ссылка: без пробелов, управляющих символов, кавычек и скобок.
export function sanitizeUrl(value) {
  return value.replace(/[\s\u0000-\u001F\u007F<>"'`]/g, '').slice(0, 500);
}

// Допускаем http(s) и пути на своём сайте вида /images/a.jpg.
export function validateUrl(value) {
  if (value.startsWith('/') && !value.startsWith('//')) {
    return true;
  }

  try {
    const url = new URL(value);

    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}