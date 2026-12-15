import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CoverImage from '../../src/components/CoverImage';

describe('CoverImage', () => {
  it('рисует обёртку ct-cover', () => {
    const { container } = render(<CoverImage />);

    expect(container.firstChild).toHaveClass('ct-cover');
  });

  it('без src не рисует картинку', () => {
    const { container } = render(<CoverImage />);

    expect(container.querySelector('img')).toBeNull();
  });

  it('с пустым src не рисует картинку', () => {
    const { container } = render(<CoverImage src="" />);

    expect(container.querySelector('img')).toBeNull();
  });

  it('с src рисует картинку', () => {
    const { container } = render(<CoverImage src="/a.jpg" />);

    expect(container.querySelector('img')).toHaveAttribute('src', '/a.jpg');
  });

  it('включает ленивую загрузку', () => {
    const { container } = render(<CoverImage src="/a.jpg" />);

    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  });

  it('по умолчанию alt пустой', () => {
    const { container } = render(<CoverImage src="/a.jpg" />);

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('передаёт alt', () => {
    render(<CoverImage src="/a.jpg" alt="Пляж" />);

    expect(screen.getByAltText('Пляж')).toBeInTheDocument();
  });

  it('убирает картинку при ошибке загрузки', () => {
    const { container } = render(<CoverImage src="/broken.jpg" />);

    fireEvent.error(container.querySelector('img'));

    expect(container.querySelector('img')).toBeNull();
  });

  it('выводит дочерние элементы', () => {
    render(
      <CoverImage src="/a.jpg">
        <span>бейдж</span>
      </CoverImage>
    );

    expect(screen.getByText('бейдж')).toBeInTheDocument();
  });

  it('выводит дочерние элементы без картинки', () => {
    render(
      <CoverImage>
        <span>бейдж</span>
      </CoverImage>
    );

    expect(screen.getByText('бейдж')).toBeInTheDocument();
  });

  it('сохраняет дочерние элементы после ошибки картинки', () => {
    const { container } = render(
      <CoverImage src="/broken.jpg">
        <span>бейдж</span>
      </CoverImage>
    );

    fireEvent.error(container.querySelector('img'));

    expect(screen.getByText('бейдж')).toBeInTheDocument();
  });
});