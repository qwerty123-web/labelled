# Labelled: green claims, checked against proof

Labelled simplifies and verifies sustainability claims anywhere: product pages, ads, news articles and real product labels. One account has two profiles, switched with the toggle at the top right:

- **User** (shoppers and readers) gets a **Green rating out of 5 stars** with simple explanations, linked evidence, a Verify map, brand history warnings and better options.
- **Advertiser** (brands) gets a **Credibility rating out of 5 stars**, what to fix, an honest AI rewrite, and the certifications or steps that would make their claims credible.

Each profile keeps its own checks, saved items, snapshots and drafts.

It comes as a **website** plus a **Chrome extension** you use while browsing. All AI runs through the **Claude API** (with web search for live evidence).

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

Open **http://localhost:3000**. You land on the login page.

**No API key or no internet?** Run `npm run demo` (or start without a key). Labelled runs in **demo mode** with sample results, so the demo never breaks on stage. A yellow bar shows when demo mode is on. Demo mode only spots vague green words; present only live results as real verification.

**Sign-up says the server is an older version?** An old Labelled server is still running. Close every terminal running Labelled (or press Ctrl+C in each), then run `npm run demo` again in the new folder. If port 3000 is busy, the new server now says so instead of failing silently.

### Demo accounts (one click on the login page)

| Account | Email | Password | Starts in |
|---|---|---|---|
| Demo user | priya@demo.labelled | demo1234 | User profile, with 3 sample checks and 2 saved items |
| Demo advertiser | arjun@demo.labelled | demo1234 | Advertiser profile, with 2 sample ad checks |

You can also sign up with any email. Passwords are stored hashed (scrypt).


## Food and drink labels

Upload a photo, PDF or text of a food label (or use the "Food label" sample). Labelled adds a **Food facts** tab:
key ingredient % against the FSSAI minimum (fruit drinks need at least 10% fruit), sugar per pack in teaspoons,
nutrition with UK FSA traffic-light levels, ingredients in label order, additives (INS codes) in plain words,
and food claims such as "natural" or "no added preservatives" checked against the FSSAI Advertising and Claims Regulations, 2018.
In demo mode a fictional mango drink is shown; with an API key, real labels are read.

## 2. Install the extension

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension` folder.
   (Or download the zip from **Get the extension** in the website, unzip it, and load that folder.)
4. Pin the Labelled icon. The popup shows **LIVE**, **DEMO** or **OFFLINE** for the server.
5. **Log in on the website** (http://localhost:3000) in the same Chrome. The extension picks up your login and profile automatically, so its saves and snapshots go to your account. The website's "Get the extension" page shows **Extension connected**.

If you deploy the server somewhere else, change **Server address** in the extension popup to the same address you log in on.

## 3. How to use

| Action | What happens |
|---|---|
| **Double-click** anywhere on a page | Selection mode starts (banner at the top) |
| Select text | The panel opens with the rating |
| **Select area**, then drag | Checks a picture, label or ad image (screenshot crop) |
| Double-click a **certificate or technical word** (GOTS, FSC, EPR, carbon neutral...) | A small "in simple words" card |
| Right-click → **Check with Labelled** | Checks the selected text or the image |
| **Alt+Shift+L** | Start selection mode with the keyboard |
| User / Advertiser button in the panel, popup or website | Switch profile |

**User tabs:** Rating · Evidence (numbered sources with links) · Simple words · Verify (rating map) · Brand history · Better options
**Actions:** Save · Snapshot · Draft complaint · WhatsApp PDF · Gmail PDF · Download PDF · Listen

### Sharing as a PDF report

**WhatsApp PDF**, **Gmail PDF** and **Download PDF** build a full A4 report: product or ad details, source link, who checked it and when, the star rating and score breakdown, every claim with its meaning, result, rule checked, evidence links and effect, the rating map, the evidence list, brand history, better options and terms. Links in the PDF are clickable, and it works in all 6 languages.

- On a phone, the share sheet opens with the PDF attached: pick WhatsApp or Gmail.
- On a laptop, the PDF downloads and WhatsApp Web or a Gmail draft opens; attach the downloaded file.
- In the extension, these buttons open the report page on the website with the same three buttons.
- When the server is deployed (not localhost), the message also includes a link to the report page.

## 4. Website

- **Login / sign up:** intro on the left, form on the right; pick User or Advertiser. Returning visitors get the Log in tab; logged-in users go straight in.
- **Home:** your checks as cards (rating, source, date), "Expiring soon" saved items, and the extension card.
- **User profile:** Check (text or link), Scan (camera with QR detection, or a label photo), Proof Locker (time-stamped snapshots with SHA-256 fingerprint, version compare, editable complaint drafts, all checks), Saved.
- **Advertiser profile:** Check an ad (text or image), Past checks, Saved.
- **How to use:** step-by-step walkthrough with **Listen** (read aloud). Opens on first login for each profile; replay it from the sidebar or Settings.
- **Chatbot:** the round button at the bottom right on every page (WhatsApp bot planned next).
- **Settings:** account, profile, 6 languages (English, Hindi, Kannada, Marathi, Telugu, Tamil), light/dark, read results aloud, saved-item expiry, log out, delete data.

## 5. How the rating works

```
Score (0-100) = claim clarity (20) + independent proof (35) + meets standards (25) + brand record (20)
Stars = score / 20, rounded to the nearest half star (42/100 = 2 stars)
Labels: 4.5+ Strong proof · 3.5-4 Good proof · 2.5-3 Some proof · 1.5-2 Weak proof · 0-1 Little or no proof
```

**Verify map:** each claim is linked to the part of the rating it moved.
- Confirmed claim: raises proof and clarity (and standards, if it names a number or certificate).
- Clear claim: raises clarity; proof shown as "not proven yet".
- Vague claim: lowers clarity and proof.
- Not confirmed: lowers proof (and standards, if it names a number or certificate).
- Brand history: raises or lowers brand record.

**Evidence:** every source is numbered (E1, E2...) with its name and a link, plus the claims it backs. Rules and standards link to their official pages (CCPA 2024 guidelines, ASCI green claims guidelines, CPCB EPR portal, GOTS, GRS, FTC Green Guides, EU green claims, OEKO-TEX, FSC).

Safety rules built in:
- The server recomputes the score from the four parts, so it always adds up.
- In live mode, source links are kept **only** if they came from Claude's web search results (no made-up URLs).
- A brand warning is shown only when it has a real source.
- Labelled says "not confirmed", never "false", unless a regulator or court ruled.

## 6. Project structure

```
server/    server.js (API, accounts, serves the website), lib/ (Claude, prompts, demo data, storage)
web/       index.html, app.js, report.js (PDF report), styles.css, assets/, vendor/ (jsPDF, html2canvas, jsQR), plus shared i18n.js, render.js, ui.css
extension/ manifest.json, background.js, content.js, popup.*, panel.css, icons/
```

`i18n.js`, `render.js` and `ui.css` are shared. Edit them in `web/`, then run `npm run sync` in `server/` to copy them into `extension/`, and reload the extension.

## 7. Demo tips for judges

1. Click **Demo user** on the login page. Walk through **How to use** with **Listen**.
2. Open a shopping page, **double-click**, select the product's green claims → star rating, then **Evidence** and **Verify**.
3. Double-click **"carbon neutral"** or **"GOTS"** → simple-words card.
4. Click **Snapshot**, then **Draft complaint** → opens the Proof Locker with an editable complaint.
5. Switch to **Advertiser** (top right) and check an ad → Credibility rating and honest rewrite. Note the data is separate.
6. On the website, **Scan** a real bottle or clothing label with the camera.
7. Change the language to Kannada or Hindi and press **Listen**.

## Notes

- The camera needs `localhost` or `https`. On a phone over plain `http`, use **Upload photo**, or deploy with https.
- Read-aloud uses the voices installed in the browser. Hindi is common; other Indian languages depend on the device.
- Data is stored in `server/data/db.json`. Delete that file to reset everything (the demo accounts are recreated on the next start). Swap for Supabase or Firebase for real users.
- Demo data uses fictional brands (Vireo Active, TerraFit, NorthLeaf, Terra & Co.).
