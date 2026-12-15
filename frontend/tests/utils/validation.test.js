import { describe, expect, it } from 'vitest';
import {
  EMAIL_PATTERN,
  NAME_PATTERN,
  PHONE_PATTERN,
  sanitizeEmail,
  sanitizeInteger,
  sanitizeLine,
  sanitizeMoney,
  sanitizeName,
  sanitizePhone,
  sanitizeText,
  sanitizeUrl,
  validateEmail,
  validateName,
  validatePhone,
  validateUrl
} from '../../src/utils/validation';

describe('NAME_PATTERN', () => {
  it.each([
    ['Иван'],
    ['Иван Петров'],
    ['Анна-Мария'],
    ["O'Connor"],
    ['Jean-Luc'],
    ['Ёлкин'],
    ['Мария С.']
  ])('принимает %s', (value) => {
    expect(NAME_PATTERN.test(value)).toBe(true);
  });

  it.each([[''], [' Иван'], ['1Иван'], ['Иван1'], ['Иван@'], ['-Иван'], ['Иван_']])(
    'отклоняет %p',
    (value) => {
      expect(NAME_PATTERN.test(value)).toBe(false);
    }
  );
});

describe('EMAIL_PATTERN', () => {
  it.each([
    ['a@b.ru'],
    ['user.name+tag@mail.example.com'],
    ['USER@MAIL.RU'],
    ['a_b%c@d-e.org'],
    ['x1@y2.co']
  ])('принимает %s', (value) => {
    expect(EMAIL_PATTERN.test(value)).toBe(true);
  });

  it.each([
    [''],
    ['a@b'],
    ['@b.ru'],
    ['a@.ru'],
    ['a b@c.ru'],
    ['a@b.c'],
    ['a@b..ru'],
    ['a@@b.ru'],
    ['абв@mail.ru'],
    ['a@b.r1']
  ])('отклоняет %p', (value) => {
    expect(EMAIL_PATTERN.test(value)).toBe(false);
  });
});

describe('PHONE_PATTERN', () => {
  it.each([['+79991234567'], ['+70000000000']])('принимает %s', (value) => {
    expect(PHONE_PATTERN.test(value)).toBe(true);
  });

  it.each([
    [''],
    ['89991234567'],
    ['79991234567'],
    ['+7999123456'],
    ['+799912345678'],
    ['+7 999 123 45 67'],
    ['+7999123456a']
  ])('отклоняет %p', (value) => {
    expect(PHONE_PATTERN.test(value)).toBe(false);
  });
});

describe('sanitizeName', () => {
  it.each([
    ['Иван', 'Иван'],
    ['Иван123', 'Иван'],
    ['Ив@н', 'Ивн'],
    ['  Иван', 'Иван'],
    ['Иван   Петров', 'Иван Петров'],
    ["-'Иван", 'Иван'],
    ['Анна-Мария', 'Анна-Мария'],
    ["О'Брайен", "О'Брайен"],
    ['Иван ', 'Иван '],
    ['123', ''],
    ['', ''],
    ['Иван<script>', 'Иванscript']
  ])('sanitizeName(%p) = %p', (value, expected) => {
    expect(sanitizeName(value)).toBe(expected);
  });

  it('обрезает до 100 символов', () => {
    expect(sanitizeName('а'.repeat(150))).toHaveLength(100);
  });
});

describe('sanitizePhone', () => {
  it.each([
    ['89991234567', '+79991234567'],
    ['+79991234567', '+79991234567'],
    ['79991234567', '+79991234567'],
    ['9991234567', '+79991234567'],
    ['+7 (999) 123-45-67', '+79991234567'],
    ['+799912345678999', '+79991234567'],
    ['+77001234567', '+77001234567'],
    ['', '+7'],
    ['abc', '+7'],
    ['7', '+7'],
    ['8', '+7'],
    ['999', '+7999']
  ])('sanitizePhone(%p) = %s', (value, expected) => {
    expect(sanitizePhone(value)).toBe(expected);
  });

  it('результат всегда начинается с +7', () => {
    expect(sanitizePhone('что-то').startsWith('+7')).toBe(true);
  });

  it('после +7 не больше 10 цифр', () => {
    expect(sanitizePhone('1'.repeat(30))).toHaveLength(12);
  });
});

describe('sanitizeEmail', () => {
  it.each([
    ['user@mail.ru', 'user@mail.ru'],
    ['Юзер@mail.ru', '@mail.ru'],
    ['a@b@c', 'a@bc'],
    ['a@@b', 'a@b'],
    ['@@', '@'],
    ['a b@c', 'ab@c'],
    ['abc', 'abc'],
    ['a+b%c_d.e-f@x.ru', 'a+b%c_d.e-f@x.ru'],
    ['a!b#c@x.ru', 'abc@x.ru'],
    ['', '']
  ])('sanitizeEmail(%p) = %p', (value, expected) => {
    expect(sanitizeEmail(value)).toBe(expected);
  });

  it('обрезает до 254 символов', () => {
    expect(sanitizeEmail('a'.repeat(300))).toHaveLength(254);
  });
});

describe('sanitizeLine', () => {
  it.each([
    ['Привет', 'Привет'],
    ['Hello<b>', 'Hellob'],
    ['  Привет', 'Привет'],
    ['a   b', 'a b'],
    ['a\u0000b', 'ab'],
    ['a\nb', 'ab'],
    ['a\tb', 'ab'],
    ['<>', ''],
    ['', '']
  ])('sanitizeLine(%p) = %p', (value, expected) => {
    expect(sanitizeLine(value)).toBe(expected);
  });

  it('по умолчанию ограничивает 120 символами', () => {
    expect(sanitizeLine('а'.repeat(200))).toHaveLength(120);
  });

  it('учитывает свой лимит', () => {
    expect(sanitizeLine('abcdefgh', 5)).toBe('abcde');
  });
});

describe('sanitizeText', () => {
  it('сохраняет переносы строк', () => {
    expect(sanitizeText('a\nb')).toBe('a\nb');
  });

  it('сохраняет табуляцию', () => {
    expect(sanitizeText('a\tb')).toBe('a\tb');
  });

  it.each([
    ['a\u0000b', 'ab'],
    ['a\rb', 'ab'],
    ['<script>', 'script'],
    ['1 > 0', '1  0']
  ])('sanitizeText(%p) = %p', (value, expected) => {
    expect(sanitizeText(value)).toBe(expected);
  });

  it('по умолчанию ограничивает 2000 символами', () => {
    expect(sanitizeText('а'.repeat(2500))).toHaveLength(2000);
  });

  it('учитывает свой лимит', () => {
    expect(sanitizeText('abcdef', 3)).toBe('abc');
  });
});

describe('sanitizeInteger', () => {
  it.each([
    ['123', '123'],
    ['12ab3', '123'],
    ['', ''],
    ['abc', ''],
    ['-5', '5'],
    ['1.5', '15'],
    ['1 000', '1000'],
    ['1234567890123', '123456789']
  ])('sanitizeInteger(%p) = %p', (value, expected) => {
    expect(sanitizeInteger(value)).toBe(expected);
  });

  it('учитывает свой лимит', () => {
    expect(sanitizeInteger('12345', 3)).toBe('123');
  });
});

describe('sanitizeMoney', () => {
  it.each([
    ['100', '100'],
    ['12,5', '12.5'],
    ['12.345', '12.34'],
    ['12.3.4', '12.34'],
    ['12,5,6', '12.56'],
    ['abc', ''],
    ['1a2', '12'],
    ['12.', '12.'],
    ['.5', '.5'],
    ['1234567890', '123456789'],
    ['1234567890.123', '123456789.12'],
    ['', '']
  ])('sanitizeMoney(%p) = %p', (value, expected) => {
    expect(sanitizeMoney(value)).toBe(expected);
  });
});

describe('validateName', () => {
  it.each([
    ['Иван'],
    ['Ян'],
    [' Иван '],
    ['Анна-Мария'],
    ['а'.repeat(100)]
  ])('принимает %p', (value) => {
    expect(validateName(value)).toBe('');
  });

  it.each([[''], ['   ']])('требует имя для %p', (value) => {
    expect(validateName(value)).toBe('Введите имя.');
  });

  it('необязательное пустое имя допустимо', () => {
    expect(validateName('', { required: false })).toBe('');
  });

  it('слишком короткое имя', () => {
    expect(validateName('А')).toBe('Имя слишком короткое.');
  });

  it('слишком длинное имя', () => {
    expect(validateName('а'.repeat(101))).toBe(
      'Имя не должно превышать 100 символов.'
    );
  });

  it.each([['Иван1'], ['Ив@н'], ['12']])('недопустимые символы: %p', (value) => {
    expect(validateName(value)).toBe(
      'Имя может содержать только буквы, пробелы, дефис и апостроф.'
    );
  });
});

describe('validateEmail', () => {
  it.each([['a@b.ru'], [' a@b.ru '], ['user.name+tag@mail.example.com']])(
    'принимает %p',
    (value) => {
      expect(validateEmail(value)).toBe('');
    }
  );

  it('пустая почта необязательна по умолчанию', () => {
    expect(validateEmail('')).toBe('');
  });

  it('пустая почта при required', () => {
    expect(validateEmail('', { required: true })).toBe(
      'Введите электронную почту.'
    );
  });

  it.each([
    ['abc'],
    ['a@b'],
    ['a..b@c.ru'],
    ['@b.ru'],
    ['a'.repeat(65) + '@b.ru'],
    ['a'.repeat(60) + '@' + 'b'.repeat(200) + '.ru']
  ])('отклоняет %#', (value) => {
    expect(validateEmail(value)).toBe(
      'Введите корректный адрес электронной почты.'
    );
  });

  it('локальная часть ровно 64 символа допустима', () => {
    expect(validateEmail('a'.repeat(64) + '@b.ru')).toBe('');
  });
});

describe('validatePhone', () => {
  it('принимает корректный номер', () => {
    expect(validatePhone('+79991234567')).toBe('');
  });

  it.each([[''], ['89991234567'], ['+7999'], ['+7999123456789'], ['abc']])(
    'отклоняет %p',
    (value) => {
      expect(validatePhone(value)).toBe(
        'Введите номер в формате +79991234567.'
      );
    }
  );
});

describe('sanitizeUrl', () => {
  it.each([
    ['https://a.ru/x.png', 'https://a.ru/x.png'],
    ['http://a .ru', 'http://a.ru'],
    ['<script>', 'script'],
    ['a"b\'c`d', 'abcd'],
    ['a\nb', 'ab'],
    ['', '']
  ])('sanitizeUrl(%p) = %p', (value, expected) => {
    expect(sanitizeUrl(value)).toBe(expected);
  });

  it('обрезает до 500 символов', () => {
    expect(sanitizeUrl('a'.repeat(600))).toHaveLength(500);
  });
});

describe('validateUrl', () => {
  it.each([
    ['/images/a.jpg'],
    ['/'],
    ['https://example.com/a.png'],
    ['http://x.ru']
  ])('принимает %s', (value) => {
    expect(validateUrl(value)).toBe(true);
  });

  it.each([
    ['//evil.com'],
    ['ftp://x.ru'],
    ['javascript:alert(1)'],
    ['data:text/html,x'],
    ['not a url'],
    ['']
  ])('отклоняет %p', (value) => {
    expect(validateUrl(value)).toBe(false);
  });
});