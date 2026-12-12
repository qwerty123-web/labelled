// Tiny JSON database. Every record belongs to one account (owner) and one profile ('shopper' = User, 'advertiser').
// Two backends:
//  - file  (default): server/data/db.json, used by `npm start` and the Windows app
//  - blobs (Netlify): Netlify Blobs, used when LABELLED_STORAGE=blobs (set by the Netlify function).
//    Call `await load()` at the start of a request and `await flush()` before it returns.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BLOBS = process.env.LABELLED_STORAGE === 'blobs';
const DIR = process.env.LABELLED_DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'db.json');
const IMG_DIR = path.join(DIR, 'snaps');
if (!BLOBS) fs.mkdirSync(IMG_DIR, { recursive: true });

const DATA = ['snapshots', 'saved', 'drafts', 'history'];
const EMPTY = { users: [], sessions: [], snapshots: [], saved: [], drafts: [], history: [], reports: [], cache: {}, usage: {} };
const fresh = () => JSON.parse(JSON.stringify(EMPTY));
let db = BLOBS ? fresh() : loadFile();
let dirty = false;
let pendingImages = [];   // blobs backend: [{ key, data }] written on flush
let pendingDeletes = [];  // blobs backend: image keys to delete on flush
const loadHooks = [];

function loadFile() {
  try { return { ...fresh(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; }
  catch { return fresh(); }
}
let timer = null;
function save() {
  if (BLOBS) { dirty = true; return; }
  clearTimeout(timer);
  timer = setTimeout(() => fs.writeFileSync(FILE, JSON.stringify(db, null, 2)), 100);
}

// ---------- Netlify Blobs backend ----------
let blobsLib = null;
function blobs() { if (!blobsLib) blobsLib = require('@netlify/blobs'); return blobsLib; }
const dataStore = () => blobs().getStore({ name: 'labelled-data', consistency: 'strong' });
const imageStore = () => blobs().getStore({ name: 'labelled-snaps', consistency: 'strong' });
const jobStore = () => blobs().getStore({ name: 'labelled-jobs', consistency: 'strong' });
const cacheStore = () => blobs().getStore({ name: 'labelled-cache', consistency: 'strong' });

// ---------- AI result cache (saves API credits: the same content is only sent to the AI once) ----------
const CACHE_DAYS = Number(process.env.CACHE_DAYS || 14);
async function cacheGet(key) {
  const hit = BLOBS ? await cacheStore().get(key, { type: 'json' }) : (db.cache || {})[key];
  if (!hit || Date.now() - hit.at > CACHE_DAYS * 86400000) return null;
  return JSON.parse(JSON.stringify(hit.v));
}
async function cacheSet(key, v) {
  const rec = { at: Date.now(), v };
  if (BLOBS) { await cacheStore().setJSON(key, rec); return; }
  db.cache = db.cache || {};
  db.cache[key] = rec;
  const keys = Object.keys(db.cache);
  if (keys.length > 300) keys.sort((a, b) => db.cache[a].at - db.cache[b].at).slice(0, keys.length - 300).forEach(k => delete db.cache[k]);
  save();
}

// ---------- daily limit on live AI calls (protects API credits) ----------
const LIMIT_USER = Number(process.env.LIVE_LIMIT_PER_USER || 60);
const LIMIT_TOTAL = Number(process.env.LIVE_LIMIT_TOTAL || 400);
/** Count one live AI call for this user (or visitor). Returns false when today's limit is used up. */
function allowLive(who) {
  const day = new Date().toISOString().slice(0, 10);
  if (!db.usage || db.usage.day !== day) db.usage = { day, total: 0, by: {} };
  const u = db.usage;
  const k = String(who || 'anon');
  if (u.total >= LIMIT_TOTAL || (u.by[k] || 0) >= LIMIT_USER) return false;
  u.total++; u.by[k] = (u.by[k] || 0) + 1;
  save();
  return true;
}

/** Read the latest data (blobs backend). Runs load hooks such as seeding demo accounts. */
async function load() {
  if (BLOBS) {
    const saved = await dataStore().get('db', { type: 'json' });
    db = { ...fresh(), ...(saved || {}) };
    dirty = false; pendingImages = []; pendingDeletes = [];
  }
  for (const fn of loadHooks) fn();
}
/** Write changes (blobs backend). */
async function flush() {
  if (!BLOBS) return;
  const imgs = pendingImages, dels = pendingDeletes;
  pendingImages = []; pendingDeletes = [];
  for (const im of imgs) await imageStore().set(im.key, im.data);
  for (const k of dels) { try { await imageStore().delete(k); } catch (e) { /* already gone */ } }
  if (dirty) { dirty = false; await dataStore().setJSON('db', db); }
}
function onLoad(fn) { loadHooks.push(fn); if (!BLOBS) fn(); }

// ---------- background jobs (Netlify: long AI checks) ----------
async function putJob(jobId, job) { await jobStore().setJSON(jobId, { ...job, updatedAt: Date.now() }); }
async function getJob(jobId) { return jobStore().get(jobId, { type: 'json' }); }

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
function dropImage(itemId) {
  if (BLOBS) { pendingDeletes.push(itemId + '.jpg'); return; }
  const f = path.join(IMG_DIR, itemId + '.jpg');
  if (fs.existsSync(f)) fs.unlinkSync(f);
}
function remove(col, itemId, owner) {
  const before = db[col].length;
  db[col] = db[col].filter(x => !(x.id === itemId && x.owner === owner));
  const removed = db[col].length !== before;
  if (removed && col === 'snapshots') dropImage(itemId);
  save();
  return removed;
}
/** Delete all of one account's checks, snapshots, saved items and drafts (both profiles). */
function clearOwner(owner) {
  for (const s of db.snapshots.filter(x => x.owner === owner)) dropImage(s.id);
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
    const buf = Buffer.from(b64, 'base64');
    if (BLOBS) pendingImages.push({ key: rec.id + '.jpg', data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
    else fs.writeFileSync(path.join(IMG_DIR, rec.id + '.jpg'), buf);
  }
  return rec;
}
function snapshotImagePath(itemId) {
  if (BLOBS) return null;
  const f = path.join(IMG_DIR, itemId + '.jpg');
  return fs.existsSync(f) ? f : null;
}
/** Snapshot screenshot as a Buffer, from either backend. */
async function snapshotImage(itemId) {
  if (!BLOBS) { const f = snapshotImagePath(itemId); return f ? fs.readFileSync(f) : null; }
  const ab = await imageStore().get(itemId + '.jpg', { type: 'arrayBuffer' });
  return ab ? Buffer.from(ab) : null;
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

function findUserById(userId) { return db.users.find(u => u.id === userId) || null; }

module.exports = {
  BLOBS, load, flush, onLoad, putJob, getJob, snapshotImage, findUserById, cacheGet, cacheSet, allowLive,
  addReport, getReport,
  list, get, add, update, remove, clearOwner, addSnapshot, snapshotImagePath, sha256,
  findUserByEmail, createUser, updateUser, checkPassword, publicUser, createSession, userForToken, endSession
};
