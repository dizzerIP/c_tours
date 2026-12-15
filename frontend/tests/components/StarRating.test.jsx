import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import StarRating from '../../src/components/StarRating';

const filled = (container) =>
  container.querySelectorAll('.ct-star-on').length;

describe('StarRating: режим отображения', () => {
  it('имеет роль img и подпись с оценкой', () => {
    render(<StarRating value={4} />);

    expect(screen.getByRole('img', { name: 'Оценка 4 из 5' })).toBeInTheDocument();
  });

  it('по умолчанию показывает оценку 0', () => {
    const { container } = render(<StarRating />);

    expect(screen.getByRole('img', { name: 'Оценка 0 из 5' })).toBeInTheDocument();
    expect(filled(container)).toBe(0);
  });

  it('всегда рисует пять звёзд', () => {
    const { container } = render(<StarRating value={2} />);

    expect(container.querySelectorAll('.ct-star')).toHaveLength(5);
    expect(container.textContent).toBe('★★★★★');
  });

  it.each([
    [0, 0],
    [1, 1],
    [2.4, 2],
    [2.5, 3],
    [3.5, 4],
    [4.9, 5],
    [5, 5]
  ])('value %s закрашивает %i звёзд', (value, expected) => {
    const { container } = render(<StarRating value={value} />);

    expect(filled(container)).toBe(expected);
  });

  it('скрывает отдельные звёзды от скринридера', () => {
    const { container } = render(<StarRating value={3} />);

    container.querySelectorAll('.ct-star').forEach((star) => {
      expect(star).toHaveAttribute('aria-hidden', 'true');
    });
  });

  it('не содержит кнопок', () => {
    render(<StarRating value={3} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('не имеет класса режима ввода', () => {
    const { container } = render(<StarRating value={3} />);

    expect(container.firstChild).not.toHaveClass('ct-stars-input');
  });
});

describe('StarRating: режим ввода', () => {
  it('имеет роль radiogroup с подписью', () => {
    render(<StarRating value={0} onChange={() => {}} />);

    expect(
      screen.getByRole('radiogroup', { name: 'Ваша оценка' })
    ).toBeInTheDocument();
  });

  it('рисует пять переключателей', () => {
    render(<StarRating value={0} onChange={() => {}} />);

    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('не содержит роли img', () => {
    render(<StarRating value={2} onChange={() => {}} />);

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('имеет класс режима ввода', () => {
    const { container } = render(<StarRating value={2} onChange={() => {}} />);

    expect(container.firstChild).toHaveClass('ct-stars-input');
  });

  it.each([1, 2, 3, 4, 5])('подписывает кнопку «%i из 5»', (star) => {
    render(<StarRating value={0} onChange={() => {}} />);

    expect(
      screen.getByRole('radio', { name: `${star} из 5` })
    ).toBeInTheDocument();
  });

  it('отмечает выбранную звезду', () => {
    render(<StarRating value={3} onChange={() => {}} />);

    expect(screen.getByRole('radio', { name: '3 из 5' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    expect(screen.getByRole('radio', { name: '2 из 5' })).toHaveAttribute(
      'aria-checked',
      'false'
    );
    expect(screen.getByRole('radio', { name: '4 из 5' })).toHaveAttribute(
      'aria-checked',
      'false'
    );
  });

  it('закрашивает звёзды до выбранной включительно', () => {
    const { container } = render(<StarRating value={4} onChange={() => {}} />);

    expect(filled(container)).toBe(4);
  });

  it('без значения ничего не закрашено и не выбрано', () => {
    const { container } = render(<StarRating onChange={() => {}} />);

    expect(filled(container)).toBe(0);

    screen.getAllByRole('radio').forEach((radio) => {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    });
  });

  it('кнопки имеют тип button', () => {
    render(<StarRating value={0} onChange={() => {}} />);

    screen.getAllByRole('radio').forEach((radio) => {
      expect(radio).toHaveAttribute('type', 'button');
    });
  });

  it.each([1, 2, 3, 4, 5])('клик по звезде %i вызывает onChange(%i)', async (star) => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<StarRating value={0} onChange={onChange} />);

    await user.click(screen.getByRole('radio', { name: `${star} из 5` }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(star);
  });

  it('повторный клик по выбранной звезде тоже вызывает onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<StarRating value={3} onChange={onChange} />);

    await user.click(screen.getByRole('radio', { name: '3 из 5' }));

    expect(onChange).toHaveBeenCalledWith(3);
  });
});