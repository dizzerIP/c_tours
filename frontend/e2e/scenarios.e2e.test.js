import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import selenium from 'selenium-webdriver';

import {
  buildTour,
  click,
  submit,
  typeInto,
  typePhone,
  waitCss,
  waitText
} from './actions.js';
import { createTarget } from './targets.js';

const { By, until } = selenium;

const ADMIN = '+79607844302';
const NEW_USER = '+79991112233';

const setups = [
  ['web', 47101],
  ['mobile', 47102],
  ...(process.env.E2E_DESKTOP === '0' ? [] : [['desktop', 47001]])
];

describe.each(setups)('E2E сценарии [%s]', (name, port) => {
  let target;
  let driver;
  let adminCode = '';

  beforeAll(async () => {
    target = await createTarget(name, port);
    driver = target.driver;
  }, 120000);

  afterAll(async () => {
    await target?.stop();
  }, 60000);

  it('гость видит отказ на странице справочника', async () => {
    await driver.get(`${target.origin}/admin/events`);

    expect(await waitText(driver, 'Доступ запрещён')).toBeTruthy();
  });

  it('гость при оформлении заявки попадает на страницу входа', async () => {
    await buildTour(driver, target);

    const button = await driver.findElement(
      By.xpath('//button[normalize-space()="Оформить заявку"]')
    );

    await click(driver, button);
    await driver.wait(until.urlContains('/login'), 10000);
  });

  it('кнопка «Войти» недоступна, пока код короче 6 цифр', async () => {
    await driver.get(`${target.origin}/login`);

    await typePhone(await waitCss(driver, '#auth-phone'), ADMIN);
    target.forgetCode(ADMIN);
    await submit(driver);

    adminCode = await target.getCode(ADMIN);

    await typeInto(await waitCss(driver, '#auth-code'), '123');

    const button = await driver.findElement(By.css('form button[type="submit"]'));

    expect(await button.isEnabled()).toBe(false);
  });

  it('неверный код показывает ошибку и не пускает', async () => {
    await typeInto(await waitCss(driver, '#auth-code'), '000000');
    await submit(driver);

    expect(await waitCss(driver, '[role="alert"]')).toBeTruthy();
    expect(await driver.getCurrentUrl()).not.toContain('/profile');
  });

  it('администратор входит по коду и попадает в профиль', async () => {
    await typeInto(await waitCss(driver, '#auth-code'), adminCode);
    await submit(driver);

    await driver.wait(until.urlContains('/profile'), 15000);
  });

  it('администратор открывает справочник событий', async () => {
    await driver.get(`${target.origin}/admin/events`);

    expect(await waitCss(driver, '.ct-admin-layout')).toBeTruthy();
    expect(await driver.getPageSource()).not.toContain('Доступ запрещён');
  });

  it('администратор открывает список заявок', async () => {
    await driver.get(`${target.origin}/admin/requests`);
    await waitCss(driver, 'h1');

    expect(await driver.getPageSource()).not.toContain('Доступ запрещён');
  });

  it('администратор собирает тур и отправляет заявку', async () => {
    await buildTour(driver, target);

    const open = await driver.findElement(
      By.xpath('//aside//button[normalize-space()="Оформить заявку"]')
    );

    await click(driver, open);

    const send = await driver.wait(
      until.elementLocated(By.xpath('//button[normalize-space()="Отправить заявку"]')),
      10000
    );

    await click(driver, send);

    expect(await waitText(driver, 'Заявка отправлена')).toBeTruthy();
  });

  it('новый пользователь регистрируется по коду', async () => {
    await driver.sendDevToolsCommand('Network.clearBrowserCookies', {});
    await driver.get(`${target.origin}/register`);

    await typeInto(await waitCss(driver, '#reg-name'), 'Тест Пользователь');
    await typePhone(await waitCss(driver, '#auth-phone'), NEW_USER);

    const consent = await waitCss(driver, '.ct-consent input');

    await click(driver, consent);

    target.forgetCode(NEW_USER);
    await submit(driver);

    const code = await target.getCode(NEW_USER);

    await typeInto(await waitCss(driver, '#auth-code'), code);
    await submit(driver);

    await driver.wait(until.urlContains('/profile'), 15000);
  });
});