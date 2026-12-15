import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteReview, postReview } from '../../src/api/catalog';
import ReviewsBlock from '../../src/components/ReviewsBlock';
import { useAuth } from '../../src/store/useAuth';

vi.mock('../../src/api/catalog', () => ({
  postReview: vi.fn(),
  deleteReview: vi.fn()
}));

vi.mock('../../src/store/useAuth', () => ({ useAuth: vi.fn() }));

const reviews = [
  {
    reviewId: 1,
    authorName: 'Анна',
    rating: 5,
    body: 'Отлично!',
    createdAt: '2026-12-01T10:00:00Z'
  },
  {
    reviewId: 2,
    authorName: 'Борис',
    rating: 4,
    body: 'Хорошо.',
    createdAt: '2026-11-15T10:00:00Z'
  },
  {
    reviewId: 3,
    authorName: 'Вера',
    rating: 5,
    body: 'Супер.',
    createdAt: '2026-10-20T10:00:00Z'
  }
];

const stats = { count: 3, average: 4.7 };

let onChanged;

function setAuth(value) {
  useAuth.mockReturnValue({
    accessToken: 'tok',
    isAuthenticated: true,
    user: { role: 'user' },
    ...value
  });
}

function renderBlock(props = {}) {
  return render(
    <MemoryRouter>
      <ReviewsBlock
        type="hotel"
        id={5}
        stats={stats}
        reviews={reviews}
        onChanged={onChanged}
        {...props}
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  postReview.mockReset();
  deleteReview.mockReset();
  onChanged = vi.fn().mockResolvedValue(undefined);
  setAuth({});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ReviewsBlock: сводка', () => {
  it('показывает заголовок «Отзывы»', () => {
    renderBlock();

    expect(
      screen.getByRole('heading', { level: 3, name: 'Отзывы' })
    ).toBeInTheDocument();
  });

  it('hideTitle скрывает заголовок', () => {
    renderBlock({ hideTitle: true });

    expect(screen.queryByRole('heading', { level: 3, name: 'Отзывы' })).toBeNull();
  });

  it('показывает среднюю оценку и число отзывов', () => {
    const { container } = renderBlock();

    expect(container.querySelector('.ct-rv-score strong').textContent).toBe('4.7');
    expect(
      container.querySelector('.ct-rv-score > span:last-child').textContent
    ).toBe('3 отзыва');
  });

  it('показывает распределение оценок', () => {
    renderBlock();

    const list = screen.getByRole('list', { name: 'Распределение оценок' });
    const rows = within(list).getAllByRole('listitem');

    expect(rows).toHaveLength(5);
    expect(rows[0].textContent).toContain('5 ★');
    expect(rows[0].querySelector('.ct-rv-bar-count').textContent).toBe('2');
    expect(rows[1].querySelector('.ct-rv-bar-count').textContent).toBe('1');
    expect(rows[4].querySelector('.ct-rv-bar-count').textContent).toBe('0');
  });

  it('ширина полосок пропорциональна числу отзывов', () => {
    renderBlock();

    const bars = screen
      .getByRole('list', { name: 'Распределение оценок' })
      .querySelectorAll('.ct-rv-bar span');

    expect(parseFloat(bars[0].style.width)).toBeCloseTo(66.67, 1);
    expect(parseFloat(bars[1].style.width)).toBeCloseTo(33.33, 1);
    expect(parseFloat(bars[2].style.width)).toBe(0);
  });

  it('без отзывов показывает приглашение', () => {
    renderBlock({ stats: { count: 0, average: 0 }, reviews: [] });

    expect(
      screen.getByText(/Отзывов пока нет\. Станьте первым/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Распределение оценок' })).toBeNull();
  });
});

describe('ReviewsBlock: список отзывов', () => {
  it('показывает авторов и тексты', () => {
    renderBlock();

    expect(screen.getByText('Анна')).toBeInTheDocument();
    expect(screen.getByText('Отлично!')).toBeInTheDocument();
    expect(screen.getByText('Борис')).toBeInTheDocument();
    expect(screen.getByText('Вера')).toBeInTheDocument();
  });

  it('показывает дату по-русски', () => {
    renderBlock();

    expect(screen.getByText(/1\sдекабря\s2026/)).toBeInTheDocument();
  });

  it('некорректная дата показывается пустой', () => {
    const { container } = renderBlock({
      reviews: [{ ...reviews[0], createdAt: 'не дата' }],
      stats: { count: 1, average: 5 }
    });

    expect(container.querySelector('.ct-rv-date').textContent).toBe('');
  });

  it('аватар содержит первую букву имени', () => {
    const { container } = renderBlock();

    expect(container.querySelector('.ct-rv-avatar').textContent).toBe('А');
  });

  it.each([[''], ['   '], [null], [undefined]])(
    'для имени %p аватар показывает «?»',
    (authorName) => {
      const { container } = renderBlock({
        reviews: [{ ...reviews[0], authorName }],
        stats: { count: 1, average: 5 }
      });

      expect(container.querySelector('.ct-rv-avatar').textContent).toBe('?');
    }
  );

  it('строчная первая буква становится заглавной', () => {
    const { container } = renderBlock({
      reviews: [{ ...reviews[0], authorName: 'иван' }],
      stats: { count: 1, average: 5 }
    });

    expect(container.querySelector('.ct-rv-avatar').textContent).toBe('И');
  });

  it('без отзывов список не рисуется', () => {
    const { container } = renderBlock({ reviews: [], stats: { count: 0, average: 0 } });

    expect(container.querySelector('.ct-rv-list')).toBeNull();
  });
});

describe('ReviewsBlock: удаление', () => {
  it('обычный пользователь не видит кнопку удаления', () => {
    renderBlock();

    expect(screen.queryByRole('button', { name: 'Удалить отзыв' })).toBeNull();
  });

  it('гость не видит кнопку удаления', () => {
    setAuth({ isAuthenticated: false, user: null });

    renderBlock();

    expect(screen.queryByRole('button', { name: 'Удалить отзыв' })).toBeNull();
  });

  it('администратор видит кнопку у каждого отзыва', () => {
    setAuth({ user: { role: 'admin' } });

    renderBlock();

    expect(screen.getAllByRole('button', { name: 'Удалить отзыв' })).toHaveLength(3);
  });

  it('без подтверждения отзыв не удаляется', async () => {
    const user = userEvent.setup();

    setAuth({ user: { role: 'admin' } });
    window.confirm.mockReturnValue(false);

    renderBlock();

    await user.click(screen.getAllByRole('button', { name: 'Удалить отзыв' })[0]);

    expect(deleteReview).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('после подтверждения удаляет и обновляет данные', async () => {
    const user = userEvent.setup();

    setAuth({ user: { role: 'admin' } });
    deleteReview.mockResolvedValue({});

    renderBlock();

    await user.click(screen.getAllByRole('button', { name: 'Удалить отзыв' })[1]);

    expect(window.confirm).toHaveBeenCalledWith('Удалить этот отзыв?');
    expect(deleteReview).toHaveBeenCalledWith({ token: 'tok', reviewId: 2 });
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('при ошибке удаления показывает сообщение', async () => {
    const user = userEvent.setup();

    setAuth({ user: { role: 'admin' } });
    deleteReview.mockRejectedValue(new Error('Нет прав'));

    renderBlock();

    await user.click(screen.getAllByRole('button', { name: 'Удалить отзыв' })[0]);

    expect(await screen.findByRole('alert')).toHaveTextContent('Нет прав');
    expect(onChanged).not.toHaveBeenCalled();
  });
});

describe('ReviewsBlock: гость', () => {
  it('вместо формы предлагает войти', () => {
    setAuth({ isAuthenticated: false, user: null });

    renderBlock();

    expect(screen.getByRole('link', { name: 'Войдите' })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(screen.queryByText('Оставить отзыв')).toBeNull();
  });
});

describe('ReviewsBlock: форма отзыва', () => {
  const longText = 'Прекрасный отель, всё понравилось';

  it('показывает форму для вошедшего', () => {
    renderBlock();

    expect(
      screen.getByRole('heading', { level: 4, name: 'Оставить отзыв' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Опубликовать' })).toBeInTheDocument();
  });

  it('поле ограничено 1000 символами', () => {
    renderBlock();

    expect(screen.getByPlaceholderText(/Расскажите о впечатлениях/)).toHaveAttribute(
      'maxlength',
      '1000'
    );
  });

  it('без оценки показывает ошибку', async () => {
    const user = userEvent.setup();

    renderBlock();

    await user.type(screen.getByPlaceholderText(/Расскажите/), longText);
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Поставьте оценку от 1 до 5.'
    );
    expect(postReview).not.toHaveBeenCalled();
  });

  it.each([[''], ['коротко'], ['         ']])(
    'текст %p слишком короткий',
    async (text) => {
      const user = userEvent.setup();

      renderBlock();

      await user.click(screen.getByRole('radio', { name: '4 из 5' }));

      if (text) {
        await user.type(screen.getByPlaceholderText(/Расскажите/), text);
      }

      await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Напишите отзыв не короче 10 символов.'
      );
      expect(postReview).not.toHaveBeenCalled();
    }
  );

  it('убирает из текста угловые скобки', () => {
    renderBlock();

    const field = screen.getByPlaceholderText(/Расскажите/);

    fireEvent.change(field, { target: { value: '<b>текст</b>' } });

    expect(field).toHaveValue('bтекст/b');
  });

  it('публикует отзыв и очищает форму', async () => {
    const user = userEvent.setup();

    postReview.mockResolvedValue({});

    renderBlock();

    await user.click(screen.getByRole('radio', { name: '5 из 5' }));
    await user.type(screen.getByPlaceholderText(/Расскажите/), `  ${longText}  `);
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

    expect(postReview).toHaveBeenCalledWith({
      token: 'tok',
      type: 'hotel',
      id: 5,
      rating: 5,
      text: longText
    });
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Спасибо! Ваш отзыв опубликован.'
    );
    expect(screen.getByPlaceholderText(/Расскажите/)).toHaveValue('');
    expect(screen.getByRole('radio', { name: '5 из 5' })).toHaveAttribute(
      'aria-checked',
      'false'
    );
  });

  it('при ошибке сервера показывает её и сохраняет введённое', async () => {
    const user = userEvent.setup();

    postReview.mockRejectedValue(new Error('Вы уже оставляли отзыв'));

    renderBlock();

    await user.click(screen.getByRole('radio', { name: '3 из 5' }));
    await user.type(screen.getByPlaceholderText(/Расскажите/), longText);
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Вы уже оставляли отзыв'
    );
    expect(screen.getByPlaceholderText(/Расскажите/)).toHaveValue(longText);
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('во время отправки блокирует форму', async () => {
    const user = userEvent.setup();

    let finish;

    postReview.mockReturnValue(new Promise((resolve) => (finish = resolve)));

    renderBlock();

    await user.click(screen.getByRole('radio', { name: '4 из 5' }));
    await user.type(screen.getByPlaceholderText(/Расскажите/), longText);
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

    const button = await screen.findByRole('button', { name: 'Отправляем...' });

    expect(button).toBeDisabled();
    expect(screen.getByPlaceholderText(/Расскажите/)).toBeDisabled();

    finish({});

    expect(
      await screen.findByRole('button', { name: 'Опубликовать' })
    ).toBeEnabled();
  });
});