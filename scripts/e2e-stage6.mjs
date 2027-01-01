import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { seedScript } from './seed.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4173/Fitness-tracker/';
const OUT = '/tmp/claude-0/s/222117496116/scratchpad/shots';
const TMP = '/tmp/claude-0/s/222117496116/scratchpad';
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
  acceptDownloads: true,
});
const page = await ctx.newPage();
const text = async () => (await page.textContent('body')).replace(/\s+/g, ' ');
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const settings = () => page.getByRole('region', { name: 'Settings' });

const counts = async () => page.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('atlas', 1); q.onsuccess = () => r(q.result); });
  const n = (s) => new Promise((r) => {
    const g = db.transaction(s, 'readonly').objectStore(s).count();
    g.onsuccess = () => r(g.result);
  });
  const out = {
    weights: await n('weights'), workouts: await n('workouts'),
    sets: await n('sets'), habitLogs: await n('habitLogs'), habits: await n('habits'),
  };
  db.close();
  return out;
});

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => indexedDB.deleteDatabase('atlas'));
await page.reload({ waitUntil: 'networkidle' });
await page.evaluate(seedScript(90));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

const before = await counts();
console.log('  seeded:', JSON.stringify(before));

// -------------------------------------------------------------- backup nudge
console.log('\n— Backup reminder —');
const dash = await text();
check('the dashboard asks you to back up once there is history to lose',
  dash.includes('Worth backing up'));

// ------------------------------------------------------------------ settings
console.log('\n— Settings —');
await page.getByRole('button', { name: 'Settings', exact: true }).click();
await page.waitForTimeout(600);
const s = await text();
check('settings opens', s.includes('Units') && s.includes('Your data'));
check('it says what is stored', /\d+ weights · \d+ workouts/.test(s), s.slice(0, 200));
check('it has never been backed up yet', s.includes('Never backed up'));
check('it states that nothing leaves the phone', s.includes('Nothing') && s.includes('Sent anywhere'));
check('it reports the storage guarantee', /Protected storage|Standard storage/.test(s));
await page.screenshot({ path: `${OUT}/19-settings.png`, fullPage: true });

// -------------------------------------------------------------- unit switch
await page.getByRole('tab', { name: 'Pounds' }).click();
await page.waitForTimeout(600);
check('units can be switched', await page.getByRole('tab', { name: 'Pounds' }).getAttribute('aria-selected') === 'true');
await page.getByRole('tab', { name: 'Kilograms' }).click();
await page.waitForTimeout(500);

// -------------------------------------------------------------------- backup
console.log('\n— Backup —');
const [download] = await Promise.all([
  page.waitForEvent('download'),
  settings().getByRole('button', { name: 'Back up now' }).click(),
]);
const file = `${TMP}/${download.suggestedFilename()}`;
await download.saveAs(file);
check('the backup is named by date', /^atlas-backup-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()),
  download.suggestedFilename());

const backup = JSON.parse(readFileSync(file, 'utf8'));
check('the backup names the app and its format', backup.app === 'atlas-fitness' && backup.schemaVersion === 1);
check('the backup holds every weight', backup.data.weights.length === before.weights);
check('the backup holds every workout and set',
  backup.data.workouts.length === before.workouts && backup.data.sets.length === before.sets);
check('the backup holds every habit entry', backup.data.habitLogs.length === before.habitLogs);
check('the backup holds the quit counters', backup.data.quits.length === 2);
check('the backup holds the achievements earned', backup.data.achievements.length > 0);
await page.waitForTimeout(700);
check('the backup date is recorded', !(await text()).includes('Never backed up'));

// ------------------------------------------------------------ bad file guard
console.log('\n— Refusing files that are not backups —');
const junk = `${TMP}/not-a-backup.json`;
writeFileSync(junk, '{"hello":"world"}');
await page.setInputFiles('input[type=file]', junk);
await page.waitForTimeout(600);
check('a file that is not a backup is refused', /different app|does not look like a backup/.test(await text()));

const newer = `${TMP}/newer.json`;
writeFileSync(newer, JSON.stringify({ app: 'atlas-fitness', schemaVersion: 99, data: {} }));
await page.setInputFiles('input[type=file]', newer);
await page.waitForTimeout(600);
check('a backup from a newer version is refused rather than mangled',
  (await text()).includes('newer version'));

// ------------------------------------------------------------------- restore
console.log('\n— Restore —');
// Wipe, then bring it all back from the file.
await settings().getByRole('button', { name: 'Erase everything' }).first().click();
await page.waitForTimeout(500);
check('erasing asks for the word in full', (await text()).includes('Type ERASE to confirm'));
const eraseBtn = page.getByRole('button', { name: 'Erase everything' }).last();

check('erase stays disabled until it is typed', await eraseBtn.isDisabled());
await page.getByLabel('Type ERASE to confirm').fill('erase please');
await page.waitForTimeout(300);
check('a near miss does not unlock it', await eraseBtn.isDisabled());
await page.getByLabel('Type ERASE to confirm').fill('erase');
await page.waitForTimeout(300);
check('the word unlocks it, whatever the case', !(await eraseBtn.isDisabled()));
await eraseBtn.click();
await page.waitForTimeout(1200);

const wiped = await counts();
check('erase removes everything',
  wiped.weights === 0 && wiped.workouts === 0 && wiped.sets === 0 && wiped.habitLogs === 0,
  JSON.stringify(wiped));
const erased = await text();
check('it returns to a clean dashboard', erased.includes('Set your baseline'), erased.slice(0, 120));
check('no stale figures are left behind',
  erased.includes('Choose the habits') && /0 ?of ?4 ?workouts/.test(erased));

await page.getByRole('button', { name: 'Settings', exact: true }).click();
await page.waitForTimeout(500);
await page.setInputFiles('input[type=file]', file);
await page.waitForTimeout(800);
const confirm = await text();
check('restore shows what is in the file before doing anything', confirm.includes('Restore this backup?'));
check('restore warns that it replaces everything', confirm.includes('replaces everything'));
check('nothing has been restored yet', (await counts()).weights === 0);

await page.getByRole('button', { name: 'Replace everything with this backup' }).click();
await page.waitForTimeout(1500);
const after = await counts();
check('every weight comes back', after.weights === before.weights, `${after.weights} vs ${before.weights}`);
check('every workout and set comes back',
  after.workouts === before.workouts && after.sets === before.sets);
check('every habit entry comes back', after.habitLogs === before.habitLogs);

// --------------------------------------------------------- survives restart
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
const reloaded = await counts();
check('the restored data survives a restart', reloaded.weights === before.weights);
const home = await text();
check('the dashboard shows the restored history', /87\.4|kg/.test(home));

// ------------------------------------------------------------------- offline
console.log('\n— Offline —');
await page.waitForTimeout(1200); // let the service worker finish precaching
await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const offline = await text();
check('the app still opens with no connection', offline.includes('Weight') || offline.includes('Current'));
check('the data is still there offline', (await counts()).weights === before.weights);
await page.screenshot({ path: `${OUT}/20-offline.png` });
await ctx.setOffline(false);

// --------------------------------------------------------------- installable
console.log('\n— Installable —');
const manifest = await page.evaluate(async () => {
  const href = document.querySelector('link[rel=manifest]')?.getAttribute('href');
  if (!href) return null;
  return (await fetch(href)).json();
});
check('there is a web app manifest', !!manifest);
check('it installs standalone in portrait',
  manifest?.display === 'standalone' && manifest?.orientation === 'portrait');
check('it has a maskable icon for Android',
  manifest?.icons?.some((i) => i.purpose === 'maskable'));
const iconOk = await page.evaluate(async (icons) => {
  const results = await Promise.all(icons.map((i) => fetch(new URL(i.src, location.href)).then((r) => r.ok)));
  return results.every(Boolean);
}, manifest?.icons ?? []);
check('every icon the manifest names actually exists', iconOk);
check('the theme colour matches the app', manifest?.theme_color?.toLowerCase() === '#0a0a0b');

console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('\nCONSOLE ERRORS:\n' + errors.join('\n'));
await browser.close();
process.exitCode = fail > 0 || errors.length > 0 ? 1 : 0;
