import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Gallery from '../../src/components/Gallery';

const photos = ['/a.jpg', '/b.jpg', '/c.jpg'];

const mainSrc = (container) =>
  container.querySelector('.ct-gallery-main img').getAttribute('src');

describe('Gallery: без фото', () => {
  it('рисует пустую область', () => {
    const { container } = render(<Gallery photos={[]} alt="Отель" />);

    expect(container.firstChild).toHaveClass('ct-gallery-main');
    expect(container.querySelector('img')).toBeNull();
  });

  it('не рисует кнопки', () => {
    render(<Gallery photos={[]} alt="Отель" />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('Gallery: одно фото', () => {
  it('показывает фото без миниатюр', () => {
    const { container } = render(<Gallery photos={['/a.jpg']} alt="Отель" />);

    expect(mainSrc(container)).toBe('/a.jpg');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(container.querySelector('.ct-gallery-thumbs')).toBeNull();
  });

  it('передаёт alt в основное фото', () => {
    render(<Gallery photos={['/a.jpg']} alt="Отель Рома" />);

    expect(screen.getByAltText('Отель Рома')).toBeInTheDocument();
  });
});

describe('Gallery: несколько фото', () => {
  it('показывает первое фото по умолчанию', () => {
    const { container } = render(<Gallery photos={photos} alt="Отель" />);

    expect(mainSrc(container)).toBe('/a.jpg');
  });

  it('рисует миниатюру для каждого фото', () => {
    render(<Gallery photos={photos} alt="Отель" />);

    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it.each([1, 2, 3])('миниатюра имеет подпись «Фото %i»', (number) => {
    render(<Gallery photos={photos} alt="Отель" />);

    expect(
      screen.getByRole('button', { name: `Фото ${number}` })
    ).toBeInTheDocument();
  });

  it('первая миниатюра активна', () => {
    render(<Gallery photos={photos} alt="Отель" />);

    expect(screen.getByRole('button', { name: 'Фото 1' })).toHaveClass(
      'ct-gallery-thumb-active'
    );
    expect(screen.getByRole('button', { name: 'Фото 2' })).not.toHaveClass(
      'ct-gallery-thumb-active'
    );
  });

  it('миниатюры ленивые и без alt', () => {
    const { container } = render(<Gallery photos={photos} alt="Отель" />);

    container.querySelectorAll('.ct-gallery-thumb img').forEach((img) => {
      expect(img).toHaveAttribute('alt', '');
      expect(img).toHaveAttribute('loading', 'lazy');
    });
  });

  it('кнопки имеют тип button', () => {
    render(<Gallery photos={photos} alt="Отель" />);

    screen.getAllByRole('button').forEach((button) => {
      expect(button).toHaveAttribute('type', 'button');
    });
  });

  it.each([
    [1, '/b.jpg'],
    [2, '/c.jpg'],
    [0, '/a.jpg']
  ])('клик по миниатюре %i открывает %s', async (index, src) => {
    const user = userEvent.setup();

    const { container } = render(<Gallery photos={photos} alt="Отель" />);

    await user.click(screen.getByRole('button', { name: `Фото ${index + 1}` }));

    expect(mainSrc(container)).toBe(src);
    expect(
      screen.getByRole('button', { name: `Фото ${index + 1}` })
    ).toHaveClass('ct-gallery-thumb-active');
  });

  it('при смене фото предыдущая миниатюра перестаёт быть активной', async () => {
    const user = userEvent.setup();

    render(<Gallery photos={photos} alt="Отель" />);

    await user.click(screen.getByRole('button', { name: 'Фото 2' }));

    expect(screen.getByRole('button', { name: 'Фото 1' })).not.toHaveClass(
      'ct-gallery-thumb-active'
    );
  });

  it('при сокращении списка показывает последнее фото', async () => {
    const user = userEvent.setup();

    const { container, rerender } = render(
      <Gallery photos={photos} alt="Отель" />
    );

    await user.click(screen.getByRole('button', { name: 'Фото 3' }));

    rerender(<Gallery photos={['/a.jpg', '/b.jpg']} alt="Отель" />);

    expect(mainSrc(container)).toBe('/b.jpg');
  });
});