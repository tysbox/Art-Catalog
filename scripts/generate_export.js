import puppeteer from 'puppeteer';
import fs from 'fs';

(async ()=>{
  try {
    const url = process.env.URL || 'http://localhost:5173/';
    const browser = await puppeteer.launch({ args: ['--no-sandbox','--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    console.log('NAVIGATING TO', url);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
    await new Promise(r=>setTimeout(r,500));

    const doc = await page.evaluate(() => {
      try {
        const headNodes = Array.from(document.querySelectorAll('head link[rel="stylesheet"], head style'));
        const headHTML = headNodes.map(n => n.outerHTML).join('\n');

        const printContainer = document.querySelector('.print-only .print-pages');
        let bodyPagesHTML = '';
        const screenNodes = Array.from(document.querySelectorAll('.screen-only .a4-wrapper'));
        if (screenNodes && screenNodes.length > 0) {
          bodyPagesHTML = screenNodes.map(n=>n.outerHTML).join('\n');
        } else if (printContainer) {
          bodyPagesHTML = printContainer.innerHTML;
        } else {
          const sheetNodes = Array.from(document.querySelectorAll('.print-only .sheet-wrapper'));
          bodyPagesHTML = sheetNodes.map(n => n.outerHTML).join('\n');
        }

        // Sanitization helper: convert inputs/selects/textareas into static text and strip interactive bits
        const sanitize = (html) => {
          try {
            const container = document.createElement('div');
            container.innerHTML = html;

            Array.from(container.querySelectorAll('.no-print, .block-hover-controls, button, input[type=file], input[type=checkbox], input[type=radio], option')).forEach(n => n.remove());

            Array.from(container.querySelectorAll('input, textarea')).forEach(i => {
              const span = document.createElement('div');
              span.className = 'exported-field';
              span.style.whiteSpace = 'pre-wrap';
              span.textContent = i.value || i.placeholder || '';
              i.parentNode.replaceChild(span, i);
            });
            Array.from(container.querySelectorAll('select')).forEach(s => {
              const span = document.createElement('div');
              span.className = 'exported-field';
              span.textContent = (s.options[s.selectedIndex] && s.options[s.selectedIndex].text) || '';
              s.parentNode.replaceChild(span, s);
            });

            const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, null, false);
            while (walker.nextNode()) {
              const el = walker.currentNode;
              el.removeAttribute('draggable');
              el.removeAttribute('contenteditable');
              Array.from(el.attributes).forEach(a => { if (a.name && a.name.startsWith('on')) el.removeAttribute(a.name); });
            }
            Array.from(container.querySelectorAll('img')).forEach(img => { img.style.cursor = 'zoom-in'; });

            return container.innerHTML;
          } catch (e) {
            return html;
          }
        };

        const sanitized = sanitize(bodyPagesHTML);

        const extraScript = `document.addEventListener('click', (e)=>{ const img = e.target.closest && e.target.closest('img'); if(!img) return; const modal=document.createElement('div'); modal.style.position='fixed'; modal.style.inset='0'; modal.style.background='rgba(0,0,0,0.85)'; modal.style.display='flex'; modal.style.alignItems='center'; modal.style.justifyContent='center'; modal.style.zIndex=9999; const clone=document.createElement('img'); clone.src=img.src; clone.style.maxWidth='95%'; clone.style.maxHeight='95%'; modal.appendChild(clone); modal.addEventListener('click', ()=>modal.remove()); document.body.appendChild(modal); });`;

        const doc = `<!doctype html><html lang="ja"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Catalog Export</title>${headHTML}</head><body>${sanitized}<script>${extraScript}<\/script></body></html>`;
        return doc;
      } catch (e) {
        return { error: String(e) };
      }
    });

    if (!doc) throw new Error('No doc returned');
    if (typeof doc === 'object' && doc.error) throw new Error(doc.error);

    fs.writeFileSync('/tmp/catalog-export.html', doc, 'utf-8');
    fs.writeFileSync('catalog-export.html', doc, 'utf-8');
    console.log('WROTE /tmp/catalog-export.html and ./catalog-export.html');

    await browser.close();
  } catch (e) {
    console.error('ERROR', e);
    process.exit(2);
  }
})();
