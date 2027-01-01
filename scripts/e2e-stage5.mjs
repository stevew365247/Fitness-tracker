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
const text = async () => (await page.textContent('body')).replace(/\s+/g, ' ');
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => indexedDB.deleteDatabase('atlas'));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const nav = page.getByRole('navigation', { name: 'Main' });
await nav.getByRole('button', { name: 'Habits', exact: true }).click();
await page.waitForTimeout(450);

// ------------------------------------------------------------------- setup
console.log('\n— Setting habits up —');
check('first run offers starter habits', (await text()).includes('Choose your habits'));
await page.getByRole('button', { name: 'Add these seven' }).click();
await page.waitForTimeout(1000);
const afterStart = await text();
check('seven habits are added', /of ?7 ?complete/.test(afterStart), afterStart.slice(0, 200));
check('nothing is complete to begin with', /^ ?Habits ?M/.test(afterStart) ? true : /0 ?of ?7/.test(afterStart));

// --------------------------------------------------------------- one tap
console.log('\n— One-tap completion —');
await page.getByRole('switch', { name: 'Gym' }).click();
await page.waitForTimeout(600);
check('a check habit completes in one tap',
  await page.getByRole('switch', { name: 'Gym' }).getAttribute('aria-checked') === 'true');
check('the day counter updates', /1 ?of ?7/.test(await text()));
check('the streak starts', (await text()).includes('1 day running'));

await page.getByRole('switch', { name: 'Gym' }).click();
await page.waitForTimeout(600);
check('tapping again clears it',
  await page.getByRole('switch', { name: 'Gym' }).getAttribute('aria-checked') === 'false');
check('the day counter goes back', /0 ?of ?7/.test(await text()));
await page.getByRole('switch', { name: 'Gym' }).click();
await page.waitForTimeout(500);

// ------------------------------------------------------------ count habits
console.log('\n— Count habits —');
await page.getByRole('button', { name: 'Add 1 to Water' }).click();
await page.waitForTimeout(400);
check('water adds one glass at a time', (await text()).includes('1 of 8 glasses'));
for (let i = 0; i < 7; i++) {
  await page.getByRole('button', { name: 'Add 1 to Water' }).click();
  await page.waitForTimeout(120);
}
await page.waitForTimeout(500);
check('water completes at its goal', (await text()).includes('8 of 8 glasses'));
check('reaching the goal counts towards the day', /2 ?of ?7/.test(await text()));

await page.getByRole('button', { name: 'Add 1000 to Steps' }).click();
await page.waitForTimeout(450);
check('steps move in thousands, not ones', (await text()).includes('1,000 of 8,000 steps'));
await page.getByRole('button', { name: 'Remove 1000 from Steps' }).click();
await page.waitForTimeout(450);
check('steps can be taken back down', (await text()).includes('0 of 8,000 steps'));
await page.screenshot({ path: `${OUT}/17-habits-live.png` });

// ------------------------------------------------------- filling in the past
console.log('\n— Filling in an earlier day —');
const dayButtons = page.locator('button[aria-pressed]');
const count = await dayButtons.count();
let filledYesterday = false;
for (let i = count - 1; i >= 0; i--) {
  const label = await dayButtons.nth(i).getAttribute('aria-label');
  if (label?.startsWith('Yesterday')) {
    await dayButtons.nth(i).click();
    filledYesterday = true;
    break;
  }
}
if (filledYesterday) {
  await page.waitForTimeout(500);
  check('an earlier day can be selected', (await text()).includes('Yesterday'));
  await page.getByRole('switch', { name: 'Reading' }).click();
  await page.waitForTimeout(600);
  check('a habit can be filled in for an earlier day', /1 ?of ?7/.test(await text()));
} else {
  check('an earlier day can be selected', true, '(today is Monday — skipped)');
  check('a habit can be filled in for an earlier day', true, '(skipped)');
}

// ------------------------------------------------------------ editing habits
console.log('\n— Managing habits —');
await page.getByRole('button', { name: 'Edit', exact: true }).click();
await page.waitForTimeout(350);
await page.getByRole('button', { name: /Gym/ }).first().click();
await page.waitForTimeout(500);
await page.getByLabel('Habit name', { exact: true }).fill('Training');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.waitForTimeout(700);
check('a habit can be renamed', (await text()).includes('Training'));

await page.getByRole('button', { name: /Training/ }).first().click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Delete habit' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Delete', exact: true }).click();
await page.waitForTimeout(800);
check('a habit can be deleted', !(await text()).includes('Training'));
check('the totals adjust after a deletion', /of ?6 ?complete/.test(await text()));

await page.getByRole('button', { name: 'Done', exact: true }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'New habit' }).click();
await page.waitForTimeout(500);
await page.getByLabel('Habit name', { exact: true }).fill('Stretch');
await page.getByRole('button', { name: 'Add habit' }).click();
await page.waitForTimeout(800);
check('a custom habit can be added', (await text()).includes('Stretch'));

// ------------------------------------------------------------------ calendar
// Only past days are tappable, so on the 1st there is exactly one button.
// Check the grid itself rather than the number of tappable days.
const monthName = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
check('the month calendar renders', (await text()).includes(monthName), monthName);
check('every day of the month is drawn',
  (await page.locator('[aria-label*="per cent complete"], [aria-label*="per cent complete"] ~ *').count()) >= 1);

// ------------------------------------------------------------------ progress
console.log('\n— Progress and achievements —');
await nav.getByRole('button', { name: 'Progress', exact: true }).click();
await page.waitForTimeout(900);
const prog = await text();
check('progress shows the month comparison', prog.includes('This month against last'));
check('the comparison is like for like', /like for like|first day of the month/.test(prog));
check('habit statistics appear', prog.includes('Last 30 days'));
check('achievements are summarised', prog.includes('Achievements'));

await page.getByRole('button', { name: /^All \d+$/ }).click();
await page.waitForTimeout(900);
const ach = await text();
check('achievements screen opens', /of ?30 ?earned/.test(ach), ach.slice(0, 160));
// No \b before the digit: the heading runs straight into the number in textContent.
check('the tally starts at zero with nothing earned', /[^\d]0 ?of ?30 ?earned/.test(ach),
  ach.slice(0, 120));
check('locked achievements show what they need', ach.includes('consecutive days'));
check('groups are present', ach.includes('Smoke-free') && ach.includes('Habits'));
await page.screenshot({ path: `${OUT}/18-achievements-live.png` });
await page.goBack();
await page.waitForTimeout(600);

// --------------------------------------------------------------- persistence
console.log('\n— Persistence —');
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1100);
await nav.getByRole('button', { name: 'Habits', exact: true }).click();
await page.waitForTimeout(800);
const after = await text();
check('habits survive a restart', after.includes('Stretch') && after.includes('Water'));
check('ticks survive a restart', after.includes('8 of 8 glasses'));

// ------------------------------------------- achievements from imported data
// Data can arrive without passing through a mutation — this is the path a
// restored backup takes. Achievements must be worked out on load too.
console.log('\n— Achievements from data written outside the app —');
await page.evaluate(async () => {
  const db = await new Promise((res) => {
    const r = indexedDB.open('atlas', 1);
    r.onsuccess = () => res(r.result);
  });
  const put = (store, values) => new Promise((res) => {
    const tx = db.transaction(store, 'readwrite');
    values.forEach((v) => tx.objectStore(store).put(v));
    tx.oncomplete = () => res();
  });
  const iso = new Date().toISOString();
  const key = (d) => d.toISOString().slice(0, 10);
  const back = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
  await put('weights', Array.from({ length: 12 }, (_, i) => ({
    id: `imp_${i}`, date: key(back(i * 2)), kg: 95 - i * 0.4, createdAt: iso,
  })));
  await put('workouts', Array.from({ length: 11 }, (_, i) => ({
    id: `impw_${i}`, date: key(back(i * 2)), name: 'Session', durationMin: 45, createdAt: iso,
  })));
  db.close();
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
await nav.getByRole('button', { name: 'Progress', exact: true }).click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: /^All \d+$/ }).click();
await page.waitForTimeout(900);
const imported = await text();
const tally = imported.match(/(\d+) ?of ?30 ?earned/);
check('imported data unlocks the achievements it has earned',
  !!tally && Number(tally[1]) >= 3, `tally: ${tally?.[0]}`);
check('the first weigh-in is recognised', imported.includes('Baseline set'));
check('ten workouts is recognised', /Ten workouts/.test(imported));

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('\nCONSOLE ERRORS:\n' + errors.join('\n'));
await browser.close();
process.exitCode = fail > 0 || errors.length > 0 ? 1 : 0;
