import puppeteer from 'puppeteer';
import fs from 'fs';

(async ()=>{
  const browser = await puppeteer.launch({ args: ['--no-sandbox','--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  const url = process.env.URL || 'http://localhost:5173/';
  console.log('NAV', url);
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
  await page.waitForTimeout(500);

  // Toggle HTML preview on (click the preview button)
  await page.evaluate(()=>{
    const btn = Array.from(document.querySelectorAll('button')).find(b => /HTMLプレビュー|HTML Preview|visibility/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForTimeout(200);

  // Uncheck all page checkboxes and check only page 2 (if exists)
  await page.evaluate(()=>{
    const labels = Array.from(document.querySelectorAll('label'));
    labels.forEach(l => {
      const inp = l.querySelector('input[type=checkbox]');
      if (inp) inp.checked = false;
    });
    const pageLabel = Array.from(labels).find(l => l.innerText && l.innerText.match(/Page\s*2|Page 2/));
    if (pageLabel) {
      const inp = pageLabel.querySelector('input[type=checkbox]');
      if (inp) inp.click();
    }
  });
  await page.waitForTimeout(200);

  // Build export doc from DOM according to selected sidebar checkboxes.
  const doc = await page.evaluate(()=>{
    try {
      const ordered = Array.from(document.querySelectorAll('.print-only .a4-wrapper[data-page-id]')).map(n => n.getAttribute('data-page-id'));
      const selectedIndexes = [];
      Array.from(document.querySelectorAll('label input[type=checkbox]')).forEach((i) => {
        const txt = i.parentElement && i.parentElement.innerText && i.parentElement.innerText.trim();
        if (i.checked) {
          const m = txt.match(/Page\s*(\d+)/i);
          if (m) selectedIndexes.push(parseInt(m[1],10)-1);
        }
      });
      if (selectedIndexes.length === 0) for (let i=0;i<ordered.length;i++) selectedIndexes.push(i);

      const parts = [];
      selectedIndexes.forEach(idx => {
        const pid = ordered[idx];
        if (!pid) return;
        const node = document.querySelector(`.screen-only .a4-wrapper[data-page-id="${pid}"]`) || document.querySelector(`.print-only .a4-wrapper[data-page-id="${pid}"]`);
        if (node) parts.push(node.outerHTML);
      });

      const headNodes = Array.from(document.querySelectorAll('head link[rel="stylesheet"], head style'));
      const headHTML = headNodes.map(n => n.outerHTML).join('\n');
      const container = document.createElement('div');
      container.innerHTML = parts.join('\n');
      Array.from(container.querySelectorAll('input, textarea, button, select, .no-print, .block-hover-controls')).forEach(n => n.remove());
      Array.from(container.querySelectorAll('img')).forEach(img => img.style.cursor = 'zoom-in');
      const extraScript = `document.addEventListener('click', (e)=>{ const img = e.target.closest && e.target.closest('img'); if(!img) return; const modal=document.createElement('div'); modal.style.position='fixed'; modal.style.inset='0'; modal.style.background='rgba(0,0,0,0.85)'; modal.style.display='flex'; modal.style.alignItems='center'; modal.style.justifyContent='center'; modal.style.zIndex=9999; const clone=document.createElement('img'); clone.src=img.src; clone.style.maxWidth='95%'; clone.style.maxHeight='95%'; modal.appendChild(clone); modal.addEventListener('click', ()=>modal.remove()); document.body.appendChild(modal); });`;
      const doc = `<!doctype html><html lang="ja"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Catalog Export</title>${headHTML}</head><body>${container.innerHTML}<script>${extraScript}<\/script></body></html>`;
      return doc;
    } catch (e) { return null; }
  });

  if (!doc) { console.error('EXPORT_BUILD_FAILED'); await browser.close(); process.exit(2); }
  fs.writeFileSync('/tmp/ui-export-captured.html', doc, 'utf-8');
  await page.screenshot({path:'/tmp/ui-export-snap.png', fullPage:true});
  console.log('WROTE /tmp/ui-export-captured.html and /tmp/ui-export-snap.png');
  await browser.close();
  process.exit(0);
})();
