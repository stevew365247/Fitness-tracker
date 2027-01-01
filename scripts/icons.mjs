/**
 * Renders the app icons. The mark is the progress ring — the one element that
 * appears on every screen — so the icon reads as this app and nothing else.
 *
 * Run with: node scripts/icons.mjs
 */
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import { mkdirSync } from 'node:fs';

const BG = '#0A0A0B';
const GOLD = '#C9A961';
const DIM = 'rgba(201,169,97,0.16)';

/** `inset` is the share of the canvas kept clear, for maskable safe zones. */
function svg(size, inset, rounded) {
  const c = size / 2;
  const r = (size / 2) * (1 - inset);
  const stroke = size * 0.072;
  const track = r - stroke / 2;
  const circ = 2 * Math.PI * track;
  // A ring stopped at 72%: progress, not completion.
  const shown = circ * 0.72;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="${BG}"/>
  <circle cx="${c}" cy="${c}" r="${track}" fill="none" stroke="${DIM}" stroke-width="${stroke}"/>
  <circle cx="${c}" cy="${c}" r="${track}" fill="none" stroke="${GOLD}" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${shown} ${circ}"
          transform="rotate(-90 ${c} ${c})"/>
</svg>`;
}

const targets = [
  { file: 'icon-192.png', size: 192, inset: 0.22, rounded: true },
  { file: 'icon-512.png', size: 512, inset: 0.22, rounded: true },
  // Maskable: Android crops to a circle of ~80%, so keep the mark well inside.
  { file: 'icon-512-maskable.png', size: 512, inset: 0.30, rounded: false },
  { file: 'apple-touch-icon.png', size: 180, inset: 0.22, rounded: false },
  { file: 'favicon-32.png', size: 32, inset: 0.16, rounded: false },
];

mkdirSync('public', { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox'] });

for (const t of targets) {
  const page = await browser.newPage({
    viewport: { width: t.size, height: t.size },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<body style="margin:0;background:${BG}">${svg(t.size, t.inset, t.rounded)}</body>`,
  );
  await page.screenshot({ path: `public/${t.file}`, omitBackground: false });
  await page.close();
  console.log(`wrote public/${t.file} (${t.size}px)`);
}

await browser.close();
