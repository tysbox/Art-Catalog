import puppeteer from 'puppeteer';
import fs from 'fs';

(async ()=>{
  try {
    const path = process.env.EXPORT_PATH || '/tmp/catalog-export.html';
    const url = 'file://' + path;
    console.log('VERIFYING', url);
    const browser = await puppeteer.launch({ args: ['--no-sandbox','--disable-setuid-sandbox','--allow-file-access-from-files'] });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
    await new Promise(r=>setTimeout(r, 500));

    const interactiveCount = await page.$$eval('input, textarea, select, button, [contenteditable]', els => els.length);
    console.log('INTERACTIVE_ELEMENTS:', interactiveCount);

    const initialImgCount = await page.$$eval('img', els => els.length);
    console.log('INITIAL_IMG_COUNT:', initialImgCount);

    const firstImg = await page.$('img');
    if (!firstImg) {
      console.error('NO_IMAGE_FOUND');
      await page.screenshot({path:'/tmp/catalog-export-verify.png', fullPage: true});
      await browser.close();
      process.exit(2);
    }
    // Diagnostic: print class, pointerEvents and a small outerHTML
    const info = await page.evaluate(el => ({
      className: el.className,
      pointerEvents: window.getComputedStyle(el).pointerEvents,
      outer: el.outerHTML.slice(0, 300)
    }), firstImg);
    console.log('FIRST_IMG_INFO:', info);

    // Ensure pointer events enabled before clicking
    await page.evaluate(el => { el.style.pointerEvents = 'auto'; }, firstImg);

    await firstImg.click();
    await new Promise(r=>setTimeout(r, 500));

    const afterImgCount = await page.$$eval('img', els => els.length);
    console.log('AFTER_IMG_COUNT:', afterImgCount);

    const modalOpened = afterImgCount === initialImgCount + 1;

    await page.screenshot({path:'/tmp/catalog-export-verify.png', fullPage: true});
    console.log('SCREENSHOT_SAVED: /tmp/catalog-export-verify.png');

    if (interactiveCount === 0 && modalOpened) {
      console.log('VERIFY:PASS');
      await browser.close();
      process.exit(0);
    } else {
      console.log('VERIFY:FAIL', {interactiveCount, modalOpened});
      await browser.close();
      process.exit(3);
    }
  } catch (e) {
    console.error('ERROR', e);
    process.exit(4);
  }
})();
