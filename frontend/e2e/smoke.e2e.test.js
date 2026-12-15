import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import selenium from 'selenium-webdriver';

import { profiles } from './config.js';
import { createDriver } from './driver.js';
import {
  browserErrors,
  hasHorizontalScroll,
  open,
  viewportWidth,
  visibleText,
  waitFor
} from './helpers.js';

const { By } = selenium;

const names = Object.keys(profiles).filter(
  (name) => name !== 'desktop' || process.env.E2E_DESKTOP === '1'
);

describe.each(names)('E2E smoke [%s]', (name) => {
  const profile = profiles[name];
  let driver;

  beforeAll(async () => {
    driver = await createDriver(name);
  });

  afterAll(async () => {
    await driver?.quit();
  });

  it('главная страница открывается и не пустая', async () => {
    await open(driver, profile, '/');

    expect((await visibleText(driver)).trim().length).toBeGreaterThan(20);
  });

  it('ширина окна соответствует профилю', async () => {
    await open(driver, profile, '/');

    expect(await viewportWidth(driver)).toBe(profile.width);
  });

  it.each(['/', '/login'])('на %s нет горизонтальной прокрутки', async (path) => {
    await open(driver, profile, path);

    expect(await hasHorizontalScroll(driver)).toBe(false);
  });

  it('страница входа содержит поле ввода и кнопку', async () => {
    await open(driver, profile, '/login');
    await waitFor(driver, 'input');

    expect((await driver.findElements(By.css('input'))).length).toBeGreaterThan(0);
    expect((await driver.findElements(By.css('button'))).length).toBeGreaterThan(0);
  });

  it('несуществующий адрес не даёт пустого экрана', async () => {
    await open(driver, profile, '/no-such-page');

    expect((await visibleText(driver)).trim().length).toBeGreaterThan(0);
  });

  it('на главной нет ошибок в консоли браузера', async () => {
    await browserErrors(driver);
    await open(driver, profile, '/');
    await driver.sleep(1500);

    expect(await browserErrors(driver)).toEqual([]);
  });
});