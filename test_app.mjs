import puppeteer from 'puppeteer';
(async () => {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  try {
    await page.goto('http://localhost:3001', { waitUntil: 'networkidle2', timeout: 10000 });
    const html = await page.content();
    if (html.includes('root') && html.includes('Builder')) {
      console.log('✅ APP LOADS');
      console.log('Export HTML:', html.includes('Export HTML'));
    } else {
      console.log('❌ APP NOT LOADED');
    }
  } catch (e) {
    console.log('❌ SERVER ERROR:', e.message);
  }
  await browser.close();
})();
