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
const text = async (page) => (await page.textContent('body')).replace(/\s+/g, ' ');

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London',
});
const page = await ctx.newPage();
const field = (label) => page.getByRole('spinbutton', { name: label, exact: true });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => indexedDB.deleteDatabase('atlas'));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const nav = page.getByRole('navigation', { name: 'Main' });
await nav.getByRole('button', { name: 'Gym', exact: true }).click();
await page.waitForTimeout(400);

// ------------------------------------------------------- logging from scratch
console.log('\n— Logging a workout —');
check('empty gym screen invites a first workout', (await text(page)).includes('No workouts yet'));

await page.getByRole('button', { name: 'Start a workout' }).click();
await page.waitForTimeout(500);
check('logger opens', (await text(page)).includes('Add your first exercise'));
check('save is disabled with no sets',
  await page.getByRole('button', { name: 'Finish workout' }).isDisabled());

await page.getByRole('button', { name: 'Add your first exercise' }).click();
await page.waitForTimeout(450);
await page.getByLabel('Exercise name').fill('Bench Press');
await page.getByRole('button', { name: /Add Bench Press/ }).click();
await page.waitForTimeout(500);
check('exercise is added with a starting set', (await text(page)).includes('Bench Press'));
check('a new exercise is marked as first time', (await text(page)).includes('First time logging this'));

// Set the opening numbers
await field('Weight for set 1 of Bench Press').fill('80');
await field('Reps for set 1 of Bench Press').fill('8');
await page.waitForTimeout(200);

// Adding a set copies the previous one — the main speed feature
await page.getByRole('button', { name: 'Add set' }).click();
await page.waitForTimeout(300);
check('adding a set copies the previous weight',
  await field('Weight for set 2 of Bench Press').inputValue() === '80');
check('adding a set copies the previous reps',
  await field('Reps for set 2 of Bench Press').inputValue() === '8');

// Steppers move by a sensible increment
await page.getByRole('button', { name: 'Increase Weight for set 2 of Bench Press' }).click();
await page.waitForTimeout(200);
check('weight steps by 2.5 kg',
  await field('Weight for set 2 of Bench Press').inputValue() === '82.5');
await page.getByRole('button', { name: 'Decrease Reps for set 2 of Bench Press' }).click();
await page.waitForTimeout(200);
check('reps step by 1',
  await field('Reps for set 2 of Bench Press').inputValue() === '7');

check('session name is suggested from the exercise',
  (await page.getByLabel('Workout name').inputValue()) === 'Push');

await page.getByRole('button', { name: 'Save this as a template' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Finish workout' }).click();
await page.waitForTimeout(900);

const afterSave = await text(page);
check('workout appears in history', afterSave.includes('Push'));
check('week count increments', /This week ?1 ?of/.test(afterSave));
check('volume is computed', /1,2\d\d kg/.test(afterSave), afterSave.match(/[\d,]+ kg/)?.[0]);
check('personal record is created', afterSave.includes('Bench Press'));
check('template was saved', afterSave.includes('TEMPLATES') || afterSave.includes('Templates'));

// --------------------------------------------------------------- prefill
console.log('\n— Prefill from the last session —');
await page.getByRole('button', { name: /^Push/ }).first().click();
await page.waitForTimeout(800);
const prefilled = await field('Weight for set 1 of Bench Press').inputValue();
check('template prefills the weights you actually lifted', prefilled === '80', `got ${prefilled}`);
check('last session is shown as a hint', (await text(page)).includes('80×8'));

// A heavier set should be announced as a record
await field('Weight for set 1 of Bench Press').fill('90');
await page.getByRole('button', { name: 'Finish workout' }).click();
await page.waitForTimeout(900);
check('a heavier set is announced as a record', (await text(page)).includes('New record'));
await page.waitForTimeout(2600);

// ----------------------------------------------------------------- records
console.log('\n— Records and history —');
await page.getByRole('button', { name: /All \d+ records?/ }).click().catch(() => {});
await page.waitForTimeout(700);
const recordsBody = await text(page);
check('records screen lists the best set', /Bench Press/.test(recordsBody) && /90/.test(recordsBody));
await page.getByRole('button', { name: 'Bench Press' }).first().click();
await page.waitForTimeout(400);
check('expanding shows recent sessions', (await text(page)).includes('Recent sessions'));
await page.goBack();
await page.waitForTimeout(600);

// ------------------------------------------------------------------ editing
console.log('\n— Editing and deleting —');
await page.locator('li button:has-text("Push")').last().click();
await page.waitForTimeout(700);
check('editing an existing workout opens it', (await text(page)).includes('Edit workout'));
await field('Weight for set 1 of Bench Press').fill('100');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.waitForTimeout(900);
check('edit updates the record', (await text(page)).includes('100'));

await page.locator('li button:has-text("Push")').last().click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'Delete workout' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Delete', exact: true }).click();
await page.waitForTimeout(900);
const afterDelete = await text(page);
check('deleting removes the workout', /This week ?1 ?of/.test(afterDelete));
await page.getByRole('button', { name: 'Undo' }).click();
await page.waitForTimeout(900);
check('undo restores the workout and its sets', /This week ?2 ?of/.test(await text(page)));

// ------------------------------------------------------------------- goal
console.log('\n— Goal and persistence —');
await page.getByLabel('Weekly workout goal').selectOption('3');
await page.waitForTimeout(700);
check('weekly goal changes', (await text(page)).includes('of 3 workouts'));

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1100);
check('a restart opens on the dashboard', (await text(page)).includes('Good '));
await nav.getByRole('button', { name: 'Gym', exact: true }).click();
await page.waitForTimeout(700);
const afterReload = await text(page);
check('workouts survive a restart', afterReload.includes('Push'));
check('goal survives a restart', /of ?3 ?workouts/.test(afterReload));
check('records survive a restart', afterReload.includes('100'));
await page.screenshot({ path: `${OUT}/12-gym-live.png` });

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('\nCONSOLE ERRORS:\n' + errors.join('\n'));
await browser.close();
process.exitCode = fail > 0 || errors.length > 0 ? 1 : 0;
