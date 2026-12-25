'use strict';

/**
 * Vidro Notes - main process
 * Owns the window, the local note store and the voice model file.
 */

const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const crypto = require('node:crypto');
const embeddedAi = require('./embedded-ai');

app.setName('Vidro Notes');

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';

const APP_ROOT = path.join(__dirname, '..');
const RESOURCES_DIR = app.isPackaged ? process.resourcesPath : path.join(APP_ROOT, 'resources');
const RENDERER_ENTRY = path.join(APP_ROOT, 'renderer-dist', 'index.html');
const SMOKE_TEST = process.env.VIDRO_SMOKE === '1';
const SHOT_TEST = process.env.VIDRO_SHOT === '1';

if (SMOKE_TEST) {
  app.setPath('userData', path.join(app.getPath('temp'), 'vidro-notes-smoke-profile'));
} else if (SHOT_TEST) {
  app.setPath('userData', path.join(app.getPath('temp'), 'vidro-notes-preview-profile'));
}

const SETTINGS_DEFAULTS = {
  theme: 'dark',
  fontSize: 16,
  lastNoteId: '',
  corrections: [],
  personalWords: [],
  voiceMode: 'local',
  saveAudio: true,
  aiProvider: 'local',
  aiLocalBase: 'http://127.0.0.1:11434/v1',
  aiLocalModel: 'qwen2.5:1.5b',
  aiApiBase: 'https://api.openai.com/v1',
  aiApiKey: '',
  aiApiModel: 'gpt-4o-mini',
  sortMode: 'recent',
};

const MAX_NOTE_LENGTH = 2_000_000;

let mainWindow = null;
let quitting = false;
let notesQueue = Promise.resolve();
let settingsQueue = Promise.resolve();
// In-memory copy of notes.json: autosave no longer re-reads and re-parses the
// whole file for every keystroke.
let notesCache = null;

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

function userFile(name) {
  return path.join(app.getPath('userData'), name);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJsonAtomic(file, value) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}

function cleanString(value, max = MAX_NOTE_LENGTH) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function cleanTitle(value) {
  return cleanString(value, 300).replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeSettings(value) {
  const settings = { ...SETTINGS_DEFAULTS, ...(value && typeof value === 'object' ? value : {}) };
  if (!['system', 'dark', 'light'].includes(settings.theme)) settings.theme = SETTINGS_DEFAULTS.theme;
  settings.fontSize = Math.max(13, Math.min(24, Number(settings.fontSize) || SETTINGS_DEFAULTS.fontSize));
  settings.lastNoteId = typeof settings.lastNoteId === 'string' ? settings.lastNoteId : '';
  settings.corrections = Array.isArray(settings.corrections)
    ? settings.corrections
        .filter((rule) => rule && typeof rule.from === 'string' && rule.from.trim())
        .slice(0, 200)
        .map((rule) => ({
          from: rule.from.replace(/[\r\n]+/g, ' ').trim().slice(0, 120),
          to: (typeof rule.to === 'string' ? rule.to : '').replace(/[\r\n]+/g, ' ').slice(0, 200),
        }))
    : [];
  settings.personalWords = Array.isArray(settings.personalWords)
    ? [...new Set(settings.personalWords
        .filter((word) => typeof word === 'string' && word.trim())
        .map((word) => word.trim().slice(0, 80)))]
        .slice(0, 1000)
    : [];
  settings.saveAudio = settings.saveAudio !== false;
  settings.voiceMode = ['local', 'online'].includes(settings.voiceMode) ? settings.voiceMode : 'local';
  settings.aiProvider = ['embedded', 'local', 'online'].includes(settings.aiProvider) ? settings.aiProvider : 'local';
  settings.aiLocalBase = sanitizeAiUrl(settings.aiLocalBase, SETTINGS_DEFAULTS.aiLocalBase);
  settings.aiApiBase = sanitizeAiUrl(settings.aiApiBase, SETTINGS_DEFAULTS.aiApiBase);
  settings.aiLocalModel = cleanShort(settings.aiLocalModel, SETTINGS_DEFAULTS.aiLocalModel, 120);
  settings.aiApiModel = cleanShort(settings.aiApiModel, SETTINGS_DEFAULTS.aiApiModel, 120);
  settings.aiApiKey = typeof settings.aiApiKey === 'string' ? settings.aiApiKey.trim().slice(0, 500) : '';
  settings.sortMode = ['recent', 'oldest', 'title'].includes(settings.sortMode) ? settings.sortMode : 'recent';
  return settings;
}

function sanitizeTags(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((tag) => typeof tag === 'string' && tag.trim())
    .map((tag) => tag.trim().replace(/\s+/g, ' ').slice(0, 40)))]
    .slice(0, 20);
}

function cleanShort(value, fallback, max) {
  const text = typeof value === 'string' ? value.trim() : '';
  return (text || fallback).slice(0, max);
}

function sanitizeAiUrl(value, fallback) {
  try {
    const url = new URL(String(value || '').trim());
    if (!['http:', 'https:'].includes(url.protocol)) return fallback;
    return url.toString().replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

function getSettings() {
  return sanitizeSettings(readJson(userFile('settings.json'), {}));
}

function enqueueSettings(task) {
  const run = settingsQueue.then(task, task);
  settingsQueue = run.then(() => {}, () => {});
  return run;
}

function setSettings(patch) {
  return enqueueSettings(() => applySettings(patch));
}

// Read-modify-write inside the queue, so two rapid updates cannot drop one.
function mutateSettings(mutator) {
  return enqueueSettings(async () => {
    const patch = mutator(getSettings());
    return patch ? applySettings(patch) : getSettings();
  });
}

async function applySettings(patch) {
  const next = getSettings();
  if (patch && typeof patch === 'object') {
    for (const key of Object.keys(SETTINGS_DEFAULTS)) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) next[key] = patch[key];
    }
  }
  const clean = sanitizeSettings(next);
  await writeJsonAtomic(userFile('settings.json'), clean);
  return clean;
}

function welcomeNote() {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title: 'Bem-vindo ao Vidro Notes',
    body: [
      'Bem-vindo ao Vidro Notes ✨',
      '',
      'Este é o seu espaço calmo para escrever.',
      '',
      '• Crie notas com Ctrl + N',
      '• Busque qualquer coisa na barra à esquerda',
      '• Ative o ditado por voz com Ctrl + Shift + V e fale: o texto aparece enquanto você fala',
      '• O botão abc revisa a ortografia quando quiser',
      '• Tudo fica salvo automaticamente neste computador',
      '',
      'Dica: no modo de voz, diga "nova linha" para quebrar a linha e "ponto final" para encerrar a frase.',
      '',
      'Apague esta nota quando quiser começar do zero.',
    ].join('\n'),
    createdAt: now,
    updatedAt: now,
  };
}

const RECORDING_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

function isSafeRecordingName(value) {
  return typeof value === 'string' && RECORDING_NAME.test(value);
}

function recordingsDir() {
  return path.join(app.getPath('userData'), 'recordings');
}

function sanitizeRecording(raw) {
  if (!raw || typeof raw !== 'object' || !isSafeRecordingName(raw.file)) return null;
  return {
    id: typeof raw.id === 'string' ? raw.id.slice(0, 60) : raw.file,
    file: raw.file,
    mime: typeof raw.mime === 'string' ? raw.mime.slice(0, 60) : 'audio/webm',
    duration: Math.max(0, Math.min(86400, Number(raw.duration) || 0)),
    createdAt: Number(raw.createdAt) || Date.now(),
  };
}

function sanitizeRecordings(value) {
  if (!Array.isArray(value)) return [];
  return value.map(sanitizeRecording).filter(Boolean).slice(-50);
}

function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : crypto.randomUUID();
  const now = Date.now();
  return {
    id,
    title: cleanTitle(raw.title),
    body: cleanString(raw.body),
    tags: sanitizeTags(raw.tags),
    pinned: Boolean(raw.pinned),
    recordings: sanitizeRecordings(raw.recordings),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
  };
}

async function readNotes() {
  if (notesCache) return notesCache;
  const file = userFile('notes.json');
  if (!fs.existsSync(file)) {
    notesCache = [welcomeNote()];
    await writeJsonAtomic(file, notesCache);
    return notesCache;
  }
  const data = readJson(file, null);
  if (!Array.isArray(data)) {
    // Keep a copy of the unreadable file instead of overwriting it silently.
    try {
      await fsp.rename(file, `${file}.corrupt-${Date.now()}.bak`);
    } catch {
      /* best effort */
    }
    notesCache = [welcomeNote()];
    await writeJsonAtomic(file, notesCache);
    return notesCache;
  }
  notesCache = data.map(normalizeNote).filter(Boolean);
  return notesCache;
}

async function writeNotes(notes) {
  notesCache = notes.map(normalizeNote).filter(Boolean);
  await writeJsonAtomic(userFile('notes.json'), notesCache);
}

async function createNote(patch = {}) {
  const notes = await readNotes();
  const now = Date.now();
  const note = {
    id: crypto.randomUUID(),
    title: cleanTitle(patch.title),
    body: cleanString(patch.body),
    createdAt: now,
    updatedAt: now,
  };
  notes.unshift(note);
  await writeNotes(notes);
  return note;
}

async function updateNote(id, patch = {}) {
  const notes = await readNotes();
  const note = notes.find((item) => item.id === id);
  if (!note) throw new Error('Nota não encontrada.');
  if (Object.prototype.hasOwnProperty.call(patch, 'title')) note.title = cleanTitle(patch.title);
  if (Object.prototype.hasOwnProperty.call(patch, 'body')) note.body = cleanString(patch.body);
  if (Object.prototype.hasOwnProperty.call(patch, 'tags')) note.tags = sanitizeTags(patch.tags);
  if (Object.prototype.hasOwnProperty.call(patch, 'pinned')) note.pinned = Boolean(patch.pinned);
  note.updatedAt = Date.now();
  await writeNotes(notes);
  return note;
}

async function deleteNote(id) {
  const notes = await readNotes();
  const note = notes.find((item) => item.id === id);
  if (!note) return false;
  for (const recording of note.recordings || []) {
    await fsp.rm(path.join(recordingsDir(), recording.file), { force: true }).catch(() => {});
  }
  await writeNotes(notes.filter((item) => item.id !== id));
  return true;
}

// Serializes read-modify-write cycles on notes.json. Without this, two
// overlapping autosaves can read the same file and the older one wins.
function withNotesLock(task) {
  const run = notesQueue.then(task, task);
  notesQueue = run.then(() => {}, () => {});
  return run;
}

/* ------------------------------------------------------------------ */
/* Spell checker (Hunspell WASM, loaded on demand)                     */
/* ------------------------------------------------------------------ */

const SPELL_WORD = /[\p{L}]+(?:['’-][\p{L}]+)*/gu;
let spellEnginePromise = null;
let spellIdleTimer = null;
let spellBusy = 0;

function beginSpellUse() {
  clearTimeout(spellIdleTimer);
  spellIdleTimer = null;
  spellBusy += 1;
}

function endSpellUse() {
  spellBusy = Math.max(0, spellBusy - 1);
  if (!spellBusy) scheduleSpellRelease();
}

function shouldCheckWord(word) {
  if (word.length < 2 || word.length > 40) return false;
  if (/\d/.test(word)) return false;
  // Short all-caps tokens are usually acronyms (PDF, XPTO).
  if (word === word.toUpperCase() && word.length <= 5) return false;
  return true;
}

async function getSpellEngine() {
  if (!spellEnginePromise) {
    spellEnginePromise = (async () => {
      const { loadModule } = require('hunspell-asm');
      const factory = await loadModule();
      const aff = factory.mountBuffer(await fsp.readFile(path.join(RESOURCES_DIR, 'pt_BR.aff')), 'pt_BR.aff');
      const dic = factory.mountBuffer(await fsp.readFile(path.join(RESOURCES_DIR, 'pt_BR.dic')), 'pt_BR.dic');
      const hunspell = factory.create(aff, dic);
      for (const word of getSettings().personalWords) {
        try {
          hunspell.addWord(word);
        } catch {
          /* ignore a bad personal word */
        }
      }
      return { factory, hunspell };
    })().catch((error) => {
      spellEnginePromise = null;
      throw error;
    });
  }
  return spellEnginePromise;
}

// Hunspell uses tens of MB of WASM memory; release it after a quiet period.
function scheduleSpellRelease() {
  clearTimeout(spellIdleTimer);
  spellIdleTimer = setTimeout(async () => {
    if (!spellEnginePromise || spellBusy) return;
    try {
      (await spellEnginePromise).hunspell.dispose();
    } catch {
      /* already disposed */
    }
    spellEnginePromise = null;
  }, 10 * 60 * 1000);
}

async function addPersonalWord(raw) {
  const word = String(raw || '').trim().slice(0, 80);
  if (!word) return false;

  await mutateSettings((settings) => (
    settings.personalWords.includes(word)
      ? null
      : { personalWords: [...settings.personalWords, word] }
  ));

  beginSpellUse();
  try {
    (await getSpellEngine()).hunspell.addWord(word);
  } catch {
    /* the word is persisted and will be applied on the next load */
  } finally {
    endSpellUse();
  }
  return true;
}

async function reviewText(text) {
  const source = String(text || '').slice(0, 200000);
  beginSpellUse();
  try {
    const engine = await getSpellEngine();
    const checked = new Set();
    const found = new Map();

    for (const match of source.matchAll(SPELL_WORD)) {
      const word = match[0];
      if (!shouldCheckWord(word)) continue;
      if (checked.has(word)) {
        const entry = found.get(word);
        if (entry) entry.count += 1;
        continue;
      }
      checked.add(word);
      if (engine.hunspell.spell(word)) continue;
      found.set(word, {
        word,
        count: 1,
        suggestions: engine.hunspell.suggest(word).slice(0, 5),
      });
      if (found.size >= 60) break;
    }

    return [...found.values()];
  } finally {
    endSpellUse();
  }
}

/* ------------------------------------------------------------------ */
/* Updates (electron-updater + GitHub releases)                        */
/* ------------------------------------------------------------------ */

const RELEASES_URL = 'https://github.com/ronney13/vidro-notes/releases/latest';
let updater = null;
let updateState = { status: 'idle' };

function updateSupport() {
  if (!updater) return { supported: false, reason: 'unavailable', version: app.getVersion() };
  if (process.platform === 'linux' && !process.env.APPIMAGE) {
    return { supported: false, reason: 'package', version: app.getVersion() };
  }
  return { supported: true, reason: '', version: app.getVersion() };
}

function setupUpdater() {
  if (SMOKE_TEST || SHOT_TEST || !app.isPackaged) return;
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch (error) {
    console.error('[vidro] updater unavailable', error);
    return;
  }

  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;

  const emit = (status, payload = {}) => {
    updateState = { status, ...payload };
    sendToRenderer('update:state', updateState);
  };

  updater.on('checking-for-update', () => emit('checking'));
  updater.on('update-available', (info) => emit('available', { version: info?.version || '' }));
  updater.on('update-not-available', () => emit('latest'));
  updater.on('download-progress', (progress) => emit('downloading', {
    percent: Math.max(0, Math.min(100, Number(progress?.percent) || 0)),
    transferred: Number(progress?.transferred) || 0,
    total: Number(progress?.total) || 0,
  }));
  updater.on('update-downloaded', (info) => emit('downloaded', { version: info?.version || '' }));
  updater.on('error', (error) => emit('error', { message: String(error?.message || error) }));
}

function safeFileName(value) {
  const cleaned = String(value || 'Nota')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'Nota';
}

/* ------------------------------------------------------------------ */
/* Backups                                                             */
/* ------------------------------------------------------------------ */

function backupsDir() {
  return path.join(app.getPath('userData'), 'backups');
}

function isSafeBackupName(value) {
  return typeof value === 'string'
    && path.basename(value) === value
    && /^notes-[A-Za-z0-9._-]+\.json$/.test(value);
}

async function pruneBackups(max = 30) {
  const dir = backupsDir();
  const entries = (await fsp.readdir(dir).catch(() => []))
    .filter((name) => /^notes-.*\.json$/.test(name))
    .sort();
  while (entries.length > max) {
    const oldest = entries.shift();
    await fsp.rm(path.join(dir, oldest), { force: true }).catch(() => {});
  }
}

async function createBackup(reason = 'manual') {
  const notesFile = userFile('notes.json');
  if (!fs.existsSync(notesFile)) return null;
  const dir = backupsDir();
  await fsp.mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const name = `notes-${stamp}-${reason}.json`;
  await fsp.copyFile(notesFile, path.join(dir, name));
  await pruneBackups();
  return name;
}

// At most one automatic backup every 6 hours (plus one per app start if old).
async function maybeAutoBackup() {
  const dir = backupsDir();
  const entries = (await fsp.readdir(dir).catch(() => []))
    .filter((name) => /^notes-.*\.json$/.test(name))
    .sort();
  const newest = entries[entries.length - 1];
  if (newest) {
    const stat = await fsp.stat(path.join(dir, newest)).catch(() => null);
    if (stat && Date.now() - stat.mtimeMs < 6 * 60 * 60 * 1000) return;
  }
  await createBackup('auto');
}

/* ------------------------------------------------------------------ */
/* PDF export                                                          */
/* ------------------------------------------------------------------ */

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

function printableNoteHtml(note) {
  const date = new Date(note.updatedAt || Date.now()).toLocaleString('pt-BR');
  const tags = (note.tags || [])
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join('');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(note.title || 'Nota')}</title>
<style>
  @page { size: A4; margin: 20mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1c1b2a; font-family: "Segoe UI", Inter, system-ui, sans-serif; font-size: 12pt; line-height: 1.65; }
  h1 { font-size: 24pt; letter-spacing: -0.02em; margin: 0 0 6px; }
  .meta { color: #77748c; font-size: 9pt; display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 22px; }
  .tag { border: 1px solid #d9d5ee; border-radius: 999px; padding: 1px 8px; font-size: 8pt; color: #5b4b9c; }
  .body { white-space: pre-wrap; overflow-wrap: anywhere; }
  .foot { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e6e3f2; color: #9995ad; font-size: 8pt; display: flex; justify-content: space-between; }
  .brand { color: #7c5cff; font-weight: 600; }
</style>
</head>
<body>
  <h1>${escapeHtml(note.title || 'Sem título')}</h1>
  <div class="meta"><span>${escapeHtml(date)}</span>${tags}</div>
  <div class="body">${escapeHtml(note.body)}</div>
  <div class="foot"><span class="brand">Vidro Notes</span><span>versão ${escapeHtml(app.getVersion())}</span></div>
</body>
</html>`;
}

async function exportPdf(id) {
  const note = (await readNotes()).find((item) => item.id === id);
  if (!note) return { ok: false, error: 'Nota não encontrada.' };

  let targetPath;
  if (SMOKE_TEST) {
    targetPath = path.join(app.getPath('temp'), 'vidro-smoke.pdf');
  } else {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar nota em PDF',
      defaultPath: path.join(app.getPath('documents'), `${safeFileName(note.title)}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    targetPath = result.filePath;
  }

  const tmp = path.join(app.getPath('temp'), `vidro-print-${Date.now()}.html`);
  await fsp.writeFile(tmp, printableNoteHtml(note), 'utf8');
  const printWindow = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });

  try {
    await printWindow.loadFile(tmp);
    const pdf = await printWindow.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
    });
    await fsp.writeFile(targetPath, pdf);
    return { ok: true, path: targetPath };
  } finally {
    printWindow.destroy();
    await fsp.rm(tmp, { force: true }).catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* Window                                                              */
/* ------------------------------------------------------------------ */

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false,
    backgroundColor: '#07070d',
    title: 'Vidro Notes',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.loadFile(RENDERER_ENTRY, SMOKE_TEST ? { query: { smoke: '1' } } : undefined);

  if (SHOT_TEST) {
    mainWindow.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        try {
          if (process.env.VIDRO_SHOT_DEMO === 'voice') {
            await mainWindow.webContents.executeJavaScript(`(() => {
              document.getElementById('voiceDock').hidden = false;
              document.getElementById('voiceStatus').textContent = 'Ouvindo…';
              document.getElementById('voicePartial').textContent = 'estou ditando uma nota por voz enquanto escrevo';
              const canvas = document.getElementById('voiceWave');
              const rect = canvas.getBoundingClientRect();
              const dpr = window.devicePixelRatio || 1;
              canvas.width = Math.round(rect.width * dpr);
              canvas.height = Math.round(rect.height * dpr);
              const ctx = canvas.getContext('2d');
              const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
              gradient.addColorStop(0, 'rgba(167,139,250,.95)');
              gradient.addColorStop(0.5, 'rgba(103,232,249,.9)');
              gradient.addColorStop(1, 'rgba(240,171,252,.85)');
              ctx.fillStyle = gradient;
              ctx.shadowColor = 'rgba(167,139,250,.45)';
              ctx.shadowBlur = 8 * dpr;
              const bars = 46;
              const gap = canvas.width / bars;
              for (let i = 0; i < bars; i += 1) {
                const t = i / bars;
                const h = (0.15 + 0.75 * Math.abs(Math.sin(t * 9 + 1.3) * Math.sin(t * 3.7))) * canvas.height;
                const w = Math.max(2 * dpr, gap * 0.42);
                ctx.beginPath();
                ctx.roundRect(i * gap + gap / 2 - w / 2, (canvas.height - h) / 2, w, h, w / 2);
                ctx.fill();
              }
            })()`);
            await new Promise((resolve) => setTimeout(resolve, 450));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'light') {
            await mainWindow.webContents.executeJavaScript("document.body.dataset.theme = 'light'");
            await new Promise((resolve) => setTimeout(resolve, 350));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'settings') {
            await mainWindow.webContents.executeJavaScript("document.getElementById('settingsBtn').click()");
            await new Promise((resolve) => setTimeout(resolve, 450));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'update') {
            await mainWindow.webContents.executeJavaScript("document.getElementById('updateBtn').click()");
            await new Promise((resolve) => setTimeout(resolve, 450));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'ai') {
            await mainWindow.webContents.executeJavaScript(`(() => {
              const ta = document.getElementById('noteBody');
              ta.focus();
              ta.select();
              document.execCommand('insertText', false, 'Reunião de segunda: revisar o orçamento, fechar a proposta da Vidro e enviar os slides até quinta. Depois marcar almoço com o time.');
              document.getElementById('aiBtn').click();
            })()`);
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'aisettings') {
            await mainWindow.webContents.executeJavaScript("document.getElementById('settingsBtn').click()");
            await new Promise((resolve) => setTimeout(resolve, 400));
            await mainWindow.webContents.executeJavaScript("document.getElementById('aiProviderSegmented').scrollIntoView({ block: 'center' })");
            await new Promise((resolve) => setTimeout(resolve, 400));
          }
          if (process.env.VIDRO_SHOT_DEMO === 'spell' || process.env.VIDRO_SHOT_DEMO === 'spellcheck') {
            await mainWindow.webContents.executeJavaScript(`(() => {
              document.getElementById('noteTitle').value = 'Teste do corretor';
              const ta = document.getElementById('noteBody');
              ta.focus();
              ta.select();
              document.execCommand('insertText', false, 'Olá mundo, isto estáh erraddo e também istó. O português é bonito.');
              ta.setSelectionRange(ta.value.length, ta.value.length);
              if (${process.env.VIDRO_SHOT_DEMO === 'spellcheck'}) document.getElementById('spellBtn').click();
            })()`);
            if (process.env.VIDRO_SHOT_DEMO === 'spellcheck') {
              for (let attempt = 0; attempt < 40; attempt += 1) {
                const stillLoading = await mainWindow.webContents.executeJavaScript(
                  "Boolean(document.querySelector('.spell-state-loading'))",
                );
                if (!stillLoading) break;
                await new Promise((resolve) => setTimeout(resolve, 300));
              }
              await new Promise((resolve) => setTimeout(resolve, 600));
            } else {
              await new Promise((resolve) => setTimeout(resolve, 1600));
            }
          }
          const image = await mainWindow.webContents.capturePage();
          const target = path.join(app.getPath('temp'), process.env.VIDRO_SHOT_NAME || 'vidro-shot.png');
          fs.writeFileSync(target, image.toPNG());
          console.log('[shot] saved', target);
        } catch (error) {
          console.error('[shot] failed', error);
        }
        app.quit();
      }, 2600);
    });
  }

  if (SMOKE_TEST) {
    mainWindow.webContents.on('console-message', (...args) => {
      const details = args[1] && typeof args[1] === 'object' ? args[1] : { message: args[2], level: args[1] };
      console.log(`[renderer:${details.level ?? 'log'}] ${details.message}`);
    });
    mainWindow.webContents.on('did-fail-load', (_event, code, description) => {
      console.error('[smoke] failed to load:', code, description);
    });
    mainWindow.webContents.on('did-finish-load', async () => {
      console.log('[smoke] renderer loaded');
      setTimeout(async () => {
        const wavPath = path.join(app.getPath('temp'), 'vidro-voice-test.wav');
        const wavLiteral = JSON.stringify(fs.existsSync(wavPath) ? fs.readFileSync(wavPath).toString('base64') : '');

        // Local OpenAI-compatible mock, so the AI path is tested without a key.
        const http = require('node:http');
        const mockAi = http.createServer((request, response) => {
          request.on('data', () => {});
          request.on('end', () => {
            response.writeHead(200, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify({
              choices: [{ message: { role: 'assistant', content: 'Resposta de teste da IA.' } }],
            }));
          });
        });
        await new Promise((resolve) => mockAi.listen(0, '127.0.0.1', resolve));
        const mockAiPort = mockAi.address().port;

        try {
          const snapshot = await mainWindow.webContents.executeJavaScript(`(async () => {
            const api = window.vidro;
            const created = await api.notes.create({ title: 'Smoke', body: 'olá vidro' });
            const updated = await api.notes.update(created.id, { body: 'olá vidro, editado' });
            const listed = await api.notes.list();
            const tagged = await api.notes.update(created.id, { tags: ['trabalho', 'ideia'], pinned: true });
            const backupCreated = await api.backups.create();
            const backupList = await api.backups.list();
            const pdfResult = await api.notes.exportPdf(created.id);
            const savedRecording = await api.recordings.save({
              noteId: created.id,
              data: new Uint8Array([1, 2, 3, 4, 5, 6]),
              mime: 'audio/webm',
              duration: 2.5,
            });
            const recordingBytes = savedRecording ? await api.recordings.read(savedRecording.file) : null;
            const removed = await api.notes.remove(created.id);
            let recordingAfterDelete = 'none';
            if (savedRecording) {
              try {
                await api.recordings.read(savedRecording.file);
                recordingAfterDelete = 'still-there';
              } catch {
                recordingAfterDelete = 'removed';
              }
            }
            const after = await api.notes.list();
            await api.settings.set({ corrections: [{ from: 'norte', to: 'Notes' }], personalWords: ['Vidro'] });
            const savedSettings = (await api.notes.list()).settings;
            const settingsCheck = savedSettings.corrections.length + ':' + savedSettings.personalWords[0];
            let aiCheck = 'skipped';
            let aiModelStatusCheck = 'skipped';
            try {
              const st = await window.vidro.ai.modelStatus();
              aiModelStatusCheck = typeof st.downloaded === 'boolean' ? 'ok' : 'bad';
            } catch (error) {
              aiModelStatusCheck = 'failed: ' + (error && error.message ? error.message : error);
            }
            try {
              await api.settings.set({
                aiProvider: 'local',
                aiLocalBase: 'http://127.0.0.1:${mockAiPort}/v1',
                aiLocalModel: 'mock-model',
              });
              aiCheck = await api.ai.complete({ messages: [{ role: 'user', content: 'oi' }] });
            } catch (error) {
              aiCheck = 'failed: ' + (error && error.message ? error.message : error);
            }
            let voiceCheck = 'hook unavailable';
            if (typeof window.__vidroVoiceModelTest === 'function') {
              try {
                const result = await Promise.race([
                  window.__vidroVoiceModelTest(),
                  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 60000)),
                ]);
                voiceCheck = result && result.ok ? 'ok' : 'failed';
              } catch (error) {
                voiceCheck = 'failed: ' + (error && error.message ? error.message : error);
              }
            }
            let spellCheck = 'skipped';
            try {
              const entries = await window.vidro.spell.review('Olá mundo, isto está erraddo.');
              spellCheck = entries.map((entry) => entry.word + ':' + (entry.suggestions[0] || '')).join(' ');
            } catch (error) {
              spellCheck = 'failed: ' + (error && error.message ? error.message : error);
            }
            let insertCheck = 'hook unavailable';
            if (typeof window.__vidroInsertTest === 'function') {
              try {
                insertCheck = JSON.stringify(await window.__vidroInsertTest());
              } catch (error) {
                insertCheck = 'failed: ' + (error && error.message ? error.message : error);
              }
            }
            let voiceWav = 'skipped';
            const wav = ${wavLiteral};
            if (wav && typeof window.__vidroVoiceWavTest === 'function') {
              try {
                const wavResult = await Promise.race([
                  window.__vidroVoiceWavTest(wav),
                  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 90000)),
                ]);
                voiceWav = JSON.stringify(wavResult);
              } catch (error) {
                voiceWav = 'failed: ' + (error && error.message ? error.message : error);
              }
            }
            return {
              domNotes: document.querySelectorAll('.note-item').length,
              titlebar: Boolean(document.querySelector('.titlebar')),
              voiceButton: Boolean(document.querySelector('#voiceBtn')),
              created: created.title,
              updated: updated.body,
              listed: listed.notes.length,
              removed,
              after: after.notes.length,
              recordingCheck: savedRecording ? ((recordingBytes?.length || 0) + ':' + recordingAfterDelete) : 'failed',
              tagsCheck: tagged.tags.join(',') + ':' + tagged.pinned,
              backupCheck: backupCreated.ok ? backupList.length : 'failed',
              pdfCheck: pdfResult.ok ? 'ok' : String(pdfResult.error || 'failed'),
              settingsCheck,
              aiCheck,
              aiModelStatusCheck,
              voiceCheck,
              spellCheck,
              insertCheck,
              voiceWav,
              fatal: document.body.innerText.includes('não conseguiu iniciar'),
            };
          })()`);
          console.log('[smoke] dom', JSON.stringify(snapshot));
        } catch (error) {
          console.error('[smoke] check failed', error);
        }
        mockAi.close();
        app.quit();
      }, 3500);
    });
  }

  mainWindow.once('ready-to-show', () => {
    if (SMOKE_TEST) return;
    mainWindow.show();
    sendToRenderer('window:state', { maximized: mainWindow.isMaximized() });
  });

  mainWindow.on('maximize', () => sendToRenderer('window:state', { maximized: true }));
  mainWindow.on('unmaximize', () => sendToRenderer('window:state', { maximized: false }));

  mainWindow.on('close', (event) => {
    if (!quitting && SMOKE_TEST) {
      event.preventDefault();
      return;
    }
    quitting = true;
  });

  attachEditorContextMenu(mainWindow);

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow.webContents.getURL()) event.preventDefault();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

// Right-click menu with spelling suggestions and "add to dictionary".
function attachEditorContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    if (!params.isEditable && !params.selectionText && !params.misspelledWord) return;
    const template = [];

    if (params.misspelledWord) {
      const suggestions = Array.isArray(params.dictionarySuggestions)
        ? params.dictionarySuggestions.slice(0, 5)
        : [];
      for (const suggestion of suggestions) {
        template.push({
          label: suggestion,
          click: () => {
            if (!win.isDestroyed()) win.webContents.replaceMisspelling(suggestion);
          },
        });
      }
      if (!suggestions.length) template.push({ label: 'Nenhuma sugestão', enabled: false });
      template.push({ type: 'separator' });
      template.push({
        label: `Adicionar “${params.misspelledWord}” ao dicionário`,
        click: () => {
          if (win.isDestroyed()) return;
          win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord);
          addPersonalWord(params.misspelledWord).catch(() => {});
        },
      });
      template.push({ type: 'separator' });
    }

    if (params.isEditable) {
      template.push(
        { role: 'cut', label: 'Recortar' },
        { role: 'copy', label: 'Copiar' },
        { role: 'paste', label: 'Colar' },
        { type: 'separator' },
        { role: 'selectAll', label: 'Selecionar tudo' },
      );
    } else if (params.selectionText) {
      template.push({ role: 'copy', label: 'Copiar' });
    }

    if (template.length) Menu.buildFromTemplate(template).popup({ window: win });
  });
}

/* ------------------------------------------------------------------ */
/* Session permissions                                                 */
/* ------------------------------------------------------------------ */

function setupSession() {
  const ses = mainWindow ? mainWindow.webContents.session : require('electron').session.defaultSession;

  // Portuguese spell checking for typed and dictated text. On Linux the
  // Hunspell dictionary has to be available (hunspell-pt-br).
  try {
    const available = ses.availableSpellCheckerLanguages || [];
    const language = ['pt-BR', 'pt_BR', 'pt'].find((code) => available.includes(code));
    ses.setSpellCheckerEnabled(true);
    if (language) ses.setSpellCheckerLanguages([language]);
    else console.warn('[vidro] nenhum dicionário nativo de português disponível');
  } catch (error) {
    console.warn('[vidro] spellchecker unavailable:', error?.message || error);
  }

  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (['media', 'audioCapture', 'speechRecognition'].includes(permission)) {
      callback(true);
      return;
    }
    callback(false);
  });
  ses.setPermissionCheckHandler((_webContents, permission) => (
    ['media', 'audioCapture', 'speechRecognition'].includes(permission)
  ));
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

function registerIpc() {
  ipcMain.handle('app:info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    arch: process.arch,
  }));

  ipcMain.handle('app:open-data-folder', async () => {
    const dir = app.getPath('userData');
    await fsp.mkdir(dir, { recursive: true });
    const error = await shell.openPath(dir);
    return { ok: !error, error };
  });

  ipcMain.handle('notes:list', () => withNotesLock(async () => ({
    notes: (await readNotes()).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    settings: getSettings(),
  })));
  ipcMain.handle('notes:create', (_event, patch) => withNotesLock(() => createNote(patch || {})));
  ipcMain.handle('notes:update', (_event, payload = {}) => withNotesLock(() => updateNote(payload.id, payload.patch || {})));
  ipcMain.handle('notes:remove', (_event, id) => withNotesLock(() => deleteNote(id)));

  ipcMain.handle('notes:export', async (_event, id) => {
    const note = (await readNotes()).find((item) => item.id === id);
    if (!note) return { ok: false, error: 'Nota não encontrada.' };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar nota',
      defaultPath: path.join(app.getPath('documents'), `${safeFileName(note.title)}.txt`),
      filters: [
        { name: 'Texto', extensions: ['txt'] },
        { name: 'Markdown', extensions: ['md'] },
      ],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    const content = note.title ? `${note.title}\n\n${note.body}` : note.body;
    await fsp.writeFile(result.filePath, content, 'utf8');
    return { ok: true, path: result.filePath };
  });

  ipcMain.handle('notes:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Importar notas',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Notas', extensions: ['txt', 'md', 'markdown'] }],
    });
    if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true };
    const imported = await withNotesLock(async () => {
      const created = [];
      for (const filePath of result.filePaths) {
        try {
          const stat = await fsp.stat(filePath);
          if (stat.size > 10_000_000) continue;
          const body = await fsp.readFile(filePath, 'utf8');
          const title = path.basename(filePath, path.extname(filePath));
          created.push(await createNote({ title, body: body.slice(0, MAX_NOTE_LENGTH) }));
        } catch {
          /* skip unreadable file */
        }
      }
      return created;
    });
    return { ok: imported.length > 0, notes: imported };
  });

  ipcMain.handle('notes:export-pdf', (_event, id) => exportPdf(id));

  ipcMain.handle('backups:list', async () => {
    const dir = backupsDir();
    const entries = (await fsp.readdir(dir).catch(() => []))
      .filter((name) => /^notes-.*\.json$/.test(name));
    const items = [];
    for (const name of entries) {
      const stat = await fsp.stat(path.join(dir, name)).catch(() => null);
      if (stat) items.push({ name, size: stat.size, createdAt: stat.mtimeMs });
    }
    return items.sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  });

  ipcMain.handle('backups:create', async () => {
    const name = await createBackup('manual');
    return { ok: Boolean(name), name };
  });

  ipcMain.handle('backups:restore', async (_event, name) => {
    if (!isSafeBackupName(name)) return { ok: false, error: 'Backup inválido.' };
    const source = path.join(backupsDir(), name);
    if (!fs.existsSync(source)) return { ok: false, error: 'Backup não encontrado.' };
    await withNotesLock(async () => {
      await createBackup('before-restore');
      await fsp.copyFile(source, userFile('notes.json'));
      notesCache = null;
      await readNotes();
    });
    return { ok: true };
  });

  ipcMain.handle('settings:set', (_event, patch) => setSettings(patch || {}));

  ipcMain.handle('ai:complete', async (_event, payload = {}) => {
    const settings = getSettings();
    const messages = Array.isArray(payload.messages)
      ? payload.messages
          .filter((message) => message
            && ['system', 'user', 'assistant'].includes(message.role)
            && typeof message.content === 'string')
          .slice(-20)
          .map((message) => ({ role: message.role, content: message.content.slice(0, 40000) }))
      : [];
    if (!messages.length) throw new Error('Nada para enviar à IA.');

    if (settings.aiProvider === 'embedded') {
      const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const conversation = messages.filter((m) => m.role !== 'system');
      const last = conversation[conversation.length - 1];
      const history = conversation.slice(0, -1)
        .map((m) => `${m.role === 'assistant' ? 'Assistente' : 'Usuário'}: ${m.content}`)
        .join('\n\n');
      const user = history
        ? `${history}\n\nUsuário: ${last?.content || ''}\nAssistente:`
        : (last?.content || '');
      return embeddedAi.generate({ system, user });
    }

    const local = settings.aiProvider !== 'online';
    const base = local ? settings.aiLocalBase : settings.aiApiBase;
    const model = local ? settings.aiLocalModel : settings.aiApiModel;
    const key = local ? '' : settings.aiApiKey;

    if (!local && !key) throw new Error('Configure uma chave de API em Ajustes → Inteligência artificial.');
    if (!model) throw new Error('Escolha um modelo de IA em Ajustes.');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180000);
    try {
      const response = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(key ? { Authorization: `Bearer ${key}` } : {}),
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          max_tokens: 1200,
          stream: false,
        }),
        signal: controller.signal,
      });
      const raw = await response.text();
      if (!response.ok) {
        throw new Error(`O provedor de IA respondeu ${response.status}: ${raw.slice(0, 240)}`);
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error('Resposta inválida do provedor de IA.');
      }
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('A IA não retornou texto.');
      return content.trim();
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('A IA demorou demais para responder.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  });

  let aiDownload = null;
  ipcMain.handle('ai:model-status', () => embeddedAi.status());
  ipcMain.handle('ai:download-model', async (event) => {
    if (aiDownload) return aiDownload;
    const controller = new AbortController();
    aiDownload = (async () => {
      try {
        return await embeddedAi.download((progress) => {
          event.sender.send('ai:download-progress', progress);
        }, controller.signal);
      } finally {
        aiDownload = null;
      }
    })();
    return aiDownload;
  });

  ipcMain.handle('recordings:save', async (_event, payload = {}) => {
    const noteId = typeof payload.noteId === 'string' ? payload.noteId : '';
    if (!noteId || !payload.data) return null;
    const mime = typeof payload.mime === 'string' ? payload.mime.slice(0, 60) : 'audio/webm';
    const extension = mime.includes('ogg') ? 'ogg'
      : mime.includes('mp4') ? 'm4a'
        : mime.includes('wav') ? 'wav' : 'webm';
    const id = crypto.randomUUID();
    const file = `${id}.${extension}`;
    const dir = recordingsDir();
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(path.join(dir, file), Buffer.from(payload.data));

    const recording = {
      id,
      file,
      mime,
      duration: Math.max(0, Math.min(86400, Number(payload.duration) || 0)),
      createdAt: Date.now(),
    };
    const updatedNote = await withNotesLock(async () => {
      const notes = await readNotes();
      const note = notes.find((item) => item.id === noteId);
      if (!note) return null;
      note.recordings = sanitizeRecordings([...(note.recordings || []), recording]);
      note.updatedAt = Date.now();
      await writeNotes(notes);
      return note;
    });
    if (!updatedNote) {
      await fsp.rm(path.join(dir, file), { force: true }).catch(() => {});
      return null;
    }
    return recording;
  });

  ipcMain.handle('recordings:read', async (_event, file) => {
    if (!isSafeRecordingName(file)) throw new Error('Arquivo de gravação inválido.');
    return fsp.readFile(path.join(recordingsDir(), file));
  });

  ipcMain.handle('recordings:remove', async (_event, payload = {}) => {
    const noteId = typeof payload.noteId === 'string' ? payload.noteId : '';
    const file = typeof payload.file === 'string' ? payload.file : '';
    if (!isSafeRecordingName(file)) return false;
    await withNotesLock(async () => {
      const notes = await readNotes();
      const note = notes.find((item) => item.id === noteId);
      if (!note) return;
      const next = (note.recordings || []).filter((recording) => recording.file !== file);
      if (next.length === (note.recordings || []).length) return;
      note.recordings = next;
      note.updatedAt = Date.now();
      await writeNotes(notes);
    });
    await fsp.rm(path.join(recordingsDir(), file), { force: true }).catch(() => {});
    return true;
  });

  ipcMain.handle('spell:review', (_event, text) => reviewText(text));
  ipcMain.handle('spell:add-word', (_event, raw) => addPersonalWord(raw));

  ipcMain.handle('update:support', () => updateSupport());
  ipcMain.handle('update:state', () => updateState);
  ipcMain.handle('update:check', async () => {
    const support = updateSupport();
    if (!support.supported) return { ok: false, reason: support.reason };
    try {
      await updater.checkForUpdates();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: String(error?.message || error) };
    }
  });
  ipcMain.handle('update:download', async () => {
    if (!updater) return false;
    try {
      await updater.downloadUpdate();
      return true;
    } catch {
      return false;
    }
  });
  ipcMain.handle('update:install', () => {
    if (!updater) return false;
    updater.quitAndInstall(false, true);
    return true;
  });
  ipcMain.handle('update:open-releases', () => shell.openExternal(RELEASES_URL));

  ipcMain.handle('voice:model', async () => {
    const file = path.join(RESOURCES_DIR, 'vosk-model-pt.tar.gz');
    try {
      const data = await fsp.readFile(file);
      return data;
    } catch {
      throw new Error('Modelo de voz não encontrado na instalação.');
    }
  });

  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:toggle-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.close());
  ipcMain.on('window:toggle-fullscreen', () => {
    if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
  });
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    if (isWindows) app.setAppUserModelId('com.vidro.notes');
    Menu.setApplicationMenu(null);
    registerIpc();
    createWindow();
    setupSession();
    setupUpdater();

    // Warm up the note store so a corrupt file is handled before the UI reads it.
    try {
      await withNotesLock(() => readNotes());
      await maybeAutoBackup();
    } catch {
      /* the renderer will surface the failure */
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on('window-all-closed', () => {
    if (!isMac) app.quit();
  });

  app.on('before-quit', () => {
    quitting = true;
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[vidro] unhandled rejection:', reason);
});
