import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import LogoutButton from '../../src/components/LogoutButton';

describe('LogoutButton', () => {
  it('показывает кнопку «Выйти»', () => {
    render(<LogoutButton onConfirm={() => {}} />);

    expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
  });

  it('вначале окно подтверждения закрыто', () => {
    render(<LogoutButton onConfirm={() => {}} />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('по клику открывает окно подтверждения', async () => {
    const user = userEvent.setup();

    render(<LogoutButton onConfirm={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(
      screen.getByRole('dialog', { name: 'Выйти из аккаунта?' })
    ).toBeInTheDocument();
  });

  it('окно помечено как модальное', async () => {
    const user = userEvent.setup();

    render(<LogoutButton onConfirm={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });

  it('показывает пояснение в окне', async () => {
    const user = userEvent.setup();

    render(<LogoutButton onConfirm={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(screen.getByText(/нужно будет снова войти/)).toBeInTheDocument();
  });

  it('«Остаться» закрывает окно и не вызывает onConfirm', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(<LogoutButton onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    await user.click(screen.getByRole('button', { name: 'Остаться' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('«Да, выйти» закрывает окно и вызывает onConfirm один раз', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(<LogoutButton onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    await user.click(screen.getByRole('button', { name: 'Да, выйти' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('до подтверждения onConfirm не вызывается', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(<LogoutButton onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('окно можно открыть повторно после отмены', async () => {
    const user = userEvent.setup();

    render(<LogoutButton onConfirm={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    await user.click(screen.getByRole('button', { name: 'Остаться' }));
    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('кнопки в окне имеют тип button', async () => {
    const user = userEvent.setup();

    render(<LogoutButton onConfirm={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(screen.getByRole('button', { name: 'Остаться' })).toHaveAttribute(
      'type',
      'button'
    );
    expect(screen.getByRole('button', { name: 'Да, выйти' })).toHaveAttribute(
      'type',
      'button'
    );
  });
});