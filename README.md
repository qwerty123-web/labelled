# Labelled: green and food claims, checked against proof

Labelled simplifies and verifies sustainability and food claims anywhere: product pages, ads, news articles and real product labels. One account has two profiles, switched with the toggle at the top right:

- **User** (shoppers and readers) gets a **rating out of 5 stars** with simple explanations, linked evidence, a Verify map, brand history warnings, better options and, for food and drink, a **Food facts** tab.
- **Advertiser** (brands) gets a **Credibility rating out of 5 stars**, what to fix, an honest AI rewrite, and the certifications or steps that would make their claims credible.

Each profile keeps its own checks, saved items, snapshots and drafts.

Labelled comes as:

| Part | What it is | Folder |
|---|---|---|
| Website | The main app; host it on Netlify (online, shared accounts) or run it locally | `web/`, `server/`, `netlify/` |
| Chrome extension | Check claims on any shopping site with a double-click | `extension/` |
| Windows app | One `Labelled.exe` that runs the server inside it, no Node needed | `desktop/` |
| Android app | Phone app that connects to the laptop running Labelled | `android/` |

Live checks use the **Claude API** or the **Gemini API** (with web search for evidence). Without a key, Labelled runs in **demo mode** with sample results.

**One account everywhere:** when the website is hosted on Netlify, the phone app, the Chrome extension and the Windows app can all use it. Log in with the same email on any of them to see the same checks, saved items, snapshots and drafts. No laptop or shared Wi-Fi is needed.

---

## 0. Put it online with Netlify (recommended)

1. Go to https://app.netlify.com → **Add new project** → **Import an existing project** → **GitHub** → pick this repo.
2. Netlify reads `netlify.toml`, so leave the build settings as they are. Under **Project name**, use **labelled-final** if it is free (the phone app opens `https://labelled-final.netlify.app` by default; any other name works, you just type it once in the app).
3. **Environment variables** → add `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) → **Deploy**.
4. Open `https://<your-name>.netlify.app/api/health`. It should show `"storage":"netlify"` and `"jobs":true` (and `"demo":false` if your key is set).

How it works on Netlify:

- `web/` is the website. `netlify/functions/api.mjs` runs the same API as the local server.
- Accounts, checks and screenshots are stored in **Netlify Blobs** (built in; nothing to set up). Data stays across deploys.
- Netlify stops normal function requests after about 10 seconds, but a live AI check with web search can take longer. So live checks, chat and complaint drafts run in a **background function** (`netlify/functions/job-background.mjs`, up to 15 minutes) and the website, app and extension wait for the result automatically.
- Without an API key the hosted site runs in demo mode, and the demo accounts work.

### Saving API credits

- **Same content, no second AI call:** results are cached for 14 days (`CACHE_DAYS`). Checking the same text, link, photo or PDF again (same mode and language) is instant and free.
- **Common terms come from the built-in glossary** (GOTS, FSC, carbon neutral, EPR...), so double-clicking them uses no AI call in English.
- **Chat does not search the web** unless you set `CHAT_SEARCH=1`.
- **Daily limit on live AI calls:** `LIVE_LIMIT_PER_USER` (default 60 per account per day) and `LIVE_LIMIT_TOTAL` (default 400 per site per day). Set these as environment variables on Netlify.
- Gemini models: `GEMINI_MODEL` (default `gemini-flash-latest`) and `GEMINI_FAST_MODEL` (default `gemini-flash-lite-latest`, used for short explanations and complaint drafts).

To point the other parts at the hosted site:

| Part | Where to set the address |
|---|---|
| Phone app | Opens `https://labelled-final.netlify.app` by default. Otherwise type your address on the first screen, or later in **Settings > Labelled address**. |
| Chrome extension | Popup → **Server address** → your Netlify address. Log in on that website in the same Chrome. |
| Windows app | Menu **Labelled > API key for live mode** → set `LABELLED_SITE=https://<your-name>.netlify.app` → save → **Labelled > Restart**. |

---

## 1. Run the website (5 minutes)

You need **Node.js 18 or newer**.

```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
# open .env and paste ONE key (see "API keys" below)
npm start
```

Open **http://localhost:3000**. You land on the login page.

**No API key or no internet?** Run `npm run demo`. Labelled shows sample results, so the demo never breaks on stage, and a bar at the top says demo mode is on. Present only live results as real verification.

**"Server is an older version" message?** An old Labelled server is still running. Stop it, then start again:

```bash
taskkill /F /IM node.exe      # Windows (macOS/Linux: press Ctrl+C in its terminal)
npm run demo                  # or npm start
```

Check http://localhost:3000/api/health shows `"version":4`, then press Ctrl+Shift+R on the website.

### API keys

Put **one** of these in `server/.env`:

| Provider | Line in `.env` | Get a key |
|---|---|---|
| Claude | `ANTHROPIC_API_KEY=...` | https://console.anthropic.com |
| Gemini | `GEMINI_API_KEY=...` | https://aistudio.google.com/apikey |

If both are set, Claude is used unless you add `AI_PROVIDER=gemini`. Optional model settings: `CLAUDE_MODEL`, `CLAUDE_FAST_MODEL`, `GEMINI_MODEL` (default `gemini-flash-latest`), `GEMINI_FAST_MODEL`. If your Gemini key cannot use Google Search, Labelled still checks the claims without search.

Never commit `.env`: it is in `.gitignore`.

### Demo accounts (one click on the login page)

| Account | Email | Password | Starts in |
|---|---|---|---|
| Demo user | priya@demo.labelled | demo1234 | User profile, with 3 sample checks and 2 saved items |
| Demo advertiser | arjun@demo.labelled | demo1234 | Advertiser profile, with 2 sample ad checks |

You can also sign up with any email. Passwords are stored hashed (scrypt).

## 2. Install the Chrome extension

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder.
   (Or download the zip from **Get the extension** on the website, unzip it, and load that folder.)
4. Pin the Labelled icon. The popup shows **LIVE**, **DEMO** or **OFFLINE** for the server.
5. **Log in on the website** (http://localhost:3000) in the same Chrome. The extension picks up your login and profile automatically. The website's "Get the extension" page shows **Extension connected**.

If the server runs somewhere else, change **Server address** in the extension popup to the same address you log in on.

## 3. Windows app

Download `Labelled-Windows.zip` (shared separately: it is too large for GitHub), unzip it and double-click **Labelled.exe**.

- If Windows says "Windows protected your PC", click **More info**, then **Run anyway** (the app is not code-signed).
- It starts in demo mode. For live checks: menu **Labelled > API key for live mode**, paste your key after `GEMINI_API_KEY=` or `ANTHROPIC_API_KEY=`, save, then **Labelled > Restart**.
- Data is saved in `%APPDATA%\Labelled`. The Chrome extension connects to the app while it is open.
- Close any old `npm run demo` server first, so the app can use port 3000.

Build it yourself (Windows, macOS or Linux, no Wine needed):

```bash
cd desktop
npm install
npm run build:win      # output: desktop/dist/Labelled-win32-x64
```

## 4. Android app

`web/downloads/Labelled.apk` (on the hosted site: `https://<your-name>.netlify.app/downloads/Labelled.apk`).

Install it (allow installs from this source; tap **Install anyway** if Play Protect warns) and open it.

- **Online (default):** it opens the hosted website, `https://labelled-final.netlify.app`. If your Netlify site has another name, type it on the first screen. Log in with the same account as on the website.
- **Laptop instead:** type the laptop address (for example `192.168.43.10:3000`; see the Windows app menu **Labelled > Phone app: laptop address**, or `ipconfig`). Phone and laptop must be on the same Wi-Fi or the phone's hotspot.

Works in the app: everything on the website, **live QR scanning** on the Scan page (allow the camera when asked), **Upload a file** (gallery, files or camera), PDF saved to Downloads/Labelled, WhatsApp/Gmail sharing with the PDF attached, and **Listen** (phone voice). Change the address in **Settings > Laptop address**.

Live camera: the hosted site is https, so the camera works directly. For a laptop on plain http, browsers block the camera, so the app loads Labelled through a small connection inside the phone (http://localhost) that passes everything to the laptop.

Build it yourself (Ubuntu/Debian, no Android Studio):

```bash
sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
android/build.sh       # output: android/build/Labelled.apk
```

## 5. How to use

| Action | What happens |
|---|---|
| **Check a claim** page | Paste text or a link, or **Upload a file** (label photo, PDF or text file) |
| **Double-click** anywhere on a page (extension) | Selection mode starts (banner at the top) |
| Select text | The panel opens with the rating |
| **Select area**, then drag | Checks a picture, label or ad image (screenshot crop) |
| Double-click a **certificate or technical word** (GOTS, FSC, EPR, carbon neutral...) | A small "in simple words" card |
| Right-click → **Check with Labelled** | Checks the selected text or the image |
| **Alt+Shift+L** | Start selection mode with the keyboard |
| User / Advertiser toggle (website, popup, panel) | Switch profile |

**User tabs:** Rating · Simple words · Verify (rating map) · Evidence (numbered sources with links) · Brand history · Food facts (food and drink only) · Better options
**Actions:** Save · Snapshot · Draft complaint · WhatsApp PDF · Gmail PDF · Download PDF · Listen

### Food and drink labels

Upload a photo, PDF or text of a food label (or use the **Food label** sample). The **Food facts** tab shows:

- the key ingredient % against the FSSAI minimum (fruit drinks need at least 10% fruit),
- sugar per pack in teaspoons,
- nutrition with UK FSA traffic-light levels (Low / Medium / High),
- ingredients in label order and additives (INS codes) in plain words,
- food claims such as "natural" or "no added preservatives" checked against the FSSAI (Advertising and Claims) Regulations, 2018.

In demo mode a fictional mango drink is shown; with an API key, real labels are read.

### Sharing as a PDF report

**WhatsApp PDF**, **Gmail PDF** and **Download PDF** build a full A4 report: product or ad details, source link, who checked it and when, the star rating and score breakdown, every claim with its meaning, result, rule checked, evidence links and effect, the rating map, the evidence list, brand history, food facts, better options and terms. Links in the PDF are clickable, and it works in all 6 languages.

- On a phone (browser or Android app), the share sheet or WhatsApp/Gmail opens with the PDF attached.
- On a laptop, the PDF downloads and WhatsApp Web or a Gmail draft opens; attach the downloaded file.
- In the extension, these buttons open the report page on the website with the same three buttons.
- When the server is not on localhost, the message also includes a link to the report page.

## 6. Website pages

- **Login / sign up:** intro on the left, form on the right; pick User or Advertiser.
- **Home:** your checks as cards (coloured star rating, source, date) and the extension card.
- **User profile:** Check (text, link or file), Scan (camera with QR detection, or a label photo), Proof Locker (time-stamped snapshots with SHA-256 fingerprint, version compare, editable complaint drafts, all checks), Saved.
- **Advertiser profile:** Check an ad (text, image or file), Past checks, Saved.
- **How to use:** step-by-step walkthrough with **Listen** (read aloud). Opens on first login for each profile; replay it from the sidebar or Settings.
- **Chatbot:** the round button at the bottom right on every page.
- **Settings:** account, profile, 6 languages (English, Hindi, Kannada, Marathi, Telugu, Tamil), light/dark, read results aloud, log out, delete data.

## 7. How the rating works

```
Score (0-100) = claim clarity (20) + independent proof (35) + meets standards (25) + brand record (20)
Stars = score / 20, rounded to the nearest half star (42/100 = 2 stars)
Labels: 4.5+ Strong proof · 3.5-4 Good proof · 2.5-3 Some proof · 1.5-2 Weak proof · 0-1 Little or no proof
Star colours: green 4-5 · amber 3-3.5 · orange 2-2.5 · red below 2
```

**Verify map:** each claim is linked to the part of the rating it moved.
- Confirmed claim: raises proof and clarity (and standards, if it names a number or certificate).
- Clear claim: raises clarity; proof shown as "not proven yet".
- Vague claim: lowers clarity and proof.
- Not confirmed: lowers proof (and standards, if it names a number or certificate).
- Brand history: raises or lowers brand record.

**Evidence:** every source is numbered (E1, E2...) with its name and a link, plus the claims it backs. Rules and standards link to their official pages (CCPA 2024 guidelines, ASCI green claims guidelines, CPCB EPR portal, GOTS, GRS, FTC Green Guides, EU green claims, OEKO-TEX, FSC, FSSAI claims regulations and fruit drink standards, UK FSA front-of-pack guidance).

Safety rules built in:
- The server recomputes the score from the four parts, so it always adds up.
- In live mode, source links are kept **only** if they came from the AI's web search results (no made-up URLs).
- A brand warning is shown only when it has a real source.
- Labelled says "not confirmed", never "false", unless a regulator or court ruled.

## 8. Project structure

```
server/     app.js (the API), server.js (local server), netlify-env.js
            lib/claude.js (Claude and Gemini), prompts.js, demo.js (sample data), store.js (file or Netlify Blobs storage)
netlify/    functions/api.mjs (API on Netlify), functions/job-background.mjs (long AI checks)
netlify.toml  Netlify settings (publish web/, functions, headers)
web/        index.html, app.js, report.js (PDF report), styles.css, assets/ (logo), downloads/ (extension zip, APK)
            vendor/ (jsPDF, html2canvas, jsQR, pdf.js), plus shared i18n.js, render.js, ui.css
extension/  manifest.json, background.js, content.js, popup.*, panel.css, icons/
desktop/    main.js (Windows app shell), build.js, icon.*
android/    AndroidManifest.xml, src/ (MainActivity.java), res/ (icons), build.sh
```

`i18n.js`, `render.js` and `ui.css` are shared. Edit them in `web/`, then run `npm run sync` in `server/` to copy them into `extension/`, and reload the extension.

## 9. Demo tips for judges

1. Click **Demo user** on the login page. Walk through **How to use** with **Listen**.
2. On **Check a claim**, click **Food label** (or upload a food label photo) → star rating, then **Food facts**, **Verify** and **Evidence**.
3. Open a shopping page, **double-click**, select the product's green claims → star rating in the extension panel.
4. Double-click **"carbon neutral"** or **"GOTS"** → simple-words card.
5. Click **Snapshot**, then **Draft complaint** → opens the Proof Locker with an editable complaint.
6. Share the result as a **WhatsApp PDF**.
7. Switch to **Advertiser** (top right) and check an ad → Credibility rating and honest rewrite. Note the data is separate.
8. Change the language to Kannada or Hindi and press **Listen**.

## Notes

- **Live QR scanning** (Scan page): point the camera at a QR code; it is found in about a second, with a green flash. Links are checked as product pages; plain text is checked as a claim. Works on the laptop (website and Windows app) and in the Android app. In a phone's normal browser over plain `http` the camera is blocked, so use the Android app or **Upload photo**.
- Read-aloud uses the voices installed in the browser or phone. Hindi is common; other Indian languages depend on the device.
- Data is stored in Netlify Blobs when hosted, in `server/data/db.json` when run locally, and in `%APPDATA%\Labelled\data` in the Windows app (unless it uses `LABELLED_SITE`). The demo accounts are recreated if missing.
- Demo data uses fictional brands (Vireo Active, TerraFit, NorthLeaf, Terra & Co., Sunny Orchards).
- Third-party libraries in `web/vendor/` keep their own licences (see the licence files there).
