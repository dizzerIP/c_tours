import selenium from 'selenium-webdriver';

const { By, until } = selenium;

const IGNORED = [/\/api\/v1\/auth\/refresh.*401/];

export async function open(driver, profile, path = '/') {
  await driver.get(`${profile.baseUrl}${path}`);
  await driver.wait(until.elementLocated(By.css('#root > *')), 15000);
}

export async function waitFor(driver, css, timeout = 15000) {
  return driver.wait(until.elementLocated(By.css(css)), timeout);
}

export async function visibleText(driver) {
  return driver.findElement(By.css('body')).getText();
}

export async function hasHorizontalScroll(driver) {
  return driver.executeScript(
    'return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;'
  );
}

export async function viewportWidth(driver) {
  return driver.executeScript('return window.innerWidth;');
}

export async function browserErrors(driver) {
  try {
    const entries = await driver.manage().logs().get('browser');

    return entries
      .map((entry) => entry.message)
      .filter((message) => !IGNORED.some((pattern) => pattern.test(message)));
  } catch {
    return [];
  }
}