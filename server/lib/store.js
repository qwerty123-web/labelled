// Tiny JSON-file database. Fine for a single-user hackathon demo; swap for Supabase/Firebase later.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'db.json');
const IMG_DIR = path.join(DIR, 'snaps');
fs.mkdirSync(IMG_DIR, { recursive: true });

const EMPTY = { snapshots: [], saved: [], drafts: [], history: [] };
let db = load();

function load() {
  try { return { ...EMPTY, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return JSON.parse(JSON.stringify(EMPTY)); }
}
let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => fs.writeFileSync(FILE, JSON.stringify(db, null, 2)), 100);
}

const id = () => crypto.randomBytes(6).toString('hex');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function list(col) {
  if (col === 'saved') {
    const now = Date.now();
    const before = db.saved.length;
    db.saved = db.saved.filter(x => !x.expiresAt || x.expiresAt > now);
    if (db.saved.length !== before) save();
  }
  return [...db[col]].sort((a, b) => b.createdAt - a.createdAt);
}
function get(col, itemId) { return db[col].find(x => x.id === itemId); }
function add(col, item) {
  const rec = { id: id(), createdAt: Date.now(), ...item };
  db[col].push(rec);
  if (col === 'history' && db.history.length > 200) db.history = db.history.slice(-200);
  save();
  return rec;
}
function update(col, itemId, patch) {
  const rec = get(col, itemId);
  if (!rec) return null;
  Object.assign(rec, patch, { updatedAt: Date.now() });
  save();
  return rec;
}
function remove(col, itemId) {
  const before = db[col].length;
  db[col] = db[col].filter(x => x.id !== itemId);
  if (col === 'snapshots') {
    const f = path.join(IMG_DIR, itemId + '.jpg');
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  save();
  return db[col].length !== before;
}
function clearAll() {
  db = JSON.parse(JSON.stringify(EMPTY));
  for (const f of fs.readdirSync(IMG_DIR)) fs.unlinkSync(path.join(IMG_DIR, f));
  save();
}

/** Save a snapshot with an optional base64 JPEG screenshot. Returns the record (without image data). */
function addSnapshot({ url = '', title = '', text = '', analysis = null, image = null, source = 'extension' }) {
  const createdAt = Date.now();
  const hash = sha256(JSON.stringify({ url, text, createdAt }) + (image || ''));
  const rec = add('snapshots', { url, title, text, analysis, source, hash, hasImage: !!image, createdAt });
  if (image) {
    const b64 = image.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(path.join(IMG_DIR, rec.id + '.jpg'), Buffer.from(b64, 'base64'));
  }
  return rec;
}
function snapshotImagePath(itemId) {
  const f = path.join(IMG_DIR, itemId + '.jpg');
  return fs.existsSync(f) ? f : null;
}

module.exports = { list, get, add, update, remove, clearAll, addSnapshot, snapshotImagePath, sha256 };
