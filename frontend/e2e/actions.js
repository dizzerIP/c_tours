import selenium from 'selenium-webdriver';

const { By, Key, until } = selenium;

export async function waitCss(driver, css, timeout = 15000) {
  const element = await driver.wait(until.elementLocated(By.css(css)), timeout);

  await driver.wait(until.elementIsVisible(element), timeout);

  return element;
}

export async function waitText(driver, text, timeout = 15000) {
  return driver.wait(
    until.elementLocated(By.xpath(`//*[contains(text(), "${text}")]`)),
    timeout
  );
}

export async function click(driver, element) {
  await driver.executeScript(
    'arguments[0].scrollIntoView({ block: "center" });',
    element
  );
  await element.click();
}

export async function typeInto(element, text) {
  await element
    .getDriver()
    .executeScript('arguments[0].focus(); arguments[0].select();', element);
  await element.sendKeys(text);
}

export async function submit(driver) {
  const button = await waitCss(driver, 'form button[type="submit"]');

  await click(driver, button);
}

export async function loginByOtp(driver, backend, phone) {
  await driver.get(`${backend.origin}/login`);

  const phoneInput = await waitCss(driver, '#auth-phone');

  await typePhone(phoneInput, phone);

  const typed = await phoneInput.getAttribute('value');

  if (typed !== phone) {
    throw new Error(`В поле телефона «${typed}», ожидалось «${phone}».`);
  }

  backend.forgetCode(phone);
  await submit(driver);

  const code = await backend.getCode(phone);

  await typeInto(await waitCss(driver, '#auth-code'), code);
  await submit(driver);

  await driver.wait(until.urlContains('/profile'), 15000);
}

export async function buildTour(driver, backend) {
  await driver.get(`${backend.origin}/tours`);

  const option = await waitCss(driver, '#builder-country option:nth-child(2)', 15000).catch(
    async () => driver.findElement(By.css('#builder-country option:nth-child(2)'))
  );

  await click(driver, option);

  const city = await waitCss(driver, '.ct-city input[type="checkbox"]');

  await click(driver, city);
  await waitText(driver, 'Итого');
}

export async function typePhone(element, phone) {
  const digits = phone.replace(/^\+7/, '');

  await element.getDriver().executeScript('arguments[0].focus();', element);
  await element.sendKeys(Key.END);

  const current = await element.getAttribute('value');

  for (let index = 0; index < current.length - 2; index += 1) {
    await element.sendKeys(Key.BACK_SPACE);
  }

  await element.sendKeys(digits);
}