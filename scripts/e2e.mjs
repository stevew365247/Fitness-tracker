import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:4173/Fitness-tracker/';
const OUT = '/tmp/claude-0/s/222117496116/scratchpad/shots';
mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name} ${extra}`); }
};

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London',
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

console.log('\n— Weight entry, persistence and editing —');
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => indexedDB.deleteDatabase('atlas'));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);

// 1. Empty dashboard invites a first weight
check('empty dashboard shows the baseline prompt',
  await page.getByText('Set your baseline').isVisible());

// 2. Open the sheet from the hero card
await page.getByText('Set your baseline').click();
await page.waitForTimeout(400);
check('weight sheet opens', await page.getByRole('dialog', { name: 'Record weight' }).isVisible());
await page.screenshot({ path: `${OUT}/03-weight-sheet.png` });

// 3. Validation rejects a slipped decimal
await page.locator('input[type="number"]').fill('8.5');
await page.getByRole('button', { name: 'Record weight', exact: true }).click();
await page.waitForTimeout(300);
check('rejects an implausible weight', await page.getByText(/That looks wrong/).isVisible());

// 4. A valid weight saves
await page.locator('input[type="number"]').fill('88.5');
await page.getByRole('button', { name: 'Record weight', exact: true }).click();
await page.waitForTimeout(700);
const heroAfterSave = await page.textContent('body');
check('dashboard shows the saved weight', heroAfterSave.includes('88.5'));

// 5. It survives a full reload (the real persistence test)
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);
check('weight survives an app restart', (await page.textContent('body')).includes('88.5'));

// 6. Unit switch converts rather than rewrites
await page.locator('main button:has-text("Weight")').first().click();
await page.waitForTimeout(450);
await page.getByRole('tab', { name: 'Pounds' }).click();
await page.waitForTimeout(400);
const lbValue = await page.locator('input[type="number"]').inputValue();
check('kg → lb converts the displayed value', Math.abs(Number(lbValue) - 195.1) < 0.2, `got ${lbValue}`);
await page.getByRole('button', { name: 'Close' }).first().click();
await page.waitForTimeout(500);
check('dashboard now reads in lb', (await page.textContent('body')).includes('lb'));

// 7. Android back gesture closes the sheet instead of leaving the app
await page.locator('main button:has-text("Weight")').first().click();
await page.waitForTimeout(450);
await page.goBack();
await page.waitForTimeout(400);
check('back gesture closes the sheet', (await page.locator('[role="dialog"]').count()) === 0);
check('app is still open after back', await page.getByText('Good morning').isVisible().catch(() => false)
  || await page.getByText(/Good (afternoon|evening)/).isVisible().catch(() => false));

console.log(`\n— Navigation —`);
for (const tab of ['Weight', 'Gym', 'Habits', 'Progress', 'Home']) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: tab, exact: true }).click();
  await page.waitForTimeout(250);
  check(`${tab} tab responds`, await page.locator('[aria-current="page"]').textContent() === tab);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) { console.log('\nCONSOLE ERRORS:\n' + errors.join('\n')); }
await browser.close();
process.exitCode = fail > 0 || errors.length > 0 ? 1 : 0;
