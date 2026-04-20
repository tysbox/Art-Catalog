import fs from 'fs';

const filePath = 'index.html';
let content = fs.readFileSync(filePath, 'utf8');

const pwaTags = `<link rel='manifest' href='manifest.json'><meta name='theme-color' content='#000000'><script>if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(()=>console.log('SW registered')).catch(err=>console.log('SW failed',err))})}</script>`;

content = content.replace('<head>', `<head>${pwaTags}`);

fs.writeFileSync(filePath, content, 'utf8');
console.log('PWA tags injected into root index.html successfully!');
