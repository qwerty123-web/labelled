// Copies the shared UI files from web/ into extension/ (run after editing i18n.js, render.js or ui.css).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
for (const f of ['i18n.js', 'render.js', 'ui.css']) {
  fs.copyFileSync(path.join(root, 'web', f), path.join(root, 'extension', f));
  console.log('copied', f);
}
console.log('Done. Reload the extension in chrome://extensions.');
