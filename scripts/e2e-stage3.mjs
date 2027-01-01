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

const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const back = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London',
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => indexedDB.deleteDatabase('atlas'));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const nav = page.getByRole('navigation', { name: 'Main' });

// ---------------------------------------------------------------- smoke-free
console.log('\n— Smoke-free tracker —');
await page.getByRole('button', { name: /Set up Smoke-free/ }).click();
await page.waitForTimeout(500);
check('setup screen opens', await page.getByText('Start your smoke-free count').isVisible());

await page.getByRole('button', { name: 'Set the date' }).click();
await page.waitForTimeout(450);

// Future dates are rejected
const future = new Date(); future.setDate(future.getDate() + 2);
await page.locator('input[type="datetime-local"]').fill(localInput(future));
await page.getByRole('button', { name: 'Start counter' }).click();
await page.waitForTimeout(300);
check('rejects a future quit date', await page.getByText(/in the future/).isVisible());

// A real quit date, 10 days ago, with the money and cigarette calculators
const quit = back(10); quit.setHours(9, 0, 0, 0);
await page.locator('input[type="datetime-local"]').fill(localInput(quit));
await page.locator('input[inputmode="decimal"]').fill('14.50');
await page.locator('input[inputmode="numeric"]').fill('20');
await page.getByRole('button', { name: 'Start counter' }).click();
await page.waitForTimeout(800);

const body1 = (await page.textContent('body')).replace(/\s+/g, ' ');
check('counter shows 10 days', /Days ?10/.test(body1), `body: ${body1.slice(0, 200)}`);
check('money saved is calculated', /£14[56]/.test(body1), `got ${body1.match(/£[\d,]+/)?.[0]}`);
check('cigarettes avoided is calculated', /Not smoked ?20[01]/.test(body1), `got ${body1.match(/Not smoked [\d,]+/)?.[0]}`);
check('one week milestone is reached', body1.includes('1 week'));
check('next milestone counts down', /days until 2 weeks/.test(body1));
await page.screenshot({ path: `${OUT}/06-quit-live.png` });

// Editing the quit date moves the counter
await page.getByRole('button', { name: 'Edit tracker' }).click();
await page.waitForTimeout(450);
const quit2 = back(40); quit2.setHours(9, 0, 0, 0);
await page.locator('input[type="datetime-local"]').fill(localInput(quit2));
await page.getByRole('button', { name: 'Save changes' }).click();
await page.waitForTimeout(700);
check('editing the quit date updates the counter', (await page.textContent('body')).includes('40'));

// A relapse restarts the count but keeps the longest run
await page.getByRole('button', { name: 'Restart the counter' }).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: 'Restart counter' }).click();
await page.waitForTimeout(800);
const body2 = (await page.textContent('body')).replace(/\s+/g, ' ');
check('relapse restarts the counter at zero', /Days ?0 ?00:00/.test(body2), `body: ${body2.slice(0,160)}`);
check('longest run is preserved', body2.includes('40') && body2.includes('Longest run'));
check('previous attempt is recorded', body2.includes('1 previous attempt'));

// Back gesture returns to the dashboard
await page.goBack();
await page.waitForTimeout(500);
check('back returns to the dashboard', await page.getByText(/Good (morning|afternoon|evening)/).isVisible());

// Trackers are independent
const body3 = await page.textContent('body');
check('alcohol tracker is still unset', body3.includes('Set up'));

// ---------------------------------------------------------------- weight
console.log('\n— Weight journey —');
await nav.getByRole('button', { name: 'Weight', exact: true }).click();
await page.waitForTimeout(400);
check('empty weight screen invites an entry', await page.getByText('No weights yet').isVisible());

// Three entries across three weeks
const entries = [[21, '95.0'], [14, '93.4'], [0, '91.2']];
for (const [daysAgo, value] of entries) {
  await page.getByRole('button', { name: 'Record weight' }).first().click();
  await page.waitForTimeout(420);
  await page.locator('input[type="number"]').fill(value);
  await page.locator('input[type="date"]').fill(dayKey(back(daysAgo)));
  await page.getByRole('button', { name: 'Record weight', exact: true }).last().click();
  await page.waitForTimeout(650);
}
const body4 = await page.textContent('body');
check('current weight is the latest entry', body4.includes('91.2'));
check('start weight is the earliest entry', body4.includes('95.0'));
check('total change is computed', body4.includes('−3.8'));
check('history lists every entry', body4.includes('93.4'));

// Target and progress
await page.getByRole('button', { name: /Target/ }).first().click();
await page.waitForTimeout(450);
await page.locator('input[type="number"]').fill('85.0');
await page.getByRole('button', { name: 'Save target' }).click();
await page.waitForTimeout(700);
check('progress to target is shown', (await page.textContent('body')).includes('38%'));
await page.screenshot({ path: `${OUT}/07-weight-live.png` });

// Ranges switch without error
for (const r of ['1M', '6M', '1Y', 'All', '3M']) {
  await page.getByRole('tab', { name: r, exact: true }).click();
  await page.waitForTimeout(200);
}
check('all chart ranges render', (await page.locator('svg[role="img"]').count()) >= 1);

// Editing an entry from history
await page.getByRole('button', { name: /93.4/ }).first().click().catch(async () => {
  await page.locator('li button').nth(1).click();
});
await page.waitForTimeout(450);
await page.locator('input[type="number"]').fill('93.9');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.waitForTimeout(700);
check('editing an entry updates history', (await page.textContent('body')).includes('93.9'));

// Deleting an entry, then undoing it
await page.locator('li button').nth(1).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: 'Delete entry' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Delete', exact: true }).click();
await page.waitForTimeout(700);
check('entry is deleted', !(await page.textContent('body')).includes('93.9'));
await page.getByRole('button', { name: 'Undo' }).click();
await page.waitForTimeout(700);
check('undo restores the entry', (await page.textContent('body')).includes('93.9'));

// Everything survives a restart
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const body5 = await page.textContent('body');
check('weights survive a restart', body5.includes('91.2'));
check('quit tracker survives a restart', body5.includes('Smoke-free'));

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('\nCONSOLE ERRORS:\n' + errors.join('\n'));
await browser.close();
process.exitCode = fail > 0 || errors.length > 0 ? 1 : 0;
