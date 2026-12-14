import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

async function fixture(t) {
  const store = await mkdtemp(join(tmpdir(), 'planner-test-'));
  let child;
  async function stop() {
    if (child?.exitCode === null) {
      const exit = once(child, 'exit');
      child.kill('SIGTERM');
      assert.deepEqual(await exit, [0, null]);
    }
  }
  t.after(async () => {
    await stop();
    await rm(store, { recursive: true });
  });
  async function restart() {
    await stop();
    child = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('.', import.meta.url),
      env: { ...process.env, STORE_DIR: store, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit']
    });
    const [data] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(5000) });
    assert.match(String(data), /^READY http:\/\/127\.0\.0\.1:\d+\n$/);
    const url = String(data).trim().split(' ')[1];
    const health = await fetch(url + '/health');
    assert.equal(health.status, 200);
    assert.equal(await health.text(), 'ready');
    return url;
  }
  let url = await restart();
  async function api(user, method = 'GET', path = '', body, status = 200) {
    const response = await fetch(url + '/api/tasks' + path, {
      method, headers: { 'x-synthetic-user': user, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(3000)
    });
    assert.equal(response.status, status, user + ' ' + method + ' ' + path);
    const result = await response.json();
    if (status >= 400) {
      assert.deepEqual(Object.keys(result), ['error']);
      assert.match(result.error, /^.{1,200}$/);
    }
    return result;
  }
  async function check(user, ...tasks) {
    assert.deepEqual(await api(user), { tasks });
    for (const task of tasks) {
      assert.deepEqual(await api(user, 'GET', '/' + task.id), { task });
    }
  }
  return { api, check, get url() { return url; }, async restart() { url = await restart(); } };
}

test('API lifecycle, creation order, denials, isolation and restart', async t => {
  const app = await fixture(t);
  const { api, check } = app;
  const rows = {};
  for (const user of ['A', 'B']) {
    await check(user);
    const title = 'Private ' + user;
    const { task } = await api(user, 'POST', '', { title }, 201);
    assert.match(task.id, /^[A-Za-z0-9_-]{1,100}$/);
    assert.deepEqual(task, { id: task.id, title, status: 'OPEN' });
    const path = '/' + task.id;
    const second = await api(user, 'POST', '', { title: 'Second' }, 201);
    rows[user] = [task, second.task];
    await api(user, 'POST', path + '/reopen', {}, 409);
    task.title += ' edited';
    assert.deepEqual(await api(user, 'PATCH', path, { title: task.title }), { task });
    task.status = 'DONE';
    assert.deepEqual(await api(user, 'POST', path + '/complete', {}), { task });
    await api(user, 'POST', path + '/complete', {}, 409);
    await api(user, 'POST', '', { title: '  ' }, 400);
    for (const body of [{ title: ' ' }, { status: 'OPEN' }, { title: 'x', status: 'BAD' }]) {
      await api(user, 'PATCH', path, body, 400);
    }
    await check(user, ...rows[user]);
  }
  for (const [user, other] of [['A', 'B'], ['B', 'A']]) {
    for (const [method, suffix, body] of [
      ['GET', ''], ['PATCH', '', { title: 'rewrite' }],
      ['POST', '/complete', {}], ['POST', '/reopen', {}]
    ]) {
      const missing = await api(user, method, '/missing' + suffix, body, 404);
      const denied = await api(user, method, '/' + rows[other][0].id + suffix, body, 404);
      assert.deepEqual(denied, missing);
      assert.doesNotMatch(denied.error, /Private/);
      await check(user, ...rows[user]);
      await check(other, ...rows[other]);
    }
  }
  await app.restart();
  for (const user of ['A', 'B']) {
    await check(user, ...rows[user]);
    const task = rows[user][0];
    await api(user, 'POST', '/' + task.id + '/reopen', {});
    task.status = 'OPEN';
    await check(user, ...rows[user]);
  }
});

test('Chromium UI and API agree through mutations, validation and restart', async t => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const app = await fixture(t);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const pages = {};
  const rows = { A: [], B: [] };
  const errors = [];
  async function open() {
    for (const user of ['A', 'B']) {
      const page = await browser.newPage({
        extraHTTPHeaders: { 'x-synthetic-user': user },
        viewport: { width: user === 'B' ? 360 : 1280, height: 800 }
      });
      page.setDefaultTimeout(4000);
      page.on('pageerror', error => errors.push(error));
      await page.goto(app.url);
      pages[user] = page;
    }
  }
  async function verify() {
    for (const user of ['A', 'B']) {
      const page = pages[user];
      await app.check(user, ...rows[user]);
      await page.locator('#count').getByText(rows[user].length + ' total').waitFor();
      const cards = page.locator('[data-task-id]');
      assert.equal(await cards.count(), rows[user].length);
      for (const task of rows[user]) {
        const card = page.locator('[data-task-id="' + task.id + '"]');
        assert.equal(await card.getByTestId('task-title').textContent(), task.title);
        assert.equal(await card.getByTestId('task-status').textContent(), task.status);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  async function click(user, button, value, invalid = false) {
    const page = pages[user];
    const message = page.getByTestId('message');
    const before = Number(await message.getAttribute('data-message-revision'));
    if (value !== undefined) {
      await page.getByTestId(button === 'create' ? 'new-title' : 'edit-title').fill(value);
    }
    await page.getByTestId(button).click();
    await page.waitForFunction(old => Number(document.querySelector('[role=status]').dataset.messageRevision) > old, before);
    assert.equal(await message.getAttribute('data-message-kind'), invalid ? 'error' : 'success');
    assert.ok(await message.isVisible() && (await message.innerText()).trim());
    if (invalid) {
      const action = button === 'create' ? 'create' : 'edit:' + rows[user][0].id;
      assert.equal(await message.getAttribute('data-message-action'), action);
    } else if (button === 'create') {
      const id = await page.locator('[data-task-id]').getAttribute('data-task-id');
      rows[user].push({ id, title: value, status: 'OPEN' });
    } else if (button === 'save') rows[user][0].title = value;
    else rows[user][0].status = button === 'complete' ? 'DONE' : 'OPEN';
    await verify();
  }
  await open();
  await verify();
  await click('A', 'create', 'Private A');
  await click('A', 'save', 'Edited <b>A</b>');
  await click('A', 'complete');
  await click('A', 'reopen');
  const task = rows.A[0];
  const path = '/' + task.id;
  for (const action of ['edit', 'complete', 'reopen']) {
    if (action === 'edit') {
      task.title = 'API edit';
      await app.api('A', 'PATCH', path, { title: task.title });
    } else {
      task.status = action === 'complete' ? 'DONE' : 'OPEN';
      await app.api('A', 'POST', path + '/' + action, {});
    }
    await pages.A.reload();
    await verify();
  }
  await click('B', 'create', 'Private B');
  await click('B', 'complete');
  for (const page of Object.values(pages)) await page.context().close();
  await app.restart();
  await open();
  await verify();
  await click('B', 'reopen');
  for (const button of ['create', 'save']) {
    await click('A', button, '   ', true);
    await click('A', button, '', true);
    await pages.A.reload();
    await verify();
  }
  assert.deepEqual(errors, []);
});
