import puppeteer from 'puppeteer';

(async () => {
  try {
    const browser = await puppeteer.launch({ args: ['--no-sandbox','--disable-setuid-sandbox'] });
    const page = await browser.newPage();

    page.on('console', msg => {
      const args = msg.args().map(a => a._remoteObject && a._remoteObject.value !== undefined ? a._remoteObject.value : String(a));
      console.log('CONSOLE[' + msg.type() + ']:', ...args);
    });

    page.on('pageerror', err => console.log('PAGEERROR:', err.toString()));

    page.on('response', res => {
      if (res.status() >= 400) console.log('HTTP_ERROR:', res.status(), res.url());
    });

    const url = process.env.URL || 'http://localhost:5173/';
    console.log('NAVIGATING TO', url);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
    await new Promise(r => setTimeout(r, 1000));

    const html = await page.evaluate(() => document.documentElement.outerHTML);
    console.log('HTML_LENGTH:', html.length);

    await page.screenshot({ path: '/tmp/catalog_screenshot.png', fullPage: true });
    console.log('SCREENSHOT_SAVED: /tmp/catalog_screenshot.png');

    await browser.close();
  } catch (e) {
    console.error('TRACE_ERROR:', e);
    process.exit(2);
  }
})();
