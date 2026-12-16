import { screen } from '@testing-library/react';

export async function choose(user, trigger, value) {
  await user.click(trigger);

  const list = await screen.findByRole('listbox');

  const option = Array.from(list.querySelectorAll('[role="option"]')).find(
    (element) => element.dataset.value === String(value)
  );

  if (!option) {
    throw new Error(`В списке нет значения «${value}»`);
  }

  await user.click(option);
}

export async function pickDate(user, trigger, value) {
  await user.click(trigger);

  const dialog = await screen.findByRole('dialog', { name: 'Выбор даты' });

  for (let step = 0; step < 36; step += 1) {
    const day = dialog.querySelector(`[data-date="${value}"]`);

    if (day) {
      await user.click(day);

      return;
    }

    const shown = dialog.querySelector('[data-date]')?.dataset.date ?? '';
    const goForward = value.slice(0, 7) > shown.slice(0, 7);

    await user.click(
      screen.getByRole('button', {
        name: goForward ? 'Следующий месяц' : 'Предыдущий месяц'
      })
    );
  }

  throw new Error(`Дата ${value} недоступна в календаре`);
}