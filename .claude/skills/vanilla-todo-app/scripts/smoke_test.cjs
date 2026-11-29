// Browser smoke test for the To-Do app template.
// Usage: node smoke_test.cjs [url]   (default http://localhost:8000/)
// Serve the app first, e.g. `python3 -m http.server 8000` in the app folder.
// Requires Playwright (pre-installed in Claude Code cloud sessions).
// Exits with code 1 if any check fails.

const { chromium } = require('playwright');

const url = process.argv[2] || 'http://localhost:8000/';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  const texts = () => page.$$eval('.item .text', (els) => els.map((e) => e.textContent));
  const add = async (t) => {
    await page.fill('#new-input', t);
    await page.press('#new-input', 'Enter');
  };

  try {
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    check('empty state shows a message', (await page.textContent('#empty')).trim() !== '');

    for (const t of ['One', '   ', 'Two', 'Three']) await add(t);
    const added = await texts();
    check('adds todos and ignores whitespace-only text', JSON.stringify(added) === '["One","Two","Three"]', JSON.stringify(added));

    await page.click('.item >> nth=0 >> .check');
    const deco = await page.$eval('.item.done .text', (e) => getComputedStyle(e).textDecorationLine);
    check('toggled todo is struck through', deco.includes('line-through'), deco);

    await page.click('[data-filter=active]');
    const active = await texts();
    check('active filter', JSON.stringify(active) === '["Two","Three"]', JSON.stringify(active));

    await page.click('[data-filter=completed]');
    const completed = await texts();
    check('completed filter', JSON.stringify(completed) === '["One"]', JSON.stringify(completed));

    await page.click('[data-filter=all]');
    await page.click('.item >> nth=1 >> .delete');
    const afterDelete = await texts();
    check('delete removes the todo', JSON.stringify(afterDelete) === '["One","Three"]', JSON.stringify(afterDelete));

    await page.click('[data-filter=active]');
    await page.reload();
    check('filter persists after reload', (await page.getAttribute('[data-filter=active]', 'aria-pressed')) === 'true');
    await page.click('[data-filter=all]');
    const reloaded = await texts();
    check('todos persist after reload', JSON.stringify(reloaded) === '["One","Three"]', JSON.stringify(reloaded));

    const hscroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    check('no horizontal scroll at 375px', !hscroll);

    await page.evaluate(() => localStorage.setItem('todo-app:todos', '{corrupt'));
    await page.reload();
    check('corrupt storage starts with an empty list', (await texts()).length === 0);

    check('no console or page errors', errors.length === 0, errors.join(' | '));
  } catch (e) {
    check('script ran to the end', false, e.message);
  } finally {
    await browser.close();
  }

  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
