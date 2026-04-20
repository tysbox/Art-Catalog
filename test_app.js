const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  try {
    await page.goto('http://localhost:3001', { waitUntil: 'networkidle2', timeout: 10000 });
    const html = await page.content();
    if (html.includes('root') && html.includes('Catalog') && html.includes('Builder')) {
      console.log('✅ APP LOADS');
      console.log('Has Export HTML button:', html.includes('Export HTML'));
      console.log('Has HTMLプレビュー:', html.includes('HTMLプレビュー'));
    } else {
      console.log('❌ APP NOT LOADED');
    }
  } catch (e) {
    console.log('❌ SERVER ERROR:', e.message);
  }
  await browser.close();
})();
