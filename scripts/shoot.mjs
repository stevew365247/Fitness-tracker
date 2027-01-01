import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdirSync } from 'node:fs';
import { seedScript } from './seed.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4173/Fitness-tracker/';
const OUT = process.env.OUT ?? '/tmp/claude-0/s/222117496116/scratchpad/shots';
const SCALE = Number(process.env.SCALE ?? 2);
mkdirSync(OUT, { recursive: true });

const shots = process.argv.slice(2);

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: SCALE,
  isMobile: true,
  hasTouch: true,
  locale: 'en-GB',
  timezoneId: 'Europe/London',
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });

if (shots.includes('empty')) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/01-empty.png` });
  console.log('shot: 01-empty');
}

if (shots.includes('seeded')) {
  const result = await page.evaluate(seedScript(90));
  console.log('seeded:', JSON.stringify(result));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${OUT}/02-home.png` });
  await page.screenshot({ path: `${OUT}/02-home-full.png`, fullPage: true });
  console.log('shot: 02-home');
}

if (shots.includes('stage3')) {
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Weight', exact: true }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/04-weight.png` });
  await page.screenshot({ path: `${OUT}/04-weight-full.png`, fullPage: true });
  console.log('shot: 04-weight');

  await nav.getByRole('button', { name: 'Home', exact: true }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /Smoke-free/ }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/05-smokefree.png` });
  await page.screenshot({ path: `${OUT}/05-smokefree-full.png`, fullPage: true });
  console.log('shot: 05-smokefree');
}

if (shots.includes('stage4')) {
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/09-gym.png` });
  await page.screenshot({ path: `${OUT}/09-gym-full.png`, fullPage: true });
  console.log('shot: 09-gym');

  await page.getByRole('button', { name: /^Push/ }).first().click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/10-logger.png` });
  await page.screenshot({ path: `${OUT}/10-logger-full.png`, fullPage: true });
  console.log('shot: 10-logger');
  await page.goBack();
  await page.waitForTimeout(600);

  await page.getByRole('button', { name: /All \d+ records/ }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/11-records.png` });
  console.log('shot: 11-records');
}

if (shots.includes('stage5')) {
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Habits', exact: true }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/13-habits.png` });
  await page.screenshot({ path: `${OUT}/13-habits-full.png`, fullPage: true });
  console.log('shot: 13-habits');

  await nav.getByRole('button', { name: 'Progress', exact: true }).click();
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${OUT}/14-progress.png` });
  await page.screenshot({ path: `${OUT}/14-progress-full.png`, fullPage: true });
  console.log('shot: 14-progress');

  await page.getByRole('button', { name: /All \d+/ }).first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/15-achievements.png` });
  console.log('shot: 15-achievements');
}

if (errors.length) {
  console.log('\nCONSOLE ERRORS:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('\nno console errors');
}

await browser.close();
