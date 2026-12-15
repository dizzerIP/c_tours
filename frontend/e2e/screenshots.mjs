import fs from 'node:fs';
import path from 'node:path';

import selenium from 'selenium-webdriver';

import { buildTour, loginByOtp, waitCss } from './actions.js';
import { createTarget } from './targets.js';

const { By } = selenium;

const OUT = path.resolve(process.cwd(), 'e2e', 'screens');

fs.mkdirSync(OUT, { recursive: true });

async function shot(driver, name) {
  await driver.sleep(800);

  const png = await driver.takeScreenshot();

  fs.writeFileSync(path.join(OUT, `${name}.png`), png, 'base64');
  console.log('saved', name);
}

async function run(name, port) {
  const target = await createTarget(name, port);
  const d = target.driver;
  const o = target.origin;

  try {
    await d.get(`${o}/`);
    await waitCss(d, '#root > *');
    await shot(d, `${name}-01-home`);

    await d.get(`${o}/deals`);
    await d.sleep(1200);
    await shot(d, `${name}-02-deals`);

    const links = await d.findElements(By.css('a[href^="/deals/"]'));

    if (links.length > 0) {
      await d.get(await links[0].getAttribute('href'));
      await d.sleep(1500);
      await shot(d, `${name}-03-package`);
    }

    await buildTour(d, target);
    await d.executeScript('window.scrollTo(0, 0);');
    await shot(d, `${name}-04-builder`);

    await d.executeScript('window.scrollTo(0, document.body.scrollHeight / 2);');
    await shot(d, `${name}-05-builder-variants`);

    await loginByOtp(d, target, '+79607844302');
    await shot(d, `${name}-06-profile`);

    await d.get(`${o}/my-trips`);
    await d.sleep(1200);
    await shot(d, `${name}-07-my-trips`);

    await d.get(`${o}/admin/requests`);
    await d.sleep(1200);
    await shot(d, `${name}-08-admin-requests`);

    await d.get(`${o}/admin/events`);
    await waitCss(d, '.ct-admin-layout');
    await shot(d, `${name}-09-admin-events`);

    await d.get(`${o}/admin/users`);
    await d.sleep(1200);
    await shot(d, `${name}-10-admin-users`);
  } finally {
    await target.stop();
  }
}

for (const [name, port] of [
  ['web', 47101],
  ['mobile', 47102],
  ['desktop', 47001]
]) {
  await run(name, port);
}
