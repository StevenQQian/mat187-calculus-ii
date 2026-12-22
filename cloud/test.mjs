// End-to-end check: a stand-in Discord, the real Worker with a local D1 database, and the built page in Chrome.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(path.join(here, '../package.json'));
const { chromium } = require('playwright-core'), { mergeProgress } = require('./src/merge.js');

// Merge rules.
const rec = (time, x = {}) => ({ time, checks: 1, ...x }), empty = { done: [], last: {}, records: {}, saved: [], notes: {}, studio: {} };
const base = { ...empty, saved: ['1.1', '1.2'], notes: { a: 'x', b: 'y' }, records: { 1: rec(1) } };
const merged = mergeProgress(base, { ...base, done: [1], saved: ['1.2'], notes: { a: 'x mine' }, records: { 1: rec(5), 2: rec(2) } }, { ...base, done: [3], saved: ['1.1', '1.2', '1.3'], notes: { a: 'theirs', b: 'y' }, records: { 1: rec(4) } });
assert.deepEqual(merged.done, [1, 3]); assert.deepEqual(merged.saved, ['1.2', '1.3']);
assert.deepEqual(merged.notes, { a: 'x mine\n\ntheirs' }); assert.equal(merged.records[1].time, 5); assert.ok(merged.records[2]);
assert.ok(mergeProgress(base, empty, base).records[1], 'solved work is never treated as deleted');
const day = (day, solved, streak, lastFull) => ({ ...empty, studio: { daily: { day, list: [1, 2], solved }, streak, lastFull, sprint: { 1: { right: solved.length, of: 10, time: 9 } } } });
const s = mergeProgress(empty, day('2026-12-9', [1], 2, '2026-12-8'), day('2026-12-10', [2, 1], 5, '2026-12-10')).studio;
assert.equal(s.daily.day, '2026-12-10'); assert.equal(s.streak, 5); assert.equal(s.sprint[1].right, 2);
assert.deepEqual(mergeProgress(empty, day('2026-12-9', [1]), day('2026-12-9', [2])).studio.daily.solved, [1, 2]);
console.log('PASS merge rules');

const listen = handler => new Promise(r => { const s = http.createServer(handler).listen(0, '127.0.0.1', () => r([s, s.address().port])) });
const exchanges = [];
const [discord, discordPort] = await listen(async (q, r) => {
  let text = ''; for await (const c of q) text += c;
  r.setHeader('Content-Type', 'application/json');
  if (q.url === '/oauth2/token') {
    const f = Object.fromEntries(new URLSearchParams(text)); exchanges.push(f);
    if (f.code === 'bad') { r.statusCode = 400; return r.end('{}') }
    return r.end(JSON.stringify({ access_token: f.code }));
  }
  const id = q.headers.authorization.slice(7);
  r.end(JSON.stringify({ id, username: 'user' + id, global_name: id === '1' ? 'Ada <b>' : null }));
});
let apiPort = 0;
const html = fs.readFileSync(path.join(here, '../src/complete.html'), 'utf8');
const marker = /const cloudApi="[^"]*";/; assert.match(html, marker);
const [site, sitePort] = await listen((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end(html.replace(marker, () => `window.syncDelay=150;const cloudApi="http://127.0.0.1:${apiPort}";`)) });
const SITE = `http://127.0.0.1:${sitePort}/book/`;
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'mat187-')), bin = path.join(here, 'node_modules/.bin/wrangler');
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', DISCORD_CLIENT_SECRET: undefined };
execFileSync(bin, ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state], { cwd: here, env, stdio: 'pipe' });
apiPort = await new Promise(r => { const s = http.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) }) });
const worker = spawn(bin, ['dev', '--local', '--ip', '127.0.0.1', '--port', String(apiPort), '--inspector-port', '0', '--persist-to', state, '--var', 'SITE:' + SITE, '--var', 'DISCORD_CLIENT_ID:client', '--var', 'DISCORD_CLIENT_SECRET:test-secret', '--var', `DISCORD_API:http://127.0.0.1:${discordPort}`], { cwd: here, env, detached: true });
let log = ''; worker.stdout.on('data', d => log += d); worker.stderr.on('data', d => log += d);
const api = 'http://127.0.0.1:' + apiPort;
let browser;
try {
  for (let i = 0; ; i++) { try { if ((await fetch(api + '/nothing')).status === 404) break } catch { } if (i > 120) throw Error('worker did not start\n' + log); await new Promise(r => setTimeout(r, 250)) }
  // The API refuses forged or missing credentials.
  const status = async (route, init = {}) => (await fetch(api + route, { redirect: 'manual', ...init })).status;
  assert.equal(await status('/progress'), 401); assert.equal(await status('/progress', { headers: { Authorization: 'Bearer ' + 'a'.repeat(64) } }), 401);
  assert.equal(await status('/login?challenge=x'), 400);
  const forged = await fetch(api + '/callback?code=1&state=' + 'a'.repeat(64) + '.' + (Date.now() + 6e4) + '.' + 'b'.repeat(64), { redirect: 'manual' });
  assert.equal(forged.headers.get('location'), SITE + '#login-error=expired'); assert.equal(exchanges.length, 0);
  assert.equal((await fetch(api + '/progress', { headers: { Origin: 'https://evil.example' } })).headers.get('access-control-allow-origin'), new URL(SITE).origin);
  console.log('PASS access rules');

  browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  const device = async () => {
    const context = await browser.newContext(), page = await context.newPage(), d = { context, page, as: '1' };
    page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
    // Playwright cannot intercept a redirect target, so the consent screen is played at the login step.
    await context.route(api + '/login?*', async route => {
      const u = new URL((await route.fetch({ maxRedirects: 0 })).headers().location); assert.equal(u.origin + u.pathname, 'https://discord.com/oauth2/authorize'); assert.equal(u.searchParams.get('scope'), 'identify'); assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
      const back = new URL(u.searchParams.get('redirect_uri')); back.searchParams.set('state', u.searchParams.get('state'));
      if (d.as) back.searchParams.set('code', d.as); else back.searchParams.set('error', 'access_denied');
      route.fulfill({ status: 302, headers: { location: back.href } });
    });
    await page.goto(SITE);
    d.signIn = async as => { d.as = as; if (!await page.locator('#panel').evaluate(p => p.open)) await page.click('#account'); await page.click('.discord'); await page.waitForURL(SITE); await page.locator('.account').waitFor() };
    d.solve = async (id, box, value) => { await page.evaluate(id => show(id), id); await page.fill(`#answer-${box}-0`, value); await page.press(`#answer-${box}-0`, 'Enter'); await page.locator(`[data-exercise="${box}"] .right`).waitFor() };
    d.settled = () => page.waitForFunction(() => !syncing && sameData(localProgress(), cloud.base));
    d.look = expr => page.evaluate(expr);
    return d;
  };
  const a = await device();
  await a.solve('1.1.p', 0, '5e^x+2cos(x)+C');
  await a.signIn(''); assert.match(await a.page.locator('.account').innerText(), /cancelled/);
  await a.signIn('bad'); assert.match(await a.page.locator('.account').innerText(), /did not finish/);
  await a.signIn('1'); assert.match(await a.page.locator('.account').innerText(), /Signed in as Ada <b>\./);
  const f = exchanges.at(-1); assert.equal(f.client_secret, 'test-secret'); assert.equal(f.redirect_uri, api + '/callback'); assert.match(f.code_verifier, /^[0-9a-f]{64}$/);
  await a.settled(); assert.equal(await a.look('location.hash'), '');

  // A second device receives the work, both keep working, and nothing is lost.
  const b = await device(); await b.solve('1.1.p', 1, '8+ln(3)'); await b.signIn('1'); await b.settled();
  assert.deepEqual(await b.look('[...done].sort()'), [0, 1]); assert.equal(await b.look('records[0].first'), true);
  await b.page.click('#close'); await b.page.click('#flag'); await b.settled();
  await a.page.click('#close'); await a.solve('1.2.p', 3, 'sin(x^3)+C'); await a.settled(); // stale version: 409, merge, retry
  assert.deepEqual(await a.look('[...done].sort()'), [0, 1, 3]); assert.equal(await a.look('saved.size'), 1);
  await b.page.reload(); await b.settled(); assert.equal(await b.look('done.size'), 3);
  // Removing a bookmark travels too.
  await b.look(() => { saved.clear(); keep() }); await b.settled(); await a.page.reload(); await a.settled(); assert.equal(await a.look('saved.size'), 0);
  // Offline work waits and then syncs.
  await b.context.setOffline(true); await b.solve('1.2.p', 4, 'ln(5/4)/2'); await b.page.waitForFunction(() => /offline/.test(syncNote));
  await b.context.setOffline(false); await b.settled(); await a.page.reload(); await a.settled(); assert.equal(await a.look('done.size'), 4);
  // Two tabs in one browser stay in step.
  const tab = await a.context.newPage(); await tab.goto(SITE); await tab.waitForFunction(() => done.size === 4);
  await a.solve('1.3.p', 6, 'x*ln(x)-x+C');
  await tab.waitForFunction(() => done.size === 5, null, { timeout: 4000 }).catch(async () => { throw Error(JSON.stringify([await tab.evaluate(() => [[...done], localStorage['mat187-course-v2'], cloud.version, signedIn()]), await a.look('[[...done],cloud.version]')])) }); await tab.close();
  console.log('PASS two devices, conflicts, offline work and tabs');

  // Another account on the same browser must choose, and never sees the first account's work by accident.
  await a.page.click('#account'); await a.page.getByRole('button', { name: 'Sign out', exact: true }).click(); await a.page.locator('.discord').waitFor();
  assert.equal(await a.look('done.size'), 5);
  await a.signIn('2'); assert.match(await a.page.locator('.account').innerText(), /Ada <b>’s account.*user2/);
  await a.page.getByRole('button', { name: /Use only/ }).click(); await a.settled(); assert.equal(await a.look('done.size'), 0);
  // A stolen return link is useless in a browser that did not start the sign-in.
  const victim = await device(); await victim.page.goto(SITE + '#login=' + 'c'.repeat(64)); await victim.page.reload(); assert.equal(await victim.look('signedIn()'), false);
  // Sign out and clear.
  await a.page.reload(); await a.settled(); const token = await a.look('cloud.token');
  await a.page.click('#account'); await a.page.getByRole('button', { name: /clear this device/ }).click(); await a.page.waitForFunction(() => !signedIn() && !done.size);
  for (let i = 0; i < 20 && await status('/progress', { headers: { Authorization: 'Bearer ' + token } }) !== 401; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(await status('/progress', { headers: { Authorization: 'Bearer ' + token } }), 401);
  // Limits and account deletion.
  const mine = { Authorization: 'Bearer ' + await b.look('cloud.token') };
  assert.equal(await status('/progress', { method: 'PUT', headers: mine, body: JSON.stringify({ version: 1, data: { x: 'y'.repeat(1e6) } }) }), 413);
  assert.equal(await status('/progress', { method: 'PUT', headers: mine, body: '{"version":"1"}' }), 400);
  await b.page.click('#account'); await b.page.click('.account summary'); await b.page.click('.account details button'); await b.page.locator('.discord').waitFor();
  assert.equal(await status('/progress', { headers: mine }), 401); assert.equal(await b.look('done.size'), 4);
  await b.page.setViewportSize({ width: 320, height: 700 }); assert.ok(await b.look('document.body.scrollWidth<=innerWidth+1'));
  assert.deepEqual(errors, []);
  console.log('PASS account switching, sign out and deletion');
} catch (e) { console.error(e, log.slice(-1500)); process.exitCode = 1 }
finally { await browser?.close(); try { process.kill(-worker.pid) } catch { } discord.close(); site.close(); fs.rmSync(state, { recursive: true, force: true }) }
