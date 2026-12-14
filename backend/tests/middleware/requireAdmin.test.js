import { describe, expect, it, vi } from 'vitest';

import { AuthError, NotAllowedError } from '../../errors.js';
import requireAdmin from '../../middleware/requireAdmin.js';

describe('requireAdmin', () => {
  it('без пользователя бросает AuthError', () => {
    const next = vi.fn();

    expect(() => requireAdmin({}, {}, next)).toThrow(AuthError);
    expect(next).not.toHaveBeenCalled();
  });

  it.each(['user', 'manager', 'ADMIN', '', undefined])(
    'роль %j не допускается',
    (role) => {
      const next = vi.fn();

      expect(() => requireAdmin({ user: { role } }, {}, next)).toThrow(
        NotAllowedError
      );
      expect(next).not.toHaveBeenCalled();
    }
  );

  it('сообщение об отказе объясняет причину', () => {
    expect(() =>
      requireAdmin({ user: { role: 'user' } }, {}, vi.fn())
    ).toThrow('Доступ разрешён только администратору.');
  });

  it('администратора пропускает дальше', () => {
    const next = vi.fn(() => 'passed');

    const result = requireAdmin({ user: { role: 'admin' } }, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(result).toBe('passed');
  });
});