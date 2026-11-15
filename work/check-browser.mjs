import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const port = (await readFile('work/chrome-profile/DevToolsActivePort', 'utf8')).split('\n')[0];
const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let nextId = 0;
const responses = new Map();
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) {
    responses.get(message.id)(message);
    responses.delete(message.id);
  }
});
async function send(method, params = {}) {
  const id = ++nextId;
  const result = new Promise(resolve => responses.set(id, resolve));
  socket.send(JSON.stringify({ id, method, params }));
  const message = await result;
  if (message.error) throw new Error(JSON.stringify(message.error));
  return message.result;
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile('work/' + name + '.png', Buffer.from(data, 'base64'));
}
const url = pathToFileURL(process.cwd() + '/outputs/Index.html').href;
const dom = id => 'document.getElementById(' + JSON.stringify(id) + ')';
const click = id => evaluate(dom(id) + '.click()');
const content = id => evaluate(dom(id) + '.textContent');
const hidden = id => evaluate(dom(id) + '.hidden');
async function waitForPicker() {
  for (let attempt = 0; attempt < 40; attempt++) {
    const ready = await evaluate('Boolean(document.querySelector("#selector:not([hidden])") && [...document.images].every(img => img.complete && img.naturalWidth > 0))').catch(() => false);
    if (ready) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('The vehicle picker did not finish loading.');
}
async function fill(odo, litres, verified = false, date = '2026-11-15') {
  await evaluate(`
    document.getElementById('date').value = '${date}';
    document.getElementById('odo').value = '${odo}';
    document.getElementById('litres').value = '${litres}';
  `);
  if (verified) await click('confirmed');
  await click('submit');
  assert.equal(await hidden('saved'), false);
}

try {
  for (const [name, width, height] of [['desktop', 1440, 950], ['mobile', 390, 844], ['narrow', 320, 700]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name !== 'desktop' });
    await send('Page.navigate', { url: url + '?' + name });
    await waitForPicker();
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
    assert.equal(await evaluate('document.querySelectorAll(".vehicle").length'), 2);
    assert.equal(await evaluate(dom('continue') + '.disabled'), true);
    await evaluate('document.querySelector(".dzire").click()');
    assert.equal(await hidden('entry'), true);
    assert.equal(await evaluate(dom('choose-dzire') + '.checked'), true);
    if (name === 'desktop') {
      await evaluate(dom('choose-dzire') + '.focus()');
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
      assert.equal(await evaluate(dom('choose-classic') + '.checked'), true);
      await click('choose-dzire');
    }
    await evaluate('document.activeElement.blur()');
    await evaluate('Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))).then(() => true)');
    await screenshot(name + '-vehicles');

    await click('continue');
    assert.equal(await hidden('entry'), false);
    assert.equal(await hidden('confirmation'), true);
    assert.equal(await hidden('latest-metric'), true);
    assert.equal(await content('average-value'), '—');
    await fill(24000, 25, false, '2026-11-14');
    await click('another');
    assert.match(await content('confirmation-label'), /14 Nov 2026.*25 L/);
    await click('confirmed');
    assert.equal(await hidden('latest-metric'), false);
    await click('confirmed');
    assert.equal(await hidden('latest-metric'), true);
    await screenshot(name + '-form');
    await fill(24420, 30, true);
    assert.equal(await content('latest-value'), '14.0');
    assert.equal(await content('average-value'), '14.0');
    await click('another');

    await fill(24600, 10);
    assert.equal(await hidden('latest-metric'), true);
    assert.equal(await content('average-value'), '14.0');
    await click('another');
    assert.match(await content('confirmation-label'), /15 Nov 2026.*10 L/);
    await fill(24960, 12, true);
    assert.equal(await content('latest-value'), '30.0');
    assert.equal(await content('average-value'), '22.0');
    assert.equal(await evaluate('document.documentElement.scrollWidth === innerWidth'), true);
    await screenshot(name + '-result');

    await click('back');
    assert.equal(await evaluate('document.activeElement.id'), 'choose-dzire');
    await evaluate('document.querySelector(".classic").click()');
    await click('continue');
    assert.match(await content('vehicle-title'), /Royal Enfield/);
    assert.equal(await content('average-value'), '—');
    assert.equal(await hidden('confirmation'), true);
    assert.equal(await evaluate('performance.getEntriesByType("navigation").length'), 1);
    console.log(name + ' browser flow passed');
  }
} finally {
  socket.close();
}
