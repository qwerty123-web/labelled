# Labelled: Is it really green?

Labelled simplifies and verifies sustainability claims anywhere: product pages, ads, news articles and real product labels. It has two users:

- **Shoppers and readers** get a **Green Score** with simple explanations, evidence from public sources, brand history warnings and better options.
- **Advertisers and brands** get a **Credibility Score**, what to fix, an honest AI rewrite, and the certifications or steps that would make their claims credible.

It comes as a **website** (scan, check, Proof Locker, chat, settings) plus a **Chrome extension** you use while browsing. All AI runs through the **Claude API** (with web search for live evidence).

---

## 1. Run it (5 minutes)

You need **Node.js 18 or newer**.

```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
# open .env and paste your key:  ANTHROPIC_API_KEY=sk-ant-...
npm start
```

Open **http://localhost:3000**.

**No API key or no internet?** Run `npm run demo` (or start without a key). Labelled runs in **demo mode** with realistic sample results, so your demo never breaks on stage. A yellow bar shows when demo mode is on.

## 2. Install the extension

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder.
   (Or download the zip from the website's home page, unzip it, and load that folder.)
4. Pin the Labelled icon. The popup shows **LIVE**, **DEMO** or **OFFLINE** for the server.

If you deploy the server somewhere else, change **Server address** in the extension popup.

## 3. How to use

| Action | What happens |
|---|---|
| **Double-click** anywhere on a page | Selection mode starts (banner at the top) |
| Select text | The panel opens with the Green Score |
| **Select area**, then drag | Checks a picture, label or ad image (screenshot crop) |
| Double-click a **certificate or technical word** (GOTS, FSC, EPR, carbon neutral, biodegradable...) | A small "in simple words" card |
| Right-click → **Check with Labelled** | Checks the selected text or the image |
| **Alt+Shift+L** | Start selection mode with the keyboard |
| Mode button in the panel or popup | Switch between **Shopper** and **Advertiser** |

**Panel tabs:** Score · Evidence (graph + sources) · Simple words · Verify · Brand history · Better options
**Panel actions:** Save · Snapshot · Draft complaint · Email to me · WhatsApp to me · Listen

**Colours:** green = confirmed by public evidence · blue = clear, specific claim (proof not found yet) · yellow = vague words · red = not confirmed or flagged.

## 4. Website pages

- **Home:** what Labelled is, download the extension, install steps.
- **Check:** paste text or a link.
- **Scan:** live camera with QR detection, or upload a photo of a label.
- **Advertiser:** check ad copy or an ad image before publishing.
- **Proof Locker:** time-stamped snapshots with a SHA-256 fingerprint, version compare, complaint drafts (edit, copy, email, download, links to file online), and all past checks.
- **Saved:** your "cart" of saved products; items expire automatically (7 to 90 days, set in Settings). Send them to yourself by email or WhatsApp.
- **Ask Labelled:** chatbot (WhatsApp bot planned next).
- **How to use:** manual with a **Listen** button (read aloud).
- **Settings:** 6 languages (English, Hindi, Kannada, Marathi, Telugu, Tamil), light/dark, read results aloud, default mode, saved-item expiry, delete all data.

## 5. How it works

```
Extension (selected text / area screenshot)  or  Website (text, link, camera, photo)
  → Labelled server (Node + Express)
  → Claude API + web search: extract claims, simplify, verify against public sources
  → Rules: CCPA Greenwashing Guidelines 2024, ASCI, EU ECGT, US FTC Green Guides,
           GOTS / GRS / OEKO-TEX / FSC / BEE / Ecomark thresholds
  → Green Score = clarity (20) + proof (35) + meets standards (25) + brand record (20)
  → Bands: 70+ Proven · 50-69 Partly proven · below 50 Unproven · "Misleading" only if a regulator ruled
```

Safety rules built in:
- The server recomputes the score from the four parts, so it always adds up.
- Source links are kept **only** if they came from Claude's web search results (no made-up URLs).
- A brand warning is shown only when it has a real source.
- Labelled says "not confirmed", never "false", unless a regulator or court ruled.

## 6. Project structure

```
server/   server.js (API + serves the website), lib/ (Claude, prompts, demo data, storage)
web/      index.html, app.js, styles.css, plus shared i18n.js, render.js, ui.css
extension/ manifest.json, background.js, content.js, popup.*, panel.css, icons/
```

`i18n.js`, `render.js` and `ui.css` are shared. Edit them in `web/`, then run `npm run sync` in `server/` to copy them into `extension/`, and reload the extension.

## 7. Demo tips for judges

1. Start the server, open a shopping page, **double-click**, select the product's green claims → Green Score, tabs, evidence.
2. Double-click **"carbon neutral"** or **"GOTS"** → simple-words card.
3. Click **Snapshot**, then **Draft complaint** → opens the Proof Locker with an editable complaint.
4. Switch to **Advertiser** and select an ad → Credibility Score and honest rewrite.
5. On the website, **Scan** a real bottle or clothing label with the camera.
6. Change the language to Kannada or Hindi and press **Listen**.

## Notes

- The camera needs `localhost` or `https`. On a phone over plain `http`, use **Upload photo**, or deploy with https.
- Read-aloud uses the voices installed in the browser. Hindi is common; other Indian languages depend on the device.
- Data is stored in `server/data/db.json` (single-user demo). Swap for Supabase or Firebase for real users.
- Demo data uses fictional brands (Vireo Active, TerraFit, NorthLeaf, Terra & Co.).
