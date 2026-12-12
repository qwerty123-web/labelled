// Builds Labelled for Windows (x64) into desktop/dist/Labelled-win32-x64 and a zip next to it.
// Works on Windows, macOS or Linux (no Wine needed: the icon is set with resedit).
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const STAGE = path.join(__dirname, 'stage');
const OUT = path.join(__dirname, 'dist');
const VERSION = require('./package.json').version;
const ELECTRON = require('./package.json').devDependencies.electron;

function copy(src, dst, skip = () => false) {
  const st = fs.statSync(src);
  if (skip(src)) return;
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f), skip); }
  else { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
}

(async () => {
  fs.rmSync(STAGE, { recursive: true, force: true });
  fs.mkdirSync(STAGE, { recursive: true });
  // app files: the desktop shell, the server (without data or keys) and the website
  copy(path.join(__dirname, 'main.js'), path.join(STAGE, 'desktop', 'main.js'));
  copy(path.join(__dirname, 'icon.png'), path.join(STAGE, 'desktop', 'icon.png'));
  copy(path.join(ROOT, 'server'), path.join(STAGE, 'server'), (p) => /[\\/]server[\\/](data|\.env)$/.test(p) || /\.env$/.test(p));
  copy(path.join(ROOT, 'web'), path.join(STAGE, 'web'));
  if (!fs.existsSync(path.join(STAGE, 'server', 'node_modules', 'express'))) execSync('npm install --omit=dev --no-audit --no-fund', { cwd: path.join(STAGE, 'server'), stdio: 'inherit' });
  fs.writeFileSync(path.join(STAGE, 'package.json'), JSON.stringify({ name: 'labelled', productName: 'Labelled', version: VERSION, main: 'desktop/main.js', description: 'Labelled', author: 'Labelled team' }, null, 2));

  const { packager } = require('@electron/packager');
  const [dir] = await packager({
    dir: STAGE, out: OUT, overwrite: true, platform: 'win32', arch: 'x64',
    electronVersion: ELECTRON, name: 'Labelled', executableName: 'Labelled', asar: false, prune: false,
    appVersion: VERSION, appCopyright: 'Labelled team', win32metadata: { CompanyName: 'Labelled team' }
  });

  // keep English and Indian-language Chromium locales only (smaller download)
  const keep = new Set(['en-US.pak', 'en-GB.pak', 'hi.pak', 'kn.pak', 'mr.pak', 'te.pak', 'ta.pak']);
  const loc = path.join(dir, 'locales');
  for (const f of fs.readdirSync(loc)) if (!keep.has(f)) fs.rmSync(path.join(loc, f));

  // set the exe icon and version info without Wine
  const ResEdit = require('resedit');
  const exePath = path.join(dir, 'Labelled.exe');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1;
  const glang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, glang, ico.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const [a, b, c] = VERSION.split('.').map(Number);
    vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
    vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: 'Labelled', FileDescription: 'Labelled', CompanyName: 'Labelled team', OriginalFilename: 'Labelled.exe', InternalName: 'Labelled' });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));

  fs.writeFileSync(path.join(dir, 'README.txt'), [
    'Labelled for Windows',
    '',
    '1. Double-click Labelled.exe. If Windows shows "Windows protected your PC", click More info, then Run anyway (the app is not code-signed).',
    '2. Log in with a demo account (shown on the login page) or sign up.',
    '3. Demo mode shows sample results. For live checks: menu Labelled > API key for live mode, paste your key after ANTHROPIC_API_KEY=, save, then Labelled > Restart.',
    '4. Chrome extension: in the app open Get the extension and follow the steps. It connects to this app while it is open.',
    '',
    'Your accounts and checks are saved in %APPDATA%\\Labelled.',
    ''
  ].join('\r\n'));
  console.log('Built:', dir);
})().catch((e) => { console.error(e); process.exit(1); });
