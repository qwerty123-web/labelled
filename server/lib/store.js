// Tiny JSON-file database. Fine for a hackathon demo; swap for Supabase/Firebase later.
// Every record belongs to one account (owner) and one profile ('shopper' = User, 'advertiser').
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = process.env.LABELLED_DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'db.json');
const IMG_DIR = path.join(DIR, 'snaps');
fs.mkdirSync(IMG_DIR, { recursive: true });

const DATA = ['snapshots', 'saved', 'drafts', 'history'];
const EMPTY = { users: [], sessions: [], snapshots: [], saved: [], drafts: [], history: [], reports: [] };
let db = load();

function load() {
  try { return { ...JSON.parse(JSON.stringify(EMPTY)), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return JSON.parse(JSON.stringify(EMPTY)); }
}
let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => fs.writeFileSync(FILE, JSON.stringify(db, null, 2)), 100);
}

const id = () => crypto.randomBytes(6).toString('hex');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const mine = (owner, profile) => (x) => x.owner === owner && (!profile || x.profile === profile);

function purgeExpired() {
  const now = Date.now();
  const before = db.saved.length;
  db.saved = db.saved.filter(x => !x.expiresAt || x.expiresAt > now);
  if (db.saved.length !== before) save();
}

/** List one account's records for one profile, newest first. */
function list(col, owner, profile) {
  if (col === 'saved') purgeExpired();
  return db[col].filter(mine(owner, profile)).sort((a, b) => b.createdAt - a.createdAt);
}
function get(col, itemId, owner) { return db[col].find(x => x.id === itemId && (owner === undefined || x.owner === owner)); }
function add(col, item) {
  const rec = { id: id(), createdAt: Date.now(), ...item };
  db[col].push(rec);
  if (col === 'history') {
    const own = db.history.filter(h => h.owner === rec.owner);
    if (own.length > 200) { const drop = new Set(own.slice(0, own.length - 200).map(h => h.id)); db.history = db.history.filter(h => !drop.has(h.id)); }
  }
  save();
  return rec;
}
function update(col, itemId, owner, patch) {
  const rec = get(col, itemId, owner);
  if (!rec) return null;
  Object.assign(rec, patch, { updatedAt: Date.now() });
  save();
  return rec;
}
function remove(col, itemId, owner) {
  const before = db[col].length;
  db[col] = db[col].filter(x => !(x.id === itemId && x.owner === owner));
  const removed = db[col].length !== before;
  if (removed && col === 'snapshots') {
    const f = path.join(IMG_DIR, itemId + '.jpg');
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  save();
  return removed;
}
/** Delete all of one account's checks, snapshots, saved items and drafts (both profiles). */
function clearOwner(owner) {
  for (const s of db.snapshots.filter(x => x.owner === owner)) {
    const f = path.join(IMG_DIR, s.id + '.jpg');
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  for (const col of DATA) db[col] = db[col].filter(x => x.owner !== owner);
  save();
}

/** Save a snapshot with an optional base64 JPEG screenshot. Returns the record (without image data). */
function addSnapshot({ owner, profile, url = '', title = '', text = '', analysis = null, image = null, source = 'extension' }) {
  const createdAt = Date.now();
  const hash = sha256(JSON.stringify({ url, text, createdAt }) + (image || ''));
  const rec = add('snapshots', { owner, profile, url, title, text, analysis, source, hash, hasImage: !!image, createdAt });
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

// ---------- accounts ----------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(String(password), salt, 32).toString('hex') };
}
function checkPassword(user, password) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}
const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, company: u.company || '', profile: u.profile || 'shopper', createdAt: u.createdAt });

function findUserByEmail(email) { return db.users.find(u => u.email === String(email || '').trim().toLowerCase()); }
function createUser({ name, email, password, company = '', profile = 'shopper' }) {
  const { salt, hash } = hashPassword(password);
  const u = { id: id(), name: String(name).trim().slice(0, 60), email: String(email).trim().toLowerCase(), company: String(company || '').trim().slice(0, 80), profile, salt, hash, createdAt: Date.now() };
  db.users.push(u);
  save();
  return u;
}
function updateUser(userId, patch) {
  const u = db.users.find(x => x.id === userId);
  if (!u) return null;
  for (const k of ['name', 'company', 'profile']) if (patch[k] !== undefined) u[k] = String(patch[k]).slice(0, 80);
  save();
  return u;
}
function createSession(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions.push({ token, userId, createdAt: Date.now() });
  if (db.sessions.length > 2000) db.sessions = db.sessions.slice(-2000);
  save();
  return token;
}
function userForToken(token) {
  if (!token) return null;
  const s = db.sessions.find(x => x.token === token);
  return s ? db.users.find(u => u.id === s.userId) || null : null;
}
function endSession(token) { db.sessions = db.sessions.filter(x => x.token !== token); save(); }

// ---------- shareable reports (kept 14 days) ----------
const REPORT_DAYS = 14;
function addReport(payload) {
  const now = Date.now();
  db.reports = (db.reports || []).filter(r => now - r.createdAt < REPORT_DAYS * 86400000).slice(-500);
  const rec = { id: crypto.randomBytes(9).toString('hex'), createdAt: now, ...payload };
  db.reports.push(rec);
  save();
  return rec;
}
function getReport(reportId) {
  const r = (db.reports || []).find(x => x.id === reportId);
  return r && Date.now() - r.createdAt < REPORT_DAYS * 86400000 ? r : null;
}

module.exports = {
  addReport, getReport,
  list, get, add, update, remove, clearOwner, addSnapshot, snapshotImagePath, sha256,
  findUserByEmail, createUser, updateUser, checkPassword, publicUser, createSession, userForToken, endSession
};
