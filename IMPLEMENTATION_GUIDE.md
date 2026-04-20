# HTML Export Feature - Implementation Guide

**Status**: Feature NOT yet implemented. App is stable and working.  
**Last Updated**: 2026-01-25 03:30  
**Prepared By**: GitHub Copilot  
**For**: Next Developer

---

## 1. Quick Summary

The catalog builder app needs an **HTML Export** feature that allows users to:
- Select specific pages in preview mode
- Export selected pages as standalone HTML (non-editable)
- Include a magnifier modal for zooming images
- Trigger downloads with a button

**Current Status**:
- ✅ App is fully functional and stable
- ❌ HTML export feature NOT implemented
- 📝 This guide provides step-by-step implementation instructions

**Why This Guide Exists**: Previous attempts to implement this feature broke the app's display. This guide documents lessons learned and provides safe implementation patterns.

---

## 2. Architecture Overview

### App Structure (index.html - 890 lines)
```
React App
├── State Management
│   ├── pages[] - catalog pages
│   ├── activePageIdx - current page
│   ├── htmlPreview - boolean (true = preview mode)
│   ├── selectedPages[] - user-selected page indices
│   ├── zoom - zoom level
│   └── magnifier - modal state
├── BLOCKS object - render methods for each block type
├── Sidebar - page/block management
├── Main View
│   ├── Edit Mode (single page with zoom)
│   └── HTMLPreview Mode (all selected pages visible)
└── Print-only DOM - separate tree for PDF export
```

### Two Rendering Paths

**Edit Mode** (htmlPreview === false):
- Shows single active page with zoom controls
- Editable blocks with full controls
- Used during catalog creation/editing

**Preview Mode** (htmlPreview === true):
- Shows all pages in read-only view
- Smaller thumbnails, scrollable
- Users select which pages to export
- Export button appears in this mode

### DOM Structure for Export

The main view uses this structure:
```html
<main class="flex-1 overflow-auto">
  <div class="space-y-4">
    {selectedPages.map((pageIdx) => (
      <div class="a4-wrapper" key={pageIdx}>
        {/* Page content rendered here */}
      </div>
    ))}
  </div>
</main>
```

**Key Point**: When exporting, you need to:
1. Find all `.a4-wrapper` elements inside `main`
2. Clone each one
3. Remove Tailwind classes that break layout
4. Replace input elements with text values
5. Inject magnifier script

---

## 3. Implementation Steps

### Step 1: Add Export Button (15 minutes)

**Location**: Find the "Export PDF" button in the preview controls

**Search for**: `Export PDF` button code (around line 745)

**After that button, add this**:
```jsx
{selectedPages.length > 0 && (
  <button
    onClick={handleExportHTML}
    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center gap-2 transition"
  >
    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
      download
    </span>
    Export HTML
  </button>
)}
```

**Test**: 
- Toggle preview mode ON
- Select some pages using checkboxes
- Button should appear
- Verify button disappears when no pages selected

**Do NOT proceed to Step 2 until this button works correctly.**

---

### Step 2: Create Export Handler (30 minutes)

**Location**: Add this function to the App component (before return statement)

**Important**: This is vanilla JavaScript wrapped in a React handler. Keep it readable - do NOT minify.

```jsx
const handleExportHTML = useCallback(() => {
  try {
    // 1. Get all visible page wrappers
    const mainElement = document.querySelector('main');
    if (!mainElement) {
      alert('Cannot find main element');
      return;
    }
    
    const pageWrappers = Array.from(mainElement.querySelectorAll('.a4-wrapper'));
    if (pageWrappers.length === 0) {
      alert('No pages found to export');
      return;
    }

    // 2. Process each page
    const processedPages = pageWrappers.map((wrapper) => {
      // Clone the entire wrapper
      const clone = wrapper.cloneNode(true);
      
      // 3. Remove all Tailwind classes that break layout
      const removeClassPatterns = [
        'overflow-', 'flex', 'grid', 'relative', 'absolute',
        'top-', 'left-', 'right-', 'bottom-', 'w-', 'h-',
        'max-w-', 'max-h-', 'min-w-', 'min-h-',
        'p-', 'm-', 'space-', 'gap-', 'divide-',
        'hidden', 'block', 'inline'
      ];
      
      const allElements = [clone, ...clone.querySelectorAll('*')];
      allElements.forEach(el => {
        const classString = el.className;
        if (typeof classString !== 'string') return;
        
        const classes = classString.split(' ');
        const filteredClasses = classes.filter(cls => {
          return !removeClassPatterns.some(pattern => cls.startsWith(pattern));
        });
        
        el.className = filteredClasses.join(' ');
      });

      // 4. Replace input elements with text values
      const inputs = clone.querySelectorAll('input, textarea');
      inputs.forEach((inp) => {
        const value = inp.value || inp.textContent || '';
        const textNode = document.createTextNode(value);
        
        // Create a span to hold the text with same styling
        const span = document.createElement('span');
        span.style.display = 'block';
        span.style.fontSize = window.getComputedStyle(inp).fontSize;
        span.style.fontFamily = window.getComputedStyle(inp).fontFamily;
        span.style.lineHeight = window.getComputedStyle(inp).lineHeight;
        span.appendChild(textNode);
        
        inp.parentNode.replaceChild(span, inp);
      });

      // 5. Make images clickable with magnifier
      const images = clone.querySelectorAll('img');
      images.forEach((img) => {
        img.style.cursor = 'pointer';
        img.setAttribute('onclick', 'openImageMagnifier(event)');
      });

      return clone;
    });

    // 6. Build HTML document
    const htmlContent = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Catalog Export</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Inter, sans-serif; background: #f5f5f5; padding: 20px; }
    .a4-wrapper { width: 794px; min-height: 1123px; margin: 20px auto; background: white; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); overflow: auto; }
    .a4-wrapper img { max-width: 100%; height: auto; }
    
    /* Magnifier Modal */
    .magnifier-modal { 
      display: none; 
      position: fixed; 
      top: 0; 
      left: 0; 
      width: 100%; 
      height: 100%; 
      background: rgba(0,0,0,0.8); 
      z-index: 9999; 
      justify-content: center; 
      align-items: center; 
    }
    .magnifier-modal.active { display: flex; }
    .magnifier-modal img { 
      max-width: 90vw; 
      max-height: 90vh; 
      object-fit: contain; 
    }
    .magnifier-close { 
      position: absolute; 
      top: 20px; 
      right: 20px; 
      font-size: 32px; 
      color: white; 
      cursor: pointer; 
      background: none; 
      border: none; 
    }
  </style>
</head>
<body>
  <div id="magnifier-modal" class="magnifier-modal">
    <button class="magnifier-close" onclick="closeMagnifier()">&times;</button>
    <img id="magnifier-image" src="" />
  </div>

  <div id="pages-container">
    ${processedPages.map(page => page.outerHTML).join('')}
  </div>

  <script>
    function openImageMagnifier(event) {
      event.preventDefault();
      const modal = document.getElementById('magnifier-modal');
      const img = document.getElementById('magnifier-image');
      img.src = event.target.src;
      modal.classList.add('active');
    }

    function closeMagnifier() {
      const modal = document.getElementById('magnifier-modal');
      modal.classList.remove('active');
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMagnifier();
    });
  </script>
</body>
</html>`;

    // 7. Create blob and trigger download
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `catalog-export-${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    console.log('✅ HTML exported successfully');
  } catch (error) {
    console.error('Export error:', error);
    alert('Error exporting HTML: ' + error.message);
  }
}, []);
```

**Testing Checklist**:
- [ ] Button click doesn't break the app
- [ ] Browser downloads an HTML file
- [ ] File opens in browser (not blank)
- [ ] Page content is visible
- [ ] Text fields show values (not empty)
- [ ] Can scroll through exported pages

**If Export Button Fails**:
1. Check browser console for errors (F12)
2. Verify `mainElement` querySelector returns an element
3. Verify page wrappers are found
4. Restore from `index.html.STABLE` backup if needed

---

### Step 3: Test Magnifier Functionality (10 minutes)

**Test in Exported HTML**:
1. Export pages to HTML
2. Open exported file in browser
3. Click on an image
4. Magnifier modal should appear
5. Modal should be closeable with X button or ESC key
6. Close modal and click another image

**Known Issues**:
- If images don't enlarge: Check image `onclick` attributes in exported HTML
- If modal is stuck: Verify `closeMagnifier()` function is defined
- If modal closes immediately: Check event.preventDefault() is working

---

## 4. Critical Implementation Rules

### ❌ DO NOT:
- Use minified code during development (makes debugging impossible)
- Keep Tailwind classes in exported HTML (they break layout)
- Forget to read input.value explicitly (it's not in DOM attributes)
- Leave template literals unterminated (causes parse errors)
- Try to test without opening browser console (F12)

### ✅ DO:
- Test each step independently before combining
- Keep browser console open during development (F12)
- Create backups before making changes
- Use `console.log()` liberally for debugging
- Test in actual browser, not just assume it works

---

## 5. Troubleshooting Guide

### Problem: "Cannot find main element"
**Cause**: Main element selector is wrong or page structure changed  
**Fix**: 
```javascript
// Debug: log what we find
const main = document.querySelector('main');
console.log('Main element:', main);
console.log('Wrappers found:', main?.querySelectorAll('.a4-wrapper').length);
```

### Problem: Exported HTML is blank
**Cause**: Tailwind classes still present, or clone process failed  
**Fix**:
1. Inspect exported HTML with browser DevTools
2. Check if text content is there (inspect elements)
3. If text is hidden: issue is CSS, verify class removal worked
4. If text is missing: issue is cloning, verify input.value read correctly

### Problem: Images don't enlarge when clicked
**Cause**: onclick attribute not set, or script not loaded  
**Fix**:
1. In exported HTML, inspect image element
2. Check if `onclick="openImageMagnifier(event)"` is present
3. Open browser console and manually test: `openImageMagnifier({target: img})`
4. Verify script block is present in HTML

### Problem: App becomes unresponsive after adding export code
**Cause**: Likely unterminated template literal or JSX syntax error  
**Fix**:
1. Check for red squiggly lines in editor
2. Verify all backticks ` are paired
3. Verify `<\/script>` is properly escaped in strings
4. Restore from `index.html.STABLE` and try again
5. Add code in smaller chunks and test

### Problem: Export button doesn't appear
**Cause**: htmlPreview is false or selectedPages is empty  
**Fix**:
```javascript
// Debug: check state
console.log('htmlPreview:', htmlPreview);
console.log('selectedPages:', selectedPages);
// Button should appear when BOTH are true
```

---

## 6. File Inventory

### Current Working Files
```
/Users/tysbox/Desktop/newcatalog-builder/
├── index.html                      (890 lines - STABLE, working)
├── index.html.STABLE              (backup of working version)
├── index.html.BACKUP.2026-01-25   (earlier backup)
├── package.json                    (Vite config)
├── vite.config.ts                 (Vite settings)
├── README.md                       (project readme)
└── IMPLEMENTATION_GUIDE.md         (this file)
```

### DO NOT USE (Failed Attempts)
```
├── index.html.WITH_EXPORT         (BROKEN - app doesn't display)
```

---

## 7. Development Environment

### To Test Locally
```bash
cd /Users/tysbox/Desktop/newcatalog-builder
npm run dev
# Opens on http://localhost:3001
```

### Verification Steps
1. App loads without errors
2. Can create/edit pages
3. Can switch to preview mode (button top-right)
4. Can select pages with checkboxes
5. Export HTML button appears
6. Clicking export downloads file
7. Downloaded file opens and displays content

---

## 8. Expected Behavior After Implementation

### User Flow:
1. User creates a catalog with multiple pages
2. Clicks "Preview" button in top-right
3. Pages display in read-only preview mode
4. User checks boxes next to pages they want to export
5. "Export HTML" button appears (with Export PDF button)
6. User clicks "Export HTML"
7. Browser downloads `catalog-export-2026-01-25.html`
8. User opens file in browser
9. User sees all selected pages
10. User clicks any image to open magnifier modal
11. User clicks X or presses ESC to close magnifier
12. User can scroll through all pages

### Expected Output:
- Clean, readable HTML with proper styling
- All text values displayed (not blanks)
- All images visible with click-to-magnify functionality
- Consistent A4 page layout
- Proper scroll behavior
- No JavaScript errors in console

---

## 9. Next Steps (If Implementation Succeeds)

Once HTML export works, consider:
1. Add image compression options
2. Add CSS minification to reduce file size
3. Add page numbering to exported pages
4. Add custom header/footer to exported HTML
5. Add CSS print styles for "Export to PDF" from exported HTML

---

## 10. Contact / Questions

If implementation fails:
1. Check browser console for JavaScript errors
2. Verify all steps completed correctly
3. Restore from `index.html.STABLE`
4. Review this guide for missed steps
5. Check file backup exists before making changes

**Critical**: Always backup index.html before making changes:
```bash
cp index.html index.html.backup.$(date +%s)
```

---

**End of Implementation Guide**

*This guide was created after 7+ failed implementation attempts. It documents lessons learned and provides a safe path forward. Follow these steps in order and test thoroughly at each stage.*
