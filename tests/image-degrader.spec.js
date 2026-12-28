const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const fixtureNames = ['test.png', 'test.jpg', 'test.webp', 'test.gif', 'test.bmp'];

async function uploadStandalone(page, fixture) {
  await page.goto('/');
  await page.locator('#fileInput').setInputFiles(path.join(__dirname, 'fixtures', fixture));
  await expect(page.locator('#toast')).toHaveText(/(ready|준비)/i, { timeout: 10_000 });
  await expect(page.locator('#controls')).toBeVisible();
}

for (const fixture of fixtureNames) {
  test(`standalone uploads ${fixture}`, async ({ page }) => {
    await uploadStandalone(page, fixture);
    await expect(page.locator('#previewCanvas')).toBeVisible();
    await expect(page.locator('#clearButton')).toBeEnabled();
    await expect(page.locator('#copyButton')).toBeEnabled();
  });
}

test('drop zone is not a file chooser; Choose file is', async ({ page }) => {
  await page.goto('/');

  await page.evaluate(() => {
    window.__fileInputClickCount = 0;
    const input = document.querySelector('#fileInput');
    const originalClick = input.click.bind(input);
    input.click = () => {
      window.__fileInputClickCount += 1;
      return originalClick();
    };
  });

  await page.locator('#dropZone').click({ position: { x: 20, y: 20 } });
  expect(await page.evaluate(() => window.__fileInputClickCount)).toBe(0);

  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#selectButton').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(path.join(__dirname, 'fixtures', 'test.png'));
  await expect(page.locator('#controls')).toBeVisible();
});

test('clear restores empty state and cancels image controls', async ({ page }) => {
  await uploadStandalone(page, 'test.png');
  await page.locator('#clearButton').click();
  await expect(page.locator('#controls')).toBeHidden();
  await expect(page.locator('#emptyState')).toBeVisible();
  await expect(page.locator('#clearButton')).toBeDisabled();
  await expect(page.locator('#copyButton')).toBeDisabled();
});

test('paste event loads an image without opening file chooser', async ({ page }) => {
  await page.goto('/');

  const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'test.png'));
  await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, fixture.toString('base64'));

  await expect(page.locator('#controls')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#previewCanvas')).toBeVisible();
});

test('mobile header stays on one row and clear/copy are 44px', async ({ page }, testInfo) => {
  await page.goto('/');
  const viewport = page.viewportSize();
  if (!viewport || viewport.width > 760) test.skip();

  const layout = await page.evaluate(() => {
    const topbar = document.querySelector('.topbar').getBoundingClientRect();
    const clear = document.querySelector('#clearButton').getBoundingClientRect();
    const copy = document.querySelector('#copyButton').getBoundingClientRect();
    return {
      topbarHeight: topbar.height,
      clearWidth: clear.width,
      clearHeight: clear.height,
      copyWidth: copy.width,
      copyHeight: copy.height,
      clearTop: clear.top,
      copyTop: copy.top,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth
    };
  });

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.clearWidth).toBe(44);
  expect(layout.clearHeight).toBe(44);
  expect(layout.copyWidth).toBe(44);
  expect(layout.copyHeight).toBe(44);
  expect(layout.clearTop).toBe(layout.copyTop);
});

test('widget mount is isolated and supports English and Korean', async ({ page }) => {
  await page.goto('/tests/widget-host.html');
  await expect.poll(() => page.evaluate(() => window.widgetInstances?.length)).toBe(2);

  const hostTitle = await page.title();
  const hostLang = await page.evaluate(() => document.documentElement.lang);
  expect(hostTitle).toBe('Widget Test Host');
  expect(hostLang).toBe('ko');

  const en = page.locator('#widget-en');
  const ko = page.locator('#widget-ko');
  await expect(en).toBeVisible();
  await expect(ko).toBeVisible();

  const duplicate = await page.evaluate(async () => {
    const container = document.querySelector('#widget-en');
    const existing = window.ImageDegrader.get(container);
    const duplicateInstance = await window.ImageDegrader.mount(container, { lang: 'ko' });
    return existing === duplicateInstance;
  });
  expect(duplicate).toBe(true);

  const titles = await page.evaluate(() => ({
    en: document.querySelector('#widget-en').shadowRoot.querySelector('h1').textContent.trim(),
    ko: document.querySelector('#widget-ko').shadowRoot.querySelector('h1').textContent.trim()
  }));
  expect(titles.en).toContain('Image');
  expect(titles.ko).toContain('이미지');
});

test('widget paste loads image without opening file chooser', async ({ page }) => {
  await page.goto('/tests/widget-host.html');
  await expect.poll(() => page.evaluate(() => window.widgetInstances?.length)).toBe(2);

  const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'test.png'));
  await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const shadow = document.querySelector('#widget-en').shadowRoot;
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }));
    shadow.querySelector('.app').dispatchEvent(new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      composed: true,
      cancelable: true
    }));
  }, fixture.toString('base64'));

  await expect(page.locator('#widget-en')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const shadow = document.querySelector('#widget-en').shadowRoot;
    return !shadow.querySelector('.controls').hidden;
  })).toBe(true);
});

test('rejects unsupported file type', async ({ page }) => {
  await page.goto('/');
  await page.locator('#fileInput').setInputFiles({
    name: 'test.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an image')
  });
  await expect(page.locator('#toast')).toContainText(/supported raster|지원되는 래스터/i);
  await expect(page.locator('#controls')).toBeHidden();
});

test('rejects files larger than 20 MB', async ({ page }) => {
  await page.goto('/');
  await page.locator('#fileInput').setInputFiles({
    name: 'too-large.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(20 * 1024 * 1024 + 1)
  });
  await expect(page.locator('#toast')).toContainText(/20MB/i);
  await expect(page.locator('#controls')).toBeHidden();
});

test('desktop layout has no horizontal overflow and shows button labels', async ({ page }) => {
  await page.goto('/');
  const viewport = page.viewportSize();
  if (!viewport || viewport.width <= 760) test.skip();

  const layout = await page.evaluate(() => {
    const clearSpan = document.querySelector('#clearButton span');
    const copySpan = document.querySelector('#copyButton span');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
      clearLabelVisible: getComputedStyle(clearSpan).display !== 'none',
      copyLabelVisible: getComputedStyle(copySpan).display !== 'none'
    };
  });

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.clearLabelVisible).toBe(true);
  expect(layout.copyLabelVisible).toBe(true);
});

test('sliders trigger canvas rendering updates', async ({ page }) => {
  await uploadStandalone(page, 'test.png');
  const before = await page.locator('#previewCanvas').evaluate((el) => el.toDataURL('image/png'));

  await page.locator('#degradeSlider').fill('60');
  await page.locator('#mosquitoSlider').fill('40');
  await page.locator('#brightnessSlider').fill('30');
  await page.locator('#brightnessSlider').dispatchEvent('input');

  await expect.poll(async () => {
    return await page.locator('#previewCanvas').evaluate((el) => el.toDataURL('image/png'));
  }).not.toBe(before);
});

test('rejects corrupted image with valid PNG header', async ({ page }) => {
  await page.goto('/');
  const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  await page.locator('#fileInput').setInputFiles({
    name: 'corrupt.png',
    mimeType: 'image/png',
    buffer: fakePng
  });
  await expect(page.locator('#toast')).toContainText(/cannot be opened|열 수 없습니다/i, { timeout: 10_000 });
  await expect(page.locator('#controls')).toBeHidden();
});
