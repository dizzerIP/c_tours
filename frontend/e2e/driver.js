import fs from 'node:fs';

import selenium from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

import { electron, HEADLESS, profiles } from './config.js';

const { Builder } = selenium;

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
  '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export async function createDriver(profileName, extra = {}) {
  const profile = profiles[profileName];
  const options = new chrome.Options();

  options.set('goog:loggingPrefs', { browser: 'SEVERE' });

  const builder = new Builder().forBrowser('chrome');

  if (profileName === 'desktop') {
    for (const file of [electron.binary, electron.chromedriver]) {
      if (!fs.existsSync(file)) {
        throw new Error(`Не найден файл: ${file}`);
      }
    }

    options.setChromeBinaryPath(electron.binary);
    options.addArguments(`app=${electron.app}`);

    if (extra.userDataDir) {
      options.addArguments(`--user-data-dir=${extra.userDataDir}`);
    }

    builder.setChromeService(new chrome.ServiceBuilder(electron.chromedriver));

    return builder.setChromeOptions(options).build();
  }

  options.addArguments('--disable-gpu', '--no-sandbox');

  if (HEADLESS) {
    options.addArguments('--headless=new');
  }

  if (profileName === 'mobile') {
    options.setMobileEmulation({
      deviceMetrics: {
        width: profile.width,
        height: profile.height,
        pixelRatio: 3,
        touch: true
      },
      userAgent: MOBILE_UA
    });
  } else {
    options.addArguments(`--window-size=${profile.width},${profile.height}`);
  }

  const driver = await builder.setChromeOptions(options).build();

  if (profileName !== 'mobile') {
    await driver.manage().window().setRect({
      width: profile.width,
      height: profile.height
    });

    const [outerW, innerW, outerH, innerH] = await driver.executeScript(
      'return [window.outerWidth, window.innerWidth, window.outerHeight, window.innerHeight];'
    );

    await driver.manage().window().setRect({
      width: profile.width + (outerW - innerW),
      height: profile.height + (outerH - innerH)
    });
  }

  return driver;
}