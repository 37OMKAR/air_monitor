// End-to-end smoke test: every screen renders in a real browser (incl. the lazy map) and passes an axe-core accessibility scan.
// Usage: npm run build && node server/index.js &  then  npm run e2e   (needs `playwright` installed)
const { chromium } = require('playwright');
const axe = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.BASE || 'http://localhost:8099';
// Optional: use an already-installed Chromium instead of the one Playwright downloads (CHROMIUM_PATH=/path/to/chrome).
const executablePath = process.env.CHROMIUM_PATH || undefined;

(async () => {
  const b = await chromium.launch({ executablePath });
  let bad = 0;
  const scan = async (p, label) => {
    await p.evaluate(axe);
    const r = await p.evaluate(() =>
      axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }),
    );
    console.log(`${label}: ${r.violations.length} violations`);
    for (const v of r.violations) {
      bad++;
      console.log(
        `  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0].html.slice(0, 110)}`,
      );
    }
  };
  for (const q of ['demo=1&hour=15', 'demo=1']) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await p.goto(`${BASE}/?${q}`);
    await p.waitForSelector('section[aria-label="Air right now"]');
    await p.waitForSelector('.leaflet-container', { timeout: 10000 }); // lazy-loaded map must mount
    console.log('map mounted');
    await scan(p, `today (${q})`);
    for (const tab of ['Plans', 'Room', 'Trips', 'Sky Check']) {
      await p.click(`nav >> text=${tab}`);
      if (tab === 'Plans') {
        await p.click('text=Make today');
        await p.waitForSelector('text=Dose saved');
      }
      await scan(p, tab);
    }
    if (q.endsWith('15')) {
      await p.click('nav >> [aria-label="Family settings"]');
      await scan(p, 'setup');
    }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
