import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BookingDialog from '../../src/components/BookingDialog';

let onClose;
let onSubmit;

function renderDialog(props = {}) {
  return render(
    <BookingDialog
      total={180000}
      defaultName="Иван Петров"
      defaultPhone="+79991234567"
      isSaving={false}
      error=""
      onClose={onClose}
      onSubmit={onSubmit}
      {...props}
    />
  );
}

const nameField = () => screen.getByLabelText('Имя');
const phoneField = () => screen.getByLabelText('Телефон');
const commentField = () => screen.getByLabelText('Комментарий');
const submit = () => screen.getByRole('button', { name: /Отправить заявку|Отправляем/ });

beforeEach(() => {
  onClose = vi.fn();
  onSubmit = vi.fn();
});

describe('BookingDialog: отображение', () => {
  it('является модальным окном с заголовком', () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'Оформить заявку' });

    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('показывает стоимость тура', () => {
    const { container } = renderDialog();

    expect(container.querySelector('strong').textContent).toMatch(/180\s000\s₽/);
  });

  it('подставляет имя и телефон по умолчанию', () => {
    renderDialog();

    expect(nameField()).toHaveValue('Иван Петров');
    expect(phoneField()).toHaveValue('+79991234567');
    expect(commentField()).toHaveValue('');
  });

  it('очищает имя по умолчанию от лишних символов', () => {
    renderDialog({ defaultName: 'Иван1' });

    expect(nameField()).toHaveValue('Иван');
  });

  it('без данных по умолчанию телефон начинается с +7', () => {
    renderDialog({ defaultName: undefined, defaultPhone: undefined });

    expect(nameField()).toHaveValue('');
    expect(phoneField()).toHaveValue('+7');
  });

  it('ограничивает длину полей', () => {
    renderDialog();

    expect(nameField()).toHaveAttribute('maxlength', '100');
    expect(phoneField()).toHaveAttribute('maxlength', '12');
    expect(commentField()).toHaveAttribute('maxlength', '500');
  });
});

describe('BookingDialog: ввод', () => {
  it('убирает из имени недопустимые символы', () => {
    renderDialog();

    fireEvent.change(nameField(), { target: { value: 'Пётр1@' } });

    expect(nameField()).toHaveValue('Пётр');
  });

  it('приводит телефон к формату +7', () => {
    renderDialog();

    fireEvent.change(phoneField(), { target: { value: '8 (999) 111-22-33' } });

    expect(phoneField()).toHaveValue('+79991112233');
  });

  it('убирает угловые скобки из комментария', () => {
    renderDialog();

    fireEvent.change(commentField(), { target: { value: '<b>текст</b>' } });

    expect(commentField()).toHaveValue('bтекст/b');
  });
});

describe('BookingDialog: отправка', () => {
  it('отправляет обрезанные данные', async () => {
    const user = userEvent.setup();

    renderDialog();

    fireEvent.change(nameField(), { target: { value: 'Пётр Сидоров ' } });
    fireEvent.change(commentField(), { target: { value: '  Позвоните после 18:00  ' } });

    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Пётр Сидоров',
      phone: '+79991234567',
      comment: 'Позвоните после 18:00'
    });
  });

  it('пустой комментарий допустим', async () => {
    const user = userEvent.setup();

    renderDialog();

    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ comment: '' }));
  });

  it.each([
    ['', 'Введите имя.'],
    ['А', 'Имя слишком короткое.']
  ])('имя %p даёт ошибку «%s»', async (value, text) => {
    const user = userEvent.setup();

    renderDialog();

    fireEvent.change(nameField(), { target: { value } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('неполный телефон даёт ошибку', async () => {
    const user = userEvent.setup();

    renderDialog();

    fireEvent.change(phoneField(), { target: { value: '+7999' } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Введите номер в формате +79991234567.'
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('локальная ошибка снимается после исправления', async () => {
    const user = userEvent.setup();

    renderDialog();

    fireEvent.change(nameField(), { target: { value: '' } });
    await user.click(submit());

    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(nameField(), { target: { value: 'Иван' } });
    await user.click(submit());

    expect(screen.queryByRole('alert')).toBeNull();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('показывает ошибку сервера из свойств', () => {
    renderDialog({ error: 'Тур недоступен' });

    expect(screen.getByRole('alert')).toHaveTextContent('Тур недоступен');
  });

  it('локальная ошибка важнее ошибки сервера', async () => {
    const user = userEvent.setup();

    renderDialog({ error: 'Ошибка сервера' });

    fireEvent.change(nameField(), { target: { value: '' } });

    await user.click(submit());

    expect(screen.getByRole('alert')).toHaveTextContent('Введите имя.');
  });
});

describe('BookingDialog: управление', () => {
  it('«Отмена» вызывает onClose', async () => {
    const user = userEvent.setup();

    renderDialog();

    await user.click(screen.getByRole('button', { name: 'Отмена' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('во время сохранения поля и кнопки заблокированы', () => {
    renderDialog({ isSaving: true });

    expect(nameField()).toBeDisabled();
    expect(phoneField()).toBeDisabled();
    expect(commentField()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отмена' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отправляем...' })).toBeDisabled();
  });
});