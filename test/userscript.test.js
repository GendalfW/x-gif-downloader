const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const script = fs.readFileSync(path.join(__dirname, '../x-gif-download.user.js'), 'utf8');
const sample = fs.readFileSync(path.join(__dirname, 'sample.mp4')); // 2 s, 15 fps, 30 distinct frames

const player = (id, attrs) => `
  <div id="${id}" data-testid="videoPlayer" style="position:relative;width:300px;height:200px">
    <video ${attrs}></video><div style="position:absolute;inset:0"></div>
  </div>`;
const html = `<div id="root">
  ${player('src', 'src="https://video.twimg.com/tweet_video/AbC_1-x.mp4"')}
  ${player('poster', 'poster="https://pbs.twimg.com/tweet_video_thumb/Pst9.jpg"')}
  ${player('video', 'poster="https://pbs.twimg.com/ext_tw_video_thumb/123/pu/img/q.jpg"')}
</div>`;

let browser, context, page;

before(async () => {
  browser = await chromium.launch();
  context = await browser.newContext();
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await context.route('**/*', route => (route.request().url() === 'https://x.com/test'
    ? route.fulfill({ contentType: 'text/html', body: html })
    : route.fulfill({ status: 404, body: '' })));
  await page.goto('https://x.com/test');
  await page.evaluate(b64 => {
    window.mockStatus = 200;
    window.requested = [];
    window.rootClicks = 0;
    document.getElementById('root').addEventListener('click', () => { window.rootClicks++; });
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    window.GM_xmlhttpRequest = o => {
      window.requested.push(o.url);
      o.onload({ status: window.mockStatus, response: new Blob([bytes], { type: 'video/mp4' }) });
    };
  }, sample.toString('base64'));
  await page.addScriptTag({ content: script });
  await page.waitForSelector('#poster button');
});

after(() => browser?.close());

const button = (id, type) => page.locator(`#${id}`).getByRole('button', { name: `Download ${type}` });

async function download(id, type) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(id, type).click()]);
  return { name: file.suggestedFilename(), data: fs.readFileSync(await file.path()) };
}

test('adds two buttons to GIFs and none to regular videos', async () => {
  assert.equal(await page.locator('#src button').count(), 2);
  assert.equal(await page.locator('#poster button').count(), 2);
  assert.equal(await page.locator('#video button').count(), 0);
});

test('MP4 button saves the original file', async () => {
  const { name, data } = await download('src', 'MP4');
  assert.equal(name, 'AbC_1-x.mp4');
  assert.ok(data.equals(sample));
  assert.equal(await page.evaluate(() => window.requested.at(-1)),
    'https://video.twimg.com/tweet_video/AbC_1-x.mp4');
});

test('GIF button keeps every frame, the duration and the looping', async () => {
  const { name, data } = await download('poster', 'GIF');
  assert.equal(name, 'Pst9.gif');
  const info = await page.evaluate(async b64 => {
    const decoder = new ImageDecoder({
      type: 'image/gif',
      data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)),
    });
    await decoder.tracks.ready;
    await decoder.completed;
    const { frameCount, repetitionCount } = decoder.tracks.selectedTrack;
    let ms = 0;
    for (let i = 0; i < frameCount; i++) {
      ms += (await decoder.decode({ frameIndex: i })).image.duration / 1000;
    }
    return { frameCount, ms, loops: repetitionCount === Infinity };
  }, data.toString('base64'));
  assert.deepEqual(info, { frameCount: 30, ms: 2000, loops: true });
});

test('clicks do not reach the page', async () => {
  assert.equal(await page.evaluate(() => window.rootClicks), 0);
});

test('a failed download opens the MP4 in a new tab', async () => {
  await page.evaluate(() => { window.mockStatus = 404; });
  const [tab] = await Promise.all([context.waitForEvent('page'), button('src', 'GIF').click()]);
  await tab.close();
  assert.equal(await button('src', 'GIF').textContent(), '✗');
});
