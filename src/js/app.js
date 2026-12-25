import {
  applyCorrections,
  tokenizeCommand,
  joinTokens,
  startsSentence,
  capitalizeFirst,
  capitalizeSentences,
} from './dictation.mjs';
import { replaceWord } from './spell.mjs';
import { buildMessages, TRANSLATE_LANGUAGES } from './ai.mjs';
import { buildDictationGrammar } from './vocabulary.mjs';

const $ = (id) => document.getElementById(id);

const els = {
  saveChip: $('saveChip'),
  saveChipLabel: $('saveChipLabel'),
  winMin: $('winMin'),
  winMax: $('winMax'),
  winMaxIcon: $('winMaxIcon'),
  winClose: $('winClose'),

  newNoteBtn: $('newNoteBtn'),
  searchInput: $('searchInput'),
  searchClear: $('searchClear'),
  notesList: $('notesList'),
  notesEmpty: $('notesEmpty'),
  notesEmptyText: $('notesEmptyText'),
  notesCount: $('notesCount'),
  sortBtn: $('sortBtn'),
  sortLabel: $('sortLabel'),
  importBtn: $('importBtn'),
  settingsBtn: $('settingsBtn'),
  versionChip: $('versionChip'),

  editorEmpty: $('editorEmpty'),
  emptyNewNote: $('emptyNewNote'),
  editor: $('editor'),
  noteTitle: $('noteTitle'),
  noteBody: $('noteBody'),
  pinBtn: $('pinBtn'),
  ttsBtn: $('ttsBtn'),
  tagList: $('tagList'),
  tagInput: $('tagInput'),
  exportMenu: $('exportMenu'),
  exportText: $('exportText'),
  exportPdf: $('exportPdf'),
  focusBtn: $('focusBtn'),
  voiceBtn: $('voiceBtn'),
  spellBtn: $('spellBtn'),
  aiBtn: $('aiBtn'),
  exportBtn: $('exportBtn'),
  deleteBtn: $('deleteBtn'),
  wordCount: $('wordCount'),
  charCount: $('charCount'),
  fontDown: $('fontDown'),
  fontUp: $('fontUp'),
  fontSizeLabel: $('fontSizeLabel'),

  voiceDock: $('voiceDock'),
  voiceStatus: $('voiceStatus'),
  voicePartial: $('voicePartial'),
  voiceWave: $('voiceWave'),
  voiceTime: $('voiceTime'),
  voiceStop: $('voiceStop'),
  recordingsBar: $('recordingsBar'),
  saveAudioToggle: $('saveAudioToggle'),
  voiceModeSegmented: $('voiceModeSegmented'),
  voiceModeSub: $('voiceModeSub'),
  voiceModeChip: $('voiceModeChip'),

  settingsModal: $('settingsModal'),
  settingsBackdrop: $('settingsBackdrop'),
  settingsClose: $('settingsClose'),
  settingsDone: $('settingsDone'),
  themeSegmented: $('themeSegmented'),
  fontRange: $('fontRange'),
  fontRangeLabel: $('fontRangeLabel'),
  correctionsInput: $('correctionsInput'),
  openDataBtn: $('openDataBtn'),
  aboutVersion: $('aboutVersion'),
  aboutPlatform: $('aboutPlatform'),
  aboutElectron: $('aboutElectron'),

  confirmModal: $('confirmModal'),
  confirmBackdrop: $('confirmBackdrop'),
  confirmTitle: $('confirmTitle'),
  confirmMessage: $('confirmMessage'),
  confirmCancel: $('confirmCancel'),
  confirmOk: $('confirmOk'),

  spellModal: $('spellModal'),
  spellBackdrop: $('spellBackdrop'),
  spellClose: $('spellClose'),
  spellDone: $('spellDone'),
  spellBody: $('spellBody'),

  aiModal: $('aiModal'),
  aiBackdrop: $('aiBackdrop'),
  aiClose: $('aiClose'),
  aiProviderChip: $('aiProviderChip'),
  aiActions: $('aiActions'),
  aiTranslateRow: $('aiTranslateRow'),
  aiLanguage: $('aiLanguage'),
  aiTranslateGo: $('aiTranslateGo'),
  aiOutput: $('aiOutput'),
  aiAskForm: $('aiAskForm'),
  aiAskInput: $('aiAskInput'),
  aiSend: $('aiSend'),
  aiStatus: $('aiStatus'),
  aiCopy: $('aiCopy'),
  aiInsert: $('aiInsert'),
  aiReplace: $('aiReplace'),
  aiProviderSegmented: $('aiProviderSegmented'),
  aiLocalGroup: $('aiLocalGroup'),
  aiOnlineGroup: $('aiOnlineGroup'),
  aiEmbeddedGroup: $('aiEmbeddedGroup'),
  aiEmbeddedStatus: $('aiEmbeddedStatus'),
  aiEmbeddedDownload: $('aiEmbeddedDownload'),
  aiEmbeddedProgress: $('aiEmbeddedProgress'),
  aiEmbeddedProgressBar: $('aiEmbeddedProgressBar'),
  aiEmbeddedProgressValue: $('aiEmbeddedProgressValue'),
  aiLocalBase: $('aiLocalBase'),
  aiLocalModel: $('aiLocalModel'),
  aiApiBase: $('aiApiBase'),
  aiApiKey: $('aiApiKey'),
  aiApiModel: $('aiApiModel'),
  backupSummary: $('backupSummary'),
  backupCreate: $('backupCreate'),
  backupList: $('backupList'),

  quickModal: $('quickModal'),
  quickBackdrop: $('quickBackdrop'),
  quickInput: $('quickInput'),
  quickList: $('quickList'),

  updateBtn: $('updateBtn'),
  updateModal: $('updateModal'),
  updateBackdrop: $('updateBackdrop'),
  updateClose: $('updateClose'),
  updateTitle: $('updateTitle'),
  updateSub: $('updateSub'),
  updateAction: $('updateAction'),
  updateReleases: $('updateReleases'),
  updateProgress: $('updateProgress'),
  updateProgressBar: $('updateProgressBar'),
  updateNote: $('updateNote'),

  toasts: $('toasts'),
};

const state = {
  notes: [],
  currentId: null,
  settings: { theme: 'dark', fontSize: 16, lastNoteId: '', corrections: [], personalWords: [], voiceMode: 'local', saveAudio: true },
  search: '',
  saveTimer: null,
  saveDeadline: 0,
  revision: 0,
  confirmAction: null,
  voice: { active: false, session: null, errorTimer: null, lastPartialSave: 0 },
};

const wave = {
  samples: null,
  heights: null,
  raf: null,
  loading: false,
  ctx: null,
  gradient: null,
  gradientWidth: 0,
};

const systemLight = window.matchMedia('(prefers-color-scheme: light)');

const updater = {
  support: { supported: false, reason: 'unavailable', version: '' },
  state: { status: 'idle' },
  autoTimer: null,
};

const audioPlayer = new Audio();
const audioUrls = new Map();
let playingRecording = null;
let voiceTimer = null;
let voiceStartedAt = 0;

const ai = {
  busy: false,
  lastAnswer: '',
  anchorStart: 0,
  anchorEnd: 0,
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function countWords(text) {
  const trimmed = String(text || '').trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function currentNote() {
  return state.notes.find((note) => note.id === state.currentId) || null;
}

function plural(value, singular, pluralForm) {
  return `${value} ${value === 1 ? singular : pluralForm}`;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function svgIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', name);
  svg.append(use);
  return svg;
}

function relativeDate(timestamp) {
  const date = new Date(timestamp || Date.now());
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  if (time >= startOfToday - 86400000) return 'ontem';
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function toast(message, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast${kind === 'error' ? ' is-error' : ''}`;
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('class', 'icon');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', kind === 'error' ? '#i-close' : '#i-check');
  icon.appendChild(use);
  const text = document.createElement('span');
  text.textContent = message;
  el.append(icon, text);
  els.toasts.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function setSaveChip(kind) {
  els.saveChip.classList.toggle('is-saving', kind === 'saving');
  els.saveChip.classList.toggle('is-error', kind === 'error');
  els.saveChipLabel.textContent = kind === 'saving' ? 'Salvando…' : kind === 'error' ? 'Erro ao salvar' : 'Tudo salvo';
}

function persistSettings(patch) {
  Object.assign(state.settings, patch);
  window.vidro.settings.set(patch).catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Notes list                                                          */
/* ------------------------------------------------------------------ */

const SORT_MODES = [
  { value: 'recent', label: 'Recentes' },
  { value: 'oldest', label: 'Antigas' },
  { value: 'title', label: 'A–Z' },
];

function noteSearchText(note) {
  return normalize(`${note.title} ${note.body} ${(note.tags || []).join(' ')}`);
}

function sortNotes(list) {
  const mode = state.settings.sortMode || 'recent';
  return list.slice().sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (mode === 'oldest') return (a.updatedAt || 0) - (b.updatedAt || 0);
    if (mode === 'title') {
      return (a.title.trim() || 'Sem título').localeCompare(b.title.trim() || 'Sem título', 'pt-BR');
    }
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

function applySortMode() {
  const mode = state.settings.sortMode || 'recent';
  const entry = SORT_MODES.find((item) => item.value === mode) || SORT_MODES[0];
  els.sortLabel.textContent = entry.label;
  els.sortBtn.title = `Ordenar: ${entry.label} (clique para mudar)`;
}

function noteItem(note) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `note-item${note.id === state.currentId ? ' is-active' : ''}`;
  button.dataset.id = note.id;

  const head = document.createElement('span');
  head.className = 'note-item-head';
  if (note.pinned) {
    const pin = svgIcon('#i-pin');
    pin.classList.add('note-item-pin');
    head.append(pin);
  }
  const title = document.createElement('span');
  title.className = 'note-item-title';
  title.textContent = note.title.trim() || 'Sem título';
  head.append(title);

  const excerpt = document.createElement('span');
  excerpt.className = 'note-item-excerpt';
  excerpt.textContent = note.body.replace(/\s+/g, ' ').trim().slice(0, 90) || 'Nota vazia';

  const meta = document.createElement('span');
  meta.className = 'note-item-meta';
  const words = document.createElement('span');
  words.textContent = plural(countWords(note.body), 'palavra', 'palavras');
  const date = document.createElement('span');
  date.textContent = relativeDate(note.updatedAt);
  meta.append(words, date);

  button.append(head);

  const tags = note.tags || [];
  if (tags.length) {
    const tagRow = document.createElement('span');
    tagRow.className = 'note-item-tags';
    for (const tag of tags.slice(0, 2)) {
      const chip = document.createElement('span');
      chip.className = 'note-tag';
      chip.textContent = tag;
      tagRow.append(chip);
    }
    if (tags.length > 2) {
      const more = document.createElement('span');
      more.className = 'note-tag';
      more.textContent = `+${tags.length - 2}`;
      tagRow.append(more);
    }
    button.append(tagRow);
  }

  button.append(excerpt, meta);
  button.addEventListener('click', () => openNote(note.id));
  return button;
}

function renderNotes() {
  const query = normalize(state.search.trim());
  const filtered = query
    ? state.notes.filter((note) => noteSearchText(note).includes(query))
    : state.notes;
  const ordered = sortNotes(filtered);

  els.notesList.replaceChildren(...ordered.map(noteItem));
  els.notesEmpty.hidden = ordered.length > 0;
  els.notesEmptyText.textContent = query ? 'Nenhuma nota combina com a busca.' : 'Nenhuma nota ainda.';
  els.notesCount.textContent = query
    ? `${ordered.length} de ${state.notes.length}`
    : plural(state.notes.length, 'nota', 'notas');
}

function updateNoteItem(note) {
  const item = els.notesList.querySelector(`.note-item[data-id="${CSS.escape(note.id)}"]`);
  if (!item) return;
  item.querySelector('.note-item-title').textContent = note.title.trim() || 'Sem título';
  item.querySelector('.note-item-excerpt').textContent = note.body.replace(/\s+/g, ' ').trim().slice(0, 90) || 'Nota vazia';
  const meta = item.querySelector('.note-item-meta');
  if (meta) {
    meta.firstElementChild.textContent = plural(countWords(note.body), 'palavra', 'palavras');
    meta.lastElementChild.textContent = relativeDate(note.updatedAt);
  }
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

function updateCounts() {
  const text = els.noteBody.value;
  const words = countWords(text);
  els.wordCount.textContent = plural(words, 'palavra', 'palavras');
  els.charCount.textContent = plural(text.length, 'caractere', 'caracteres');
}

// Counting words and refreshing the sidebar excerpt is O(note size); coalesce
// it so dictation partials do not do that work several times per second.
let metricsTimer = null;
let metricsNote = null;

function scheduleMetrics(note) {
  metricsNote = note;
  if (metricsTimer) return;
  metricsTimer = setTimeout(() => {
    metricsTimer = null;
    if (metricsNote) updateNoteItem(metricsNote);
    updateCounts();
    metricsNote = null;
  }, 120);
}

function setActiveNoteItem(id) {
  for (const item of els.notesList.querySelectorAll('.note-item')) {
    item.classList.toggle('is-active', item.dataset.id === id);
  }
}

function showEmptyState() {
  state.currentId = null;
  els.editor.hidden = true;
  els.editorEmpty.hidden = false;
  els.recordingsBar.hidden = true;
  els.pinBtn.classList.remove('is-active');
  els.pinBtn.setAttribute('aria-pressed', 'false');
  els.tagList.replaceChildren();
  renderNotes();
}

function renderTags() {
  const tags = currentNote()?.tags || [];
  els.tagList.replaceChildren(...tags.map((tag) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    const label = document.createElement('span');
    label.textContent = tag;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remover etiqueta ${tag}`);
    remove.addEventListener('click', () => updateTags(tags.filter((item) => item !== tag)));
    chip.append(label, remove);
    return chip;
  }));
}

async function updateTags(tags) {
  const note = currentNote();
  if (!note) return;
  note.tags = tags;
  renderTags();
  updateNoteItem(note);
  try {
    await window.vidro.notes.update(note.id, { tags });
    renderNotes();
  } catch {
    toast('Não foi possível salvar as etiquetas.', 'error');
  }
}

async function addTagFromInput() {
  const note = currentNote();
  if (!note) return;
  const tag = els.tagInput.value.trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!tag) return;
  els.tagInput.value = '';
  if ((note.tags || []).includes(tag)) return;
  await updateTags([...(note.tags || []), tag]);
}

async function togglePin() {
  const note = currentNote();
  if (!note) return;
  note.pinned = !note.pinned;
  els.pinBtn.classList.toggle('is-active', note.pinned);
  els.pinBtn.setAttribute('aria-pressed', String(note.pinned));
  try {
    await window.vidro.notes.update(note.id, { pinned: note.pinned });
    renderNotes();
    toast(note.pinned ? 'Nota fixada.' : 'Nota desafixada.');
  } catch {
    note.pinned = !note.pinned;
    els.pinBtn.classList.toggle('is-active', note.pinned);
    els.pinBtn.setAttribute('aria-pressed', String(note.pinned));
    toast('Não foi possível fixar a nota.', 'error');
  }
}

async function openNote(id, options = {}) {
  if (id === state.currentId && !options.force) return;
  stopSpeech();
  toggleExportMenu(false);
  if (!audioPlayer.paused) audioPlayer.pause();
  playingRecording = null;
  await flushSave();
  if (state.voice.active || !els.voiceDock.hidden) await stopVoice();

  const note = state.notes.find((item) => item.id === id);
  if (!note) return;

  state.currentId = id;
  els.noteTitle.value = note.title;
  els.noteBody.value = note.body;
  els.editor.hidden = false;
  els.editorEmpty.hidden = true;
  setSaveChip('saved');
  updateCounts();
  renderRecordings();
  renderTags();
  els.pinBtn.classList.toggle('is-active', Boolean(note.pinned));
  els.pinBtn.setAttribute('aria-pressed', String(Boolean(note.pinned)));
  if (els.notesList.querySelector(`.note-item[data-id="${CSS.escape(id)}"]`)) setActiveNoteItem(id);
  else renderNotes();
  persistSettings({ lastNoteId: id });

  if (options.focusTitle) els.noteTitle.focus();
  else if (options.focusBody) els.noteBody.focus();
}

async function createNote() {
  await flushSave();
  if (state.voice.active || !els.voiceDock.hidden) await stopVoice();
  if (state.search) {
    state.search = '';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
  }
  try {
    const note = await window.vidro.notes.create({ title: '', body: '' });
    state.notes.unshift(note);
    await openNote(note.id, { focusTitle: true });
  } catch {
    toast('Não foi possível criar a nota.', 'error');
  }
}

function scheduleSave() {
  state.revision += 1;
  setSaveChip('saving');
  const now = Date.now();
  // Continuous input (especially dictation partials) keeps resetting the
  // debounce; the deadline guarantees a write at least every few seconds.
  if (!state.saveDeadline) state.saveDeadline = now + 4000;
  const delay = Math.max(0, Math.min(400, state.saveDeadline - now));
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    state.saveTimer = null;
    state.saveDeadline = 0;
    saveCurrent();
  }, delay);
}

async function saveCurrent() {
  const note = currentNote();
  if (!note) return;
  const revision = state.revision;
  const title = els.noteTitle.value;
  const body = els.noteBody.value;

  note.title = title;
  note.body = body;
  note.updatedAt = Date.now();
  updateNoteItem(note);

  try {
    const saved = await window.vidro.notes.update(note.id, { title, body });
    note.title = saved.title;
    note.updatedAt = saved.updatedAt;
    if (state.revision === revision) setSaveChip('saved');
  } catch {
    setSaveChip('error');
    toast('Não foi possível salvar a nota.', 'error');
  }
}

async function flushSave() {
  if (!state.saveTimer) return;
  clearTimeout(state.saveTimer);
  state.saveTimer = null;
  state.saveDeadline = 0;
  await saveCurrent();
}

function requestDelete() {
  const note = currentNote();
  if (!note) return;
  askConfirm({
    title: 'Excluir nota?',
    message: `“${note.title.trim() || 'Sem título'}” será removida para sempre.`,
    okLabel: 'Excluir',
    action: async () => {
      if (state.voice.active || !els.voiceDock.hidden) await stopVoice();
      await flushSave();
      try {
        await window.vidro.notes.remove(note.id);
        state.notes = state.notes.filter((item) => item.id !== note.id);
        if (state.notes.length) await openNote(state.notes[0].id);
        else showEmptyState();
        renderNotes();
        toast('Nota excluída.');
      } catch {
        toast('Não foi possível excluir a nota.', 'error');
      }
    },
  });
}

async function exportCurrent() {
  const note = currentNote();
  if (!note) return;
  await flushSave();
  const result = await window.vidro.notes.export(note.id);
  if (result.ok) toast('Nota exportada.');
  else if (!result.canceled) toast(result.error || 'Não foi possível exportar.', 'error');
}

async function importNotes() {
  await flushSave();
  const result = await window.vidro.notes.import();
  if (!result.ok) {
    if (!result.canceled) toast('Não foi possível importar.', 'error');
    return;
  }
  state.notes = [...result.notes, ...state.notes];
  await openNote(result.notes[0].id);
  toast(result.notes.length > 1 ? `${result.notes.length} notas importadas.` : 'Nota importada.');
}

/* ------------------------------------------------------------------ */
/* Voice dictation                                                     */
/* ------------------------------------------------------------------ */

let voiceRenderQueued = false;

function renderVoiceText(immediate = false) {
  // Vosk partials arrive many times per second; coalesce editor writes to
  // one per animation frame so long notes never make typing lag behind speech.
  if (!immediate) {
    if (voiceRenderQueued) return;
    voiceRenderQueued = true;
    requestAnimationFrame(() => {
      voiceRenderQueued = false;
      renderVoiceText(true);
    });
    return;
  }
  const session = state.voice.session;
  if (!session || session.noteId !== state.currentId) return;
  const ta = els.noteBody;
  const partial = session.partial.trim();
  let inserted = session.committed;
  if (partial) {
    inserted += (inserted && !/[\s\n]$/.test(inserted) ? ' ' : '') + partial;
  }
  // Replace only the dictated range instead of rewriting the whole note.
  const start = Math.min(session.insertStart, ta.value.length);
  const end = Math.min(start + session.insertLength, ta.value.length);
  ta.setRangeText(inserted, start, end, 'end');
  session.insertLength = inserted.length;
  els.voicePartial.textContent = partial || 'Fale algo.';

  const note = currentNote();
  if (note) {
    note.body = ta.value;
    note.updatedAt = Date.now();
    // Sidebar word counts are O(note size): refresh them only on final text.
    if (!partial) scheduleMetrics(note);
  }
  const now = Date.now();
  if (!partial || now - (state.voice.lastPartialSave || 0) >= 900) {
    state.voice.lastPartialSave = now;
    scheduleSave();
  }
}

function appendFinal(raw) {
  const session = state.voice.session;
  if (!session || session.noteId !== state.currentId) return;
  const text = applyCorrections(String(raw).trim(), state.settings.corrections);
  if (!text) return;

  const tokens = tokenizeCommand(text);
  if (!tokens.length) return;

  let piece = joinTokens(tokens);
  const context = session.committed || session.before;
  if (startsSentence(context)) piece = capitalizeFirst(piece);
  piece = capitalizeSentences(piece);

  // The very first dictated piece also has to respect the text before the caret.
  const prior = session.committed || session.before;
  const needsSpace = prior
    && !/[\s\n(—]$/.test(prior)
    && !/^[.,!?;:)\]]/.test(piece)
    && !/^\n/.test(piece);
  session.committed += (needsSpace ? ' ' : '') + piece;
  session.partial = '';
  renderVoiceText(true);
}

function reanchorVoice() {
  const session = state.voice.session;
  if (!session) return;
  const ta = els.noteBody;
  const caret = ta.selectionStart ?? ta.value.length;
  session.insertStart = caret;
  session.insertLength = 0;
  session.before = ta.value.slice(0, caret);
  session.committed = '';
  session.partial = '';
}

// Voice engines are imported on demand: the Vosk bundle (~5.8 MB of JS/WASM)
// only when local dictation is used, keeping the notepad's startup light.
// The online engine (Web Speech API) is a tiny module with the same callbacks.
const voiceEngines = { local: null, online: null };
const voiceLoadings = { local: null, online: null };
let activeVoice = null;

function voiceCallbacks() {
  return {
    state: (payload) => onVoiceState(payload?.state),
    partial: (text) => {
      if (!state.voice.active || !state.voice.session) return;
      state.voice.session.partial = applyCorrections(text, state.settings.corrections);
      renderVoiceText();
    },
    final: (text) => {
      if (!state.voice.active) return;
      appendFinal(text);
    },
    level: ({ samples }) => {
      wave.samples = samples;
    },
    error: (message) => onVoiceError(message),
  };
}

function ensureVoice(mode) {
  const kind = mode === 'online' || (!mode && state.settings.voiceMode === 'online') ? 'online' : 'local';
  if (voiceEngines[kind]) return Promise.resolve(voiceEngines[kind]);
  if (!voiceLoadings[kind]) {
    const spec = kind === 'online'
      ? import('./voice-online.js').then((m) => new m.OnlineDictation(voiceCallbacks()))
      : import('./voice.js').then((m) => new m.VoiceDictation(voiceCallbacks()));
    voiceLoadings[kind] = spec
      .then((engine) => {
        voiceEngines[kind] = engine;
        return engine;
      })
      .catch((error) => {
        voiceLoadings[kind] = null;
        throw error;
      });
  }
  return voiceLoadings[kind];
}

function onVoiceState(status) {
  const dock = els.voiceDock;
  if (status === 'loading-model') {
    dock.classList.add('is-loading');
    els.voiceStatus.textContent = 'Preparando voz…';
    els.voicePartial.textContent = 'Carregando o modelo de português…';
    wave.loading = true;
  } else if (status === 'loading-mic') {
    dock.classList.add('is-loading');
    els.voiceStatus.textContent = 'Conectando ao microfone…';
    els.voicePartial.textContent = 'Permita o acesso ao microfone se for pedido.';
    wave.loading = true;
  } else if (status === 'listening') {
    dock.classList.remove('is-loading');
    els.voiceStatus.textContent = 'Ouvindo…';
    els.voicePartial.textContent = 'Fale algo…';
    wave.loading = false;
    startVoiceTimer();
  }
}

function onVoiceError(message) {
  state.voice.active = false;
  state.voice.session = null;
  els.voiceDock.classList.remove('is-loading');
  els.voiceDock.classList.add('is-error');
  els.voiceStatus.textContent = 'Não consegui ouvir';
  els.voicePartial.textContent = message;
  els.voiceBtn.classList.remove('is-active');
  els.voiceBtn.setAttribute('aria-pressed', 'false');
  wave.loading = false;
  stopWave();
  stopVoiceTimer();
  toast(message, 'error');
  clearTimeout(state.voice.errorTimer);
  // Only dismiss the dock if a new dictation has not started in the meantime.
  state.voice.errorTimer = setTimeout(() => {
    if (!state.voice.active) dismissVoiceUi();
  }, 5000);
}

function dismissVoiceUi() {
  state.voice.active = false;
  state.voice.session = null;
  clearTimeout(state.voice.errorTimer);
  els.voiceBtn.classList.remove('is-active');
  els.voiceBtn.setAttribute('aria-pressed', 'false');
  els.voiceDock.hidden = true;
  els.voiceDock.classList.remove('is-error', 'is-loading');
  els.voicePartial.textContent = 'Fale algo…';
  els.voiceStatus.textContent = 'Ouvindo…';
  stopWave();
  stopVoiceTimer();
}

async function startVoice() {
  const note = currentNote();
  if (!note || state.voice.active) return;

  const ta = els.noteBody;
  ta.focus();
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? start;

  state.voice.active = true;
  state.voice.session = {
    noteId: note.id,
    before: ta.value.slice(0, start),
    insertStart: start,
    insertLength: Math.max(0, end - start),
    committed: '',
    partial: '',
  };

  clearTimeout(state.voice.errorTimer);
  els.voiceBtn.classList.add('is-active');
  els.voiceBtn.setAttribute('aria-pressed', 'true');
  els.voiceDock.hidden = false;
  els.voiceDock.classList.remove('is-error');
  els.voiceDock.classList.add('is-loading');
  const online = state.settings.voiceMode === 'online';
  els.voiceStatus.textContent = 'Preparando voz…';
  els.voicePartial.textContent = online
    ? 'Conectando ao serviço de voz online…'
    : 'Carregando o modelo de português…';
  startWave(true);

  try {
    const engine = await ensureVoice(online ? 'online' : 'local');
    activeVoice = engine;
    if (!state.voice.active) return;
    // The personal grammar only biases the local Vosk decoder; the online
    // service already understands common Portuguese, and the "ouvido =
    // escrito" corrections still apply to its results.
    let grammar = null;
    if (!online) {
      try {
        grammar = await buildDictationGrammar({
          notes: state.notes,
          personalWords: state.settings.personalWords || [],
          corrections: state.settings.corrections || [],
        });
      } catch (error) {
        console.warn('[voice] personal vocabulary unavailable', error);
      }
    }
    await engine.start({
      record: state.settings.saveAudio !== false,
      grammar,
    });
  } catch (error) {
    onVoiceError(error?.message || 'Não foi possível carregar o motor de voz.');
  }
}

async function stopVoice() {
  if (!state.voice.active && els.voiceDock.hidden) return;
  const session = state.voice.session;
  if (session?.partial?.trim()) appendFinal(session.partial);
  await flushSave();
  state.voice.active = false;
  state.voice.session = null;
  clearTimeout(state.voice.errorTimer);
  els.voiceBtn.classList.remove('is-active');
  els.voiceBtn.setAttribute('aria-pressed', 'false');
  els.voiceDock.hidden = true;
  els.voiceDock.classList.remove('is-error', 'is-loading');
  els.voicePartial.textContent = 'Fale algo…';
  els.voiceStatus.textContent = 'Ouvindo…';
  stopWave();
  stopVoiceTimer();
  const captured = activeVoice ? await activeVoice.stop() : null;
  activeVoice = null;
  if (captured) await saveVoiceRecording(captured);
}

async function toggleVoice() {
  if (state.voice.active) await stopVoice();
  else await startVoice();
}

/* Recordings -------------------------------------------------------- */

function renderRecordings() {
  const recordings = currentNote()?.recordings || [];
  els.recordingsBar.hidden = recordings.length === 0;
  els.recordingsBar.replaceChildren(...recordings.map(recordingChip));
}

function recordingChip(recording) {
  const isPlaying = playingRecording === recording.file && !audioPlayer.paused;
  const chip = document.createElement('div');
  chip.className = `recording-chip${isPlaying ? ' is-playing' : ''}`;
  chip.dataset.file = recording.file;

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'recording-play';
  play.setAttribute('aria-label', isPlaying ? 'Pausar gravação' : 'Reproduzir gravação');
  play.append(svgIcon(isPlaying ? '#i-pause' : '#i-play'));
  const time = document.createElement('span');
  time.textContent = formatDuration(recording.duration);
  play.append(time);
  play.addEventListener('click', () => toggleRecording(recording));

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'recording-remove';
  remove.setAttribute('aria-label', 'Excluir gravação');
  remove.textContent = '×';
  remove.addEventListener('click', () => removeRecording(recording));

  chip.append(play, remove);
  return chip;
}

async function toggleRecording(recording) {
  try {
    if (playingRecording === recording.file && !audioPlayer.paused) {
      audioPlayer.pause();
      return;
    }
    let url = audioUrls.get(recording.file);
    if (!url) {
      const bytes = await window.vidro.recordings.read(recording.file);
      url = URL.createObjectURL(new Blob([bytes], { type: recording.mime || 'audio/webm' }));
      audioUrls.set(recording.file, url);
    }
    if (playingRecording !== recording.file) {
      audioPlayer.pause();
      audioPlayer.src = url;
      playingRecording = recording.file;
    }
    await audioPlayer.play();
  } catch {
    toast('Não foi possível reproduzir a gravação.', 'error');
  }
  renderRecordings();
}

async function removeRecording(recording) {
  const note = currentNote();
  if (!note) return;
  if (playingRecording === recording.file) {
    audioPlayer.pause();
    audioPlayer.removeAttribute('src');
    audioPlayer.load();
    playingRecording = null;
  }
  const url = audioUrls.get(recording.file);
  if (url) {
    URL.revokeObjectURL(url);
    audioUrls.delete(recording.file);
  }
  await window.vidro.recordings.remove(note.id, recording.file);
  note.recordings = (note.recordings || []).filter((item) => item.file !== recording.file);
  renderRecordings();
}

async function saveVoiceRecording(captured) {
  const note = currentNote();
  if (!note || state.settings.saveAudio === false) return;
  try {
    const saved = await window.vidro.recordings.save({
      noteId: note.id,
      data: captured.data,
      mime: captured.mime,
      duration: captured.duration,
    });
    if (!saved) return;
    note.recordings = [...(note.recordings || []), saved];
    renderRecordings();
    toast(`Gravação salva · ${formatDuration(saved.duration)}`);
  } catch {
    toast('Não foi possível salvar a gravação.', 'error');
  }
}

function startVoiceTimer() {
  stopVoiceTimer();
  voiceStartedAt = Date.now();
  els.voiceTime.textContent = '00:00';
  voiceTimer = setInterval(() => {
    els.voiceTime.textContent = formatDuration((Date.now() - voiceStartedAt) / 1000);
  }, 500);
}

function stopVoiceTimer() {
  if (voiceTimer) clearInterval(voiceTimer);
  voiceTimer = null;
}

audioPlayer.addEventListener('ended', () => {
  playingRecording = null;
  renderRecordings();
});
audioPlayer.addEventListener('play', () => renderRecordings());
audioPlayer.addEventListener('pause', () => renderRecordings());

/* Reading aloud ----------------------------------------------------- */

const tts = { speaking: false, generation: 0 };

function pickPtVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  return voices.find((voice) => /^pt[-_]BR/i.test(voice.lang))
    || voices.find((voice) => /^pt/i.test(voice.lang))
    || null;
}

function setTtsState(speaking) {
  tts.speaking = speaking;
  els.ttsBtn.classList.toggle('is-active', speaking);
  els.ttsBtn.setAttribute('aria-pressed', String(speaking));
  els.ttsBtn.querySelector('use').setAttribute('href', speaking ? '#i-stop' : '#i-volume');
  els.ttsBtn.title = speaking ? 'Parar leitura' : 'Ler a nota em voz alta';
}

function splitForSpeech(text) {
  const parts = String(text).match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [];
  const chunks = [];
  let current = '';
  for (const part of parts) {
    if ((current + part).length > 240 && current.trim()) {
      chunks.push(current.trim());
      current = part;
    } else {
      current += part;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.slice(0, 400);
}

function stopSpeech() {
  if (!tts.speaking) return;
  window.speechSynthesis?.cancel();
  tts.generation += 1;
  setTtsState(false);
}

function toggleSpeech() {
  const synth = window.speechSynthesis;
  if (!synth) {
    toast('Leitura em voz alta indisponível.', 'error');
    return;
  }
  if (tts.speaking) {
    stopSpeech();
    return;
  }
  const chunks = splitForSpeech(els.noteBody.value);
  if (!chunks.length) {
    toast('A nota está vazia.', 'error');
    return;
  }

  const generation = (tts.generation += 1);
  const voice = pickPtVoice();
  setTtsState(true);

  const speakNext = () => {
    if (!tts.speaking || generation !== tts.generation) return;
    const chunk = chunks.shift();
    if (!chunk) {
      setTtsState(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunk);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'pt-BR';
    utterance.rate = 1;
    utterance.onend = () => speakNext();
    utterance.onerror = () => {
      if (generation === tts.generation) setTtsState(false);
    };
    synth.speak(utterance);
  };
  synth.cancel();
  speakNext();
}

/* Focus mode -------------------------------------------------------- */

function toggleFocusMode(force) {
  const next = typeof force === 'boolean' ? force : !document.body.classList.contains('focus-mode');
  document.body.classList.toggle('focus-mode', next);
  els.focusBtn.classList.toggle('is-active', next);
  els.focusBtn.setAttribute('aria-pressed', String(next));
}

/* Quick switcher ---------------------------------------------------- */

const quick = { items: [], index: 0 };

function openQuickSwitcher() {
  els.quickModal.hidden = false;
  els.quickInput.value = '';
  quick.items = sortNotes(state.notes);
  quick.index = 0;
  renderQuickList();
  setTimeout(() => els.quickInput.focus(), 0);
}

function closeQuickSwitcher() {
  els.quickModal.hidden = true;
}

function filterQuick() {
  const query = normalize(els.quickInput.value.trim());
  quick.items = sortNotes(state.notes.filter((note) => !query || noteSearchText(note).includes(query)));
  quick.index = 0;
  renderQuickList();
}

function renderQuickList() {
  if (!quick.items.length) {
    const empty = document.createElement('div');
    empty.className = 'quick-empty';
    empty.textContent = 'Nenhuma nota encontrada.';
    els.quickList.replaceChildren(empty);
    return;
  }
  els.quickList.replaceChildren(...quick.items.map((note, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `quick-item${index === quick.index ? ' is-active' : ''}`;
    const title = document.createElement('span');
    title.className = 'quick-item-title';
    title.textContent = note.title.trim() || 'Sem título';
    const excerpt = document.createElement('span');
    excerpt.className = 'quick-item-excerpt';
    excerpt.textContent = note.body.replace(/\s+/g, ' ').trim().slice(0, 100) || 'Nota vazia';
    button.append(title, excerpt);
    button.addEventListener('click', () => {
      closeQuickSwitcher();
      openNote(note.id);
    });
    return button;
  }));
  els.quickList.querySelector('.quick-item.is-active')?.scrollIntoView({ block: 'nearest' });
}

/* Export menu ------------------------------------------------------- */

function toggleExportMenu(force) {
  const next = typeof force === 'boolean' ? force : els.exportMenu.hidden;
  els.exportMenu.hidden = !next;
  els.exportBtn.setAttribute('aria-expanded', String(next));
}

async function exportPdf() {
  const note = currentNote();
  if (!note) return;
  await flushSave();
  const result = await window.vidro.notes.exportPdf(note.id);
  if (result.ok) toast('PDF exportado.');
  else if (!result.canceled) toast(result.error || 'Não foi possível exportar o PDF.', 'error');
}

/* Backups ----------------------------------------------------------- */

function backupDate(timestamp) {
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

async function loadBackups() {
  try {
    const items = await window.vidro.backups.list();
    els.backupSummary.textContent = items.length
      ? `Último: ${backupDate(items[0].createdAt)} · ${plural(items.length, 'cópia', 'cópias')}`
      : 'Nenhum backup ainda.';
    if (!items.length) {
      const empty = document.createElement('span');
      empty.className = 'backup-empty';
      empty.textContent = 'Os backups aparecem aqui.';
      els.backupList.replaceChildren(empty);
      return;
    }
    els.backupList.replaceChildren(...items.slice(0, 5).map((backup) => {
      const row = document.createElement('div');
      row.className = 'backup-item';
      const date = document.createElement('span');
      date.className = 'backup-item-date';
      date.textContent = backupDate(backup.createdAt);
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'ghost-btn';
      restore.textContent = 'Restaurar';
      restore.addEventListener('click', () => requestRestoreBackup(backup));
      row.append(date, restore);
      return row;
    }));
  } catch {
    els.backupSummary.textContent = 'Não consegui ler os backups.';
  }
}

function requestRestoreBackup(backup) {
  askConfirm({
    title: 'Restaurar backup?',
    message: `As notas atuais serão substituídas pela cópia de ${backupDate(backup.createdAt)}. Um backup do estado atual é criado antes.`,
    okLabel: 'Restaurar',
    action: async () => {
      const result = await window.vidro.backups.restore(backup.name);
      if (!result.ok) {
        toast(result.error || 'Não foi possível restaurar.', 'error');
        return;
      }
      toast('Backup restaurado. Recarregando…');
      setTimeout(() => window.location.reload(), 600);
    },
  });
}

/* Waveform canvas -------------------------------------------------- */

function startWave(loading) {
  wave.loading = Boolean(loading);
  if (!wave.heights) wave.heights = new Float32Array(46);
  if (wave.raf) return;
  let last = 0;
  const tick = (time) => {
    // 30 fps is plenty for the meter and leaves the main thread to the text.
    if (time - last >= 33) {
      last = time;
      drawWave(time);
    }
    wave.raf = requestAnimationFrame(tick);
  };
  wave.raf = requestAnimationFrame(tick);
}

function stopWave() {
  if (wave.raf) cancelAnimationFrame(wave.raf);
  wave.raf = null;
  wave.samples = null;
  wave.loading = false;
  if (wave.heights) wave.heights.fill(0);
}

function drawWave(time) {
  const canvas = els.voiceWave;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = wave.ctx || (wave.ctx = canvas.getContext('2d'));
  ctx.clearRect(0, 0, width, height);

  const bars = wave.heights.length;
  const gap = width / bars;
  const barWidth = Math.max(2 * dpr, gap * 0.42);
  const samples = wave.samples;

  if (!wave.gradient || wave.gradientWidth !== width) {
    wave.gradient = ctx.createLinearGradient(0, 0, width, 0);
    wave.gradient.addColorStop(0, 'rgba(167, 139, 250, 0.95)');
    wave.gradient.addColorStop(0.5, 'rgba(103, 232, 249, 0.9)');
    wave.gradient.addColorStop(1, 'rgba(240, 171, 252, 0.85)');
    wave.gradientWidth = width;
  }
  ctx.fillStyle = wave.gradient;

  for (let i = 0; i < bars; i += 1) {
    let target = 0;
    if (samples && samples.length) {
      const index = Math.floor((i / bars) * samples.length);
      target = Math.abs(samples[index] - 128) / 128;
      target = Math.min(1, Math.pow(target, 0.7) * 1.5);
    } else if (wave.loading) {
      target = 0.1 + 0.08 * Math.sin(time / 380 + i * 0.45) + 0.05 * Math.sin(time / 900 + i);
    }
    wave.heights[i] += (target - wave.heights[i]) * (samples ? 0.4 : 0.12);

    const h = Math.max(1.5 * dpr, wave.heights[i] * height * 0.86);
    const x = i * gap + gap / 2;
    const y = (height - h) / 2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x - barWidth / 2, y, barWidth, h, barWidth / 2);
    else ctx.rect(x - barWidth / 2, y, barWidth, h);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Theme, font size and settings modal                                  */
/* ------------------------------------------------------------------ */

function applyTheme() {
  const choice = state.settings.theme;
  const effective = choice === 'system' ? (systemLight.matches ? 'light' : 'dark') : choice;
  document.body.dataset.theme = effective;
  for (const button of els.themeSegmented.querySelectorAll('button')) {
    button.classList.toggle('is-active', button.dataset.themeValue === choice);
  }
}

function applyFontSize(size) {
  const value = Math.max(13, Math.min(24, Number(size) || 16));
  state.settings.fontSize = value;
  document.documentElement.style.setProperty('--editor-font', `${value}px`);
  els.fontSizeLabel.textContent = String(value);
  els.fontRange.value = String(value);
  els.fontRangeLabel.textContent = String(value);
}

function setFontSize(size) {
  applyFontSize(size);
  persistSettings({ fontSize: state.settings.fontSize });
}

function openSettings() {
  if (state.voice.active || !els.voiceDock.hidden) stopVoice();
  applyTheme();
  applyFontSize(state.settings.fontSize);
  els.correctionsInput.value = (state.settings.corrections || [])
    .map((rule) => `${rule.from} = ${rule.to}`)
    .join('\n');
  els.saveAudioToggle.checked = state.settings.saveAudio !== false;
  syncVoiceSettings();
  syncAiSettings();
  loadBackups();
  els.settingsModal.hidden = false;
}

function parseCorrections(value) {
  const rules = [];
  for (const line of String(value || '').split(/\r?\n/)) {
    const index = line.indexOf('=');
    if (index < 0) continue;
    const from = line.slice(0, index).trim();
    const to = line.slice(index + 1).trim();
    if (from) rules.push({ from, to });
  }
  return rules.slice(0, 200);
}

function commitCorrections() {
  const rules = parseCorrections(els.correctionsInput.value);
  state.settings.corrections = rules;
  persistSettings({ corrections: rules });
}

function closeSettings() {
  els.settingsModal.hidden = true;
}

/* ------------------------------------------------------------------ */
/* Confirm modal                                                       */
/* ------------------------------------------------------------------ */

function askConfirm({ title, message, okLabel, action }) {
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  els.confirmOk.textContent = okLabel || 'Confirmar';
  state.confirmAction = action;
  els.confirmModal.hidden = false;
}

function closeConfirm() {
  state.confirmAction = null;
  els.confirmModal.hidden = true;
}

/* ------------------------------------------------------------------ */
/* Spell checker                                                       */
/* ------------------------------------------------------------------ */

function spellMessage(kind, message, icon = 'check') {
  const wrap = document.createElement('div');
  wrap.className = `spell-state spell-state-${kind}`;

  const orb = document.createElement('span');
  orb.className = 'spell-state-orb';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${icon}`);
  svg.append(use);
  orb.append(svg);

  const text = document.createElement('p');
  text.textContent = message;
  wrap.append(orb, text);
  els.spellBody.replaceChildren(wrap);
}

let spellRequest = 0;

async function openSpellModal() {
  if (!currentNote()) return;
  const request = (spellRequest += 1);
  els.spellModal.hidden = false;
  spellMessage('loading', 'Carregando o dicionário de português…', 'spark');
  try {
    const entries = await window.vidro.spell.review(els.noteBody.value);
    if (request !== spellRequest || els.spellModal.hidden) return;
    renderSpellEntries(entries);
  } catch (error) {
    if (request !== spellRequest || els.spellModal.hidden) return;
    spellMessage('error', error?.message || 'Não foi possível carregar o dicionário.', 'close');
  }
}

function renderSpellEntries(entries) {
  if (!entries.length) {
    spellMessage('clean', 'Nenhum erro encontrado. Seu texto está impecável.');
    return;
  }
  els.spellBody.replaceChildren(...entries.map(spellEntry));
}

function spellEntry(entry) {
  const row = document.createElement('div');
  row.className = 'spell-entry';

  const head = document.createElement('div');
  head.className = 'spell-word-row';
  const word = document.createElement('span');
  word.className = 'spell-word';
  word.textContent = entry.word;
  head.append(word);

  if (entry.count > 1) {
    const count = document.createElement('span');
    count.className = 'spell-count';
    count.textContent = `${entry.count}×`;
    head.append(count);
  }

  const ignore = document.createElement('button');
  ignore.type = 'button';
  ignore.className = 'spell-ignore';
  ignore.textContent = 'Ignorar';
  ignore.title = 'Adicionar ao dicionário pessoal';
  ignore.addEventListener('click', async () => {
    ignore.disabled = true;
    await window.vidro.spell.addWord(entry.word);
    row.remove();
    checkSpellEmpty();
  });
  head.append(ignore);
  row.append(head);

  if (entry.suggestions.length) {
    const list = document.createElement('div');
    list.className = 'spell-suggestions';
    for (const suggestion of entry.suggestions) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'spell-chip';
      chip.textContent = suggestion;
      chip.addEventListener('click', () => applySpellSuggestion(entry.word, suggestion, row));
      list.append(chip);
    }
    row.append(list);
  } else {
    const none = document.createElement('span');
    none.className = 'spell-none';
    none.textContent = 'Sem sugestões';
    row.append(none);
  }

  return row;
}

function applySpellSuggestion(word, suggestion, row) {
  const before = els.noteBody.value;
  const after = replaceWord(before, word, suggestion);
  if (after === before) return;

  els.noteBody.value = after;
  const note = currentNote();
  if (note) {
    note.body = after;
    note.updatedAt = Date.now();
    updateNoteItem(note);
  }
  updateCounts();
  scheduleSave();
  row.remove();
  checkSpellEmpty();
}

function checkSpellEmpty() {
  if (!els.spellBody.querySelector('.spell-entry')) {
    spellMessage('clean', 'Tudo revisado. Nenhum erro restante.');
  }
}

function closeSpellModal() {
  els.spellModal.hidden = true;
}

/* ------------------------------------------------------------------ */
/* AI assistant                                                        */
/* ------------------------------------------------------------------ */

const AI_ACTION_LABELS = {
  summarize: 'Resumir a nota',
  improve: 'Corrigir e melhorar o texto',
  continue: 'Continuar escrevendo',
  translate: 'Traduzir o texto',
  title: 'Gerar um título',
};

function aiProviderLabel() {
  const provider = state.settings.aiProvider || 'local';
  if (provider === 'embedded') return 'Embutida · Qwen 0.5B';
  const local = provider !== 'online';
  const model = local ? state.settings.aiLocalModel : state.settings.aiApiModel;
  const short = model ? String(model).split('/').pop() : '';
  return `${local ? 'Local' : 'Online'}${short ? ` · ${short}` : ''}`;
}

function aiPlaceholder(text) {
  const p = document.createElement('p');
  p.className = 'ai-placeholder';
  p.textContent = text;
  return p;
}

function openAiModal() {
  if (!currentNote()) return;
  ai.busy = false;
  ai.lastAnswer = '';
  ai.anchorStart = els.noteBody.selectionStart ?? els.noteBody.value.length;
  ai.anchorEnd = els.noteBody.selectionEnd ?? ai.anchorStart;
  els.aiProviderChip.textContent = aiProviderLabel();
  els.aiTranslateRow.hidden = true;
  els.aiOutput.replaceChildren(aiPlaceholder('Escolha uma ação ou pergunte algo sobre esta nota.'));
  setAiStatus('');
  updateAiControls();
  els.aiModal.hidden = false;
}

function closeAiModal() {
  els.aiModal.hidden = true;
}

function setAiStatus(text, kind = '') {
  els.aiStatus.textContent = text || 'Suas notas ficam neste computador.';
  els.aiStatus.classList.toggle('is-busy', kind === 'busy');
  els.aiStatus.classList.toggle('is-error', kind === 'error');
}

function updateAiControls() {
  for (const button of els.aiActions.querySelectorAll('button')) button.disabled = ai.busy;
  els.aiAskInput.disabled = ai.busy;
  els.aiSend.disabled = ai.busy;
  els.aiTranslateGo.disabled = ai.busy;
  const hasAnswer = Boolean(ai.lastAnswer);
  els.aiCopy.disabled = ai.busy || !hasAnswer;
  els.aiInsert.disabled = ai.busy || !hasAnswer;
  els.aiReplace.disabled = ai.busy || !hasAnswer;
}

function appendAiMessage(role, text) {
  const block = document.createElement('div');
  block.className = `ai-message${role === 'assistant' ? ' is-answer' : ''}`;
  const label = document.createElement('span');
  label.className = 'ai-message-role';
  label.textContent = role === 'assistant' ? 'IA' : 'Você';
  const content = document.createElement('p');
  content.textContent = text;
  block.append(label, content);
  els.aiOutput.append(block);
  els.aiOutput.scrollTop = els.aiOutput.scrollHeight;
  return block;
}

function cleanAiError(error) {
  const message = String(error?.message || error || '');
  return message.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '') || 'Algo deu errado.';
}

async function runAiAction(action, options = {}) {
  if (ai.busy) return;
  if (!currentNote()) return;
  const noteText = els.noteBody.value;
  if (action !== 'ask' && !noteText.trim()) {
    toast('Escreva algo na nota primeiro.', 'error');
    return;
  }
  if (action === 'ask' && !String(options.question || '').trim()) return;

  ai.busy = true;
  updateAiControls();
  setAiStatus('Gerando resposta…', 'busy');
  appendAiMessage('user', action === 'ask' ? options.question : (AI_ACTION_LABELS[action] || action));
  const pending = appendAiMessage('assistant', 'Pensando…');
  pending.classList.add('is-loading');

  try {
    const answer = await window.vidro.ai.complete({
      messages: buildMessages({
        action,
        note: noteText,
        question: options.question,
        language: options.language,
      }),
    });
    pending.classList.remove('is-loading');
    pending.querySelector('p').textContent = answer;
    ai.lastAnswer = answer;
    setAiStatus('Resposta gerada. Você decide o que fazer com ela.');
  } catch (error) {
    pending.classList.remove('is-loading');
    pending.classList.add('is-error');
    pending.querySelector('p').textContent = cleanAiError(error);
    setAiStatus('Não foi possível gerar a resposta.', 'error');
  } finally {
    ai.busy = false;
    updateAiControls();
  }
}

function applyAiResult(mode) {
  if (!ai.lastAnswer) return;
  const ta = els.noteBody;
  if (mode === 'replace') {
    // setRangeText keeps the textarea undo history (Ctrl+Z) intact.
    ta.setRangeText(ai.lastAnswer, 0, ta.value.length, 'end');
  } else {
    const start = Math.min(ai.anchorStart, ta.value.length);
    const end = Math.min(ai.anchorEnd, ta.value.length);
    ta.setRangeText(ai.lastAnswer, start, end, 'end');
  }

  const note = currentNote();
  if (note) {
    note.body = ta.value;
    note.updatedAt = Date.now();
    updateNoteItem(note);
  }
  updateCounts();
  scheduleSave();
  closeAiModal();
  toast(mode === 'replace' ? 'Nota substituída pela IA.' : 'Texto da IA inserido.');
}

async function copyAiAnswer() {
  if (!ai.lastAnswer) return;
  try {
    await navigator.clipboard.writeText(ai.lastAnswer);
    toast('Resposta copiada.');
  } catch {
    toast('Não foi possível copiar.', 'error');
  }
}

async function refreshEmbeddedAiStatus() {
  try {
    const status = await window.vidro.ai.modelStatus();
    const size = status.bytes ? ` (${(status.bytes / (1024 * 1024)).toFixed(0)} MB)` : '';
    els.aiEmbeddedStatus.textContent = status.downloaded
      ? `Modelo pronto${size}. Roda no seu computador.`
      : 'Modelo leve (~400 MB), baixado só quando você pedir.';
    els.aiEmbeddedDownload.textContent = status.downloaded ? 'Modelo baixado' : 'Baixar modelo';
    els.aiEmbeddedDownload.disabled = Boolean(status.downloaded);
    return status;
  } catch {
    els.aiEmbeddedStatus.textContent = 'Não foi possível verificar o modelo embutido.';
    return null;
  }
}

function syncVoiceSettings() {
  const mode = state.settings.voiceMode === 'online' ? 'online' : 'local';
  for (const button of els.voiceModeSegmented.querySelectorAll('button')) {
    button.classList.toggle('is-active', button.dataset.voiceMode === mode);
  }
  els.voiceModeChip.textContent = mode === 'online' ? 'Online' : 'Local';
  els.voiceModeSub.textContent = mode === 'online'
    ? 'Reconhecimento na nuvem em português (Brasil): exige internet, costuma ser mais preciso e já pontua o texto. O áudio vai para o serviço de voz do sistema.'
    : 'Reconhecimento local com o modelo em português (Brasil). Seu áudio não sai deste computador.';
}

function syncAiSettings() {
  const provider = state.settings.aiProvider || 'local';
  for (const button of els.aiProviderSegmented.querySelectorAll('button')) {
    button.classList.toggle('is-active', button.dataset.aiProvider === provider);
  }
  els.aiEmbeddedGroup.hidden = provider !== 'embedded';
  els.aiLocalGroup.hidden = provider !== 'local';
  els.aiOnlineGroup.hidden = provider !== 'online';
  els.aiLocalBase.value = state.settings.aiLocalBase || '';
  els.aiLocalModel.value = state.settings.aiLocalModel || '';
  els.aiApiBase.value = state.settings.aiApiBase || '';
  els.aiApiKey.value = state.settings.aiApiKey || '';
  els.aiApiModel.value = state.settings.aiApiModel || '';
  if (provider === 'embedded') refreshEmbeddedAiStatus();
}

/* ------------------------------------------------------------------ */
/* Updates                                                             */
/* ------------------------------------------------------------------ */

async function initUpdater() {
  try {
    updater.support = await window.vidro.update.support();
    updater.state = await window.vidro.update.state();
  } catch {
    /* updater API unavailable */
  }
  window.vidro.update.onState((payload) => {
    updater.state = payload || { status: 'idle' };
    renderUpdateUi();
  });
  renderUpdateUi();

  if (updater.support.supported) {
    updater.autoTimer = setTimeout(() => {
      if (updater.state.status === 'idle') checkForUpdates(true);
    }, 6000);
  }
}

function openUpdateModal() {
  clearTimeout(updater.autoTimer);
  els.updateModal.hidden = false;
  renderUpdateUi();
}

function closeUpdateModal() {
  els.updateModal.hidden = true;
}

async function checkForUpdates(silent = false) {
  const result = await window.vidro.update.check();
  if (result.ok || silent) return;
  toast(
    result.reason === 'package'
      ? 'Atualize pelo gerenciador de pacotes ou baixe no GitHub.'
      : 'Não consegui verificar atualizações agora.',
    'error',
  );
}

function renderUpdateUi() {
  const status = updater.state.status || 'idle';
  els.updateBtn.classList.toggle('has-update', status === 'available' || status === 'downloaded');
  if (els.updateModal.hidden) return;

  const version = updater.support.version || '';
  let title = version ? `Vidro Notes v${version}` : 'Vidro Notes';
  let sub = 'Verifique se há uma versão nova.';
  let action = 'Verificar atualizações';
  let disabled = false;
  let progress = null;
  let note = '';

  switch (status) {
    case 'checking':
      title = 'Procurando atualizações…';
      sub = 'Isso leva só um instante.';
      action = 'Verificando…';
      disabled = true;
      break;
    case 'available':
      title = `Versão ${updater.state.version || 'nova'} disponível`;
      sub = 'Baixe quando quiser — nada muda até você instalar.';
      action = 'Baixar atualização';
      break;
    case 'downloading':
      title = 'Baixando atualização…';
      sub = `${Math.round(updater.state.percent || 0)}% concluído`;
      action = 'Baixando…';
      disabled = true;
      progress = updater.state.percent || 0;
      break;
    case 'downloaded':
      title = 'Atualização pronta';
      sub = `Reinicie para instalar a versão ${updater.state.version || 'nova'}.`;
      action = 'Instalar e reiniciar';
      progress = 100;
      break;
    case 'latest':
      title = 'Você está atualizado';
      sub = 'Esta é a versão mais recente disponível.';
      action = 'Verificar novamente';
      break;
    case 'error':
      title = 'Não consegui verificar';
      sub = 'Confira sua conexão e tente de novo.';
      note = updater.state.message || '';
      action = 'Tentar novamente';
      break;
    default:
      break;
  }

  if (!updater.support.supported) {
    sub = updater.support.reason === 'package'
      ? 'Nesta instalação, atualize pelo gerenciador de pacotes ou baixe a versão mais recente no GitHub.'
      : 'A atualização automática não está disponível nesta versão.';
    action = 'Abrir página de download';
    disabled = false;
    progress = null;
  }

  els.updateTitle.textContent = title;
  els.updateSub.textContent = sub;
  els.updateAction.textContent = action;
  els.updateAction.disabled = disabled;
  els.updateProgress.hidden = progress === null;
  if (progress !== null) {
    els.updateProgressBar.style.width = `${Math.max(0, Math.min(100, progress))}%`;
  }
  els.updateNote.hidden = !note;
  els.updateNote.textContent = note;
}

function bindUpdates() {
  els.updateBtn.addEventListener('click', openUpdateModal);
  els.updateClose.addEventListener('click', closeUpdateModal);
  els.updateBackdrop.addEventListener('click', closeUpdateModal);
  els.updateReleases.addEventListener('click', () => window.vidro.update.openReleases());
  els.updateAction.addEventListener('click', async () => {
    if (!updater.support.supported) {
      window.vidro.update.openReleases();
      return;
    }
    const status = updater.state.status;
    if (status === 'available') await window.vidro.update.download();
    else if (status === 'downloaded') await window.vidro.update.install();
    else if (status !== 'checking' && status !== 'downloading') await checkForUpdates();
  });
}

/* ------------------------------------------------------------------ */
/* Bindings                                                            */
/* ------------------------------------------------------------------ */

function bindWindowControls() {
  document.querySelector('.titlebar').addEventListener('dblclick', (event) => {
    if (event.target.closest('button')) return;
    window.vidro.window.toggleMaximize();
  });
  els.winMin.addEventListener('click', () => window.vidro.window.minimize());
  els.winMax.addEventListener('click', () => window.vidro.window.toggleMaximize());
  els.winClose.addEventListener('click', () => window.vidro.window.close());
  window.vidro.window.onState(({ maximized }) => {
    els.winMaxIcon.querySelector('use').setAttribute('href', maximized ? '#i-restore' : '#i-maximize');
    els.winMax.setAttribute('aria-label', maximized ? 'Restaurar' : 'Maximizar');
  });
}

function bindGlassPointer() {
  for (const panel of document.querySelectorAll('.glass')) {
    let frame = 0;
    let point = null;
    panel.addEventListener('pointermove', (event) => {
      point = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!point) return;
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', `${point.x - rect.left}px`);
        panel.style.setProperty('--my', `${point.y - rect.top}px`);
      });
    });
  }
}

function bindEditor() {
  els.noteTitle.addEventListener('input', () => {
    const note = currentNote();
    if (!note) return;
    note.title = els.noteTitle.value;
    note.updatedAt = Date.now();
    updateNoteItem(note);
    scheduleSave();
  });

  els.noteTitle.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      els.noteBody.focus();
    }
  });

  els.noteBody.addEventListener('input', () => {
    const note = currentNote();
    if (!note) return;
    if (state.voice.active) reanchorVoice();
    note.body = els.noteBody.value;
    note.updatedAt = Date.now();
    scheduleMetrics(note);
    scheduleSave();
  });

  els.noteBody.addEventListener('blur', () => {
    if (state.saveTimer) flushSave();
  });

  els.voiceBtn.addEventListener('click', toggleVoice);
  els.voiceStop.addEventListener('click', stopVoice);
  els.deleteBtn.addEventListener('click', requestDelete);
  els.fontDown.addEventListener('click', () => setFontSize(state.settings.fontSize - 1));
  els.fontUp.addEventListener('click', () => setFontSize(state.settings.fontSize + 1));
  els.pinBtn.addEventListener('click', togglePin);
  els.ttsBtn.addEventListener('click', toggleSpeech);

  els.tagInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTagFromInput();
    } else if (event.key === 'Backspace' && !els.tagInput.value) {
      const tags = currentNote()?.tags || [];
      if (tags.length) updateTags(tags.slice(0, -1));
    }
  });
  els.tagInput.addEventListener('blur', () => {
    if (els.tagInput.value.trim()) addTagFromInput();
  });

  els.exportBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleExportMenu();
  });
  els.exportText.addEventListener('click', () => {
    toggleExportMenu(false);
    exportCurrent();
  });
  els.exportPdf.addEventListener('click', () => {
    toggleExportMenu(false);
    exportPdf();
  });
  document.addEventListener('click', (event) => {
    if (els.exportMenu.hidden) return;
    if (event.target.closest('#exportMenu') || event.target.closest('#exportBtn')) return;
    toggleExportMenu(false);
  });
}

function bindSidebar() {
  els.newNoteBtn.addEventListener('click', createNote);
  els.emptyNewNote.addEventListener('click', createNote);
  els.importBtn.addEventListener('click', importNotes);
  els.settingsBtn.addEventListener('click', openSettings);

  let searchTimer = null;
  els.searchInput.addEventListener('input', () => {
    state.search = els.searchInput.value;
    els.searchClear.hidden = !state.search;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderNotes, 120);
  });
  els.searchClear.addEventListener('click', () => {
    clearTimeout(searchTimer);
    els.searchInput.value = '';
    state.search = '';
    els.searchClear.hidden = true;
    renderNotes();
    els.searchInput.focus();
  });

  els.sortBtn.addEventListener('click', () => {
    const index = SORT_MODES.findIndex((item) => item.value === (state.settings.sortMode || 'recent'));
    const next = SORT_MODES[(index + 1) % SORT_MODES.length];
    persistSettings({ sortMode: next.value });
    applySortMode();
    renderNotes();
  });

  els.quickBackdrop.addEventListener('click', closeQuickSwitcher);
  els.quickInput.addEventListener('input', filterQuick);
  els.quickInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      quick.index = Math.min(quick.items.length - 1, quick.index + 1);
      renderQuickList();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      quick.index = Math.max(0, quick.index - 1);
      renderQuickList();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const note = quick.items[quick.index];
      if (note) {
        closeQuickSwitcher();
        openNote(note.id);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeQuickSwitcher();
    }
  });
}

function bindSettings() {
  els.settingsClose.addEventListener('click', closeSettings);
  els.settingsDone.addEventListener('click', closeSettings);
  els.settingsBackdrop.addEventListener('click', closeSettings);

  els.themeSegmented.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-theme-value]');
    if (!button) return;
    state.settings.theme = button.dataset.themeValue;
    applyTheme();
    persistSettings({ theme: state.settings.theme });
  });

  els.fontRange.addEventListener('input', () => applyFontSize(Number(els.fontRange.value)));
  els.fontRange.addEventListener('change', () => persistSettings({ fontSize: state.settings.fontSize }));

  let correctionsTimer = null;
  els.correctionsInput.addEventListener('input', () => {
    clearTimeout(correctionsTimer);
    correctionsTimer = setTimeout(commitCorrections, 500);
  });
  els.correctionsInput.addEventListener('blur', () => {
    clearTimeout(correctionsTimer);
    commitCorrections();
  });

  els.saveAudioToggle.addEventListener('change', () => {
    persistSettings({ saveAudio: els.saveAudioToggle.checked });
  });

  els.voiceModeSegmented.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-voice-mode]');
    if (!button) return;
    state.settings.voiceMode = button.dataset.voiceMode;
    syncVoiceSettings();
    persistSettings({ voiceMode: state.settings.voiceMode });
  });

  els.aiProviderSegmented.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-ai-provider]');
    if (!button) return;
    persistSettings({ aiProvider: button.dataset.aiProvider });
    syncAiSettings();
  });

  els.aiEmbeddedDownload.addEventListener('click', async () => {
    els.aiEmbeddedDownload.disabled = true;
    els.aiEmbeddedProgress.hidden = false;
    els.aiEmbeddedProgressBar.style.width = '0%';
    els.aiEmbeddedProgressValue.textContent = '0%';
    els.aiEmbeddedStatus.textContent = 'Baixando modelo de IA…';
    try {
      const result = await window.vidro.ai.downloadModel();
      if (result?.ok) toast('Modelo de IA pronto.');
      else if (result?.canceled) toast('Download cancelado.');
      await refreshEmbeddedAiStatus();
    } catch (error) {
      els.aiEmbeddedStatus.textContent = `Erro ao baixar: ${error?.message || 'tente novamente.'}`;
      els.aiEmbeddedDownload.disabled = false;
    } finally {
      els.aiEmbeddedProgress.hidden = true;
    }
  });

  window.vidro.ai.onDownloadProgress((progress) => {
    if (!progress) return;
    els.aiEmbeddedProgress.hidden = false;
    const pct = progress.total ? Math.max(0, Math.min(100, progress.percent || 0)) : 0;
    els.aiEmbeddedProgressBar.style.width = `${pct}%`;
    els.aiEmbeddedProgressValue.textContent = progress.total
      ? `${pct.toFixed(0)}%`
      : `${(progress.received / (1024 * 1024)).toFixed(0)} MB`;
  });

  const commitAiInputs = () => persistSettings({
    aiLocalBase: els.aiLocalBase.value.trim(),
    aiLocalModel: els.aiLocalModel.value.trim(),
    aiApiBase: els.aiApiBase.value.trim(),
    aiApiKey: els.aiApiKey.value.trim(),
    aiApiModel: els.aiApiModel.value.trim(),
  });
  for (const input of [els.aiLocalBase, els.aiLocalModel, els.aiApiBase, els.aiApiKey, els.aiApiModel]) {
    input.addEventListener('change', commitAiInputs);
    input.addEventListener('blur', commitAiInputs);
  }

  els.openDataBtn.addEventListener('click', async () => {
    const result = await window.vidro.openDataFolder();
    if (!result.ok) toast('Não foi possível abrir a pasta.', 'error');
  });

  els.backupCreate.addEventListener('click', async () => {
    const result = await window.vidro.backups.create();
    if (result.ok) {
      toast('Backup criado.');
      loadBackups();
    } else {
      toast('Não foi possível criar o backup.', 'error');
    }
  });

  systemLight.addEventListener('change', () => {
    if (state.settings.theme === 'system') applyTheme();
  });
}

function bindSpell() {
  els.spellBtn.addEventListener('click', openSpellModal);
  els.spellClose.addEventListener('click', closeSpellModal);
  els.spellDone.addEventListener('click', closeSpellModal);
  els.spellBackdrop.addEventListener('click', closeSpellModal);
}

function bindAi() {
  els.aiBtn.addEventListener('click', openAiModal);
  els.aiClose.addEventListener('click', closeAiModal);
  els.aiBackdrop.addEventListener('click', closeAiModal);

  els.aiActions.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-ai-action]');
    if (!button || ai.busy) return;
    const action = button.dataset.aiAction;
    if (action === 'translate') {
      els.aiTranslateRow.hidden = !els.aiTranslateRow.hidden;
      if (!els.aiTranslateRow.hidden) els.aiLanguage.focus();
      return;
    }
    runAiAction(action);
  });

  els.aiTranslateGo.addEventListener('click', () => {
    runAiAction('translate', { language: els.aiLanguage.value });
  });

  els.aiAskForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = els.aiAskInput.value.trim();
    if (!question || ai.busy) return;
    els.aiAskInput.value = '';
    runAiAction('ask', { question });
  });

  els.aiCopy.addEventListener('click', copyAiAnswer);
  els.aiInsert.addEventListener('click', () => applyAiResult('insert'));
  els.aiReplace.addEventListener('click', () => applyAiResult('replace'));

  for (const language of TRANSLATE_LANGUAGES) {
    const option = document.createElement('option');
    option.value = language;
    option.textContent = language.charAt(0).toUpperCase() + language.slice(1);
    els.aiLanguage.append(option);
  }
}

function bindConfirm() {
  els.confirmCancel.addEventListener('click', closeConfirm);
  els.confirmBackdrop.addEventListener('click', closeConfirm);
  els.confirmOk.addEventListener('click', async () => {
    const action = state.confirmAction;
    closeConfirm();
    if (action) await action();
  });
}

function bindShortcuts() {
  document.addEventListener('keydown', (event) => {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const modalOpen = !els.settingsModal.hidden || !els.confirmModal.hidden
      || !els.spellModal.hidden || !els.updateModal.hidden || !els.aiModal.hidden
      || !els.quickModal.hidden;

    if (mod && !event.shiftKey && key === 'n') {
      event.preventDefault();
      if (!modalOpen) createNote();
    } else if (mod && event.shiftKey && key === 'v') {
      event.preventDefault();
      if (!modalOpen) toggleVoice();
    } else if (mod && !event.shiftKey && key === 'p') {
      event.preventDefault();
      if (!modalOpen) openQuickSwitcher();
    } else if (mod && event.shiftKey && key === 'f') {
      event.preventDefault();
      if (!modalOpen) toggleFocusMode();
    } else if (event.key === 'F11') {
      event.preventDefault();
      window.vidro.window.toggleFullscreen();
    } else if (mod && key === 'f') {
      event.preventDefault();
      if (!modalOpen) {
        els.searchInput.focus();
        els.searchInput.select();
      }
    } else if (mod && key === 's') {
      event.preventDefault();
      if (!modalOpen) {
        flushSave().then(() => toast('Nota salva.'));
      }
    } else if (event.key === 'Escape') {
      if (!els.confirmModal.hidden) closeConfirm();
      else if (!els.spellModal.hidden) closeSpellModal();
      else if (!els.aiModal.hidden) closeAiModal();
      else if (!els.quickModal.hidden) closeQuickSwitcher();
      else if (!els.updateModal.hidden) closeUpdateModal();
      else if (!els.settingsModal.hidden) closeSettings();
      else if (state.voice.active) stopVoice();
      else if (document.activeElement === els.searchInput) els.searchInput.blur();
    }
  });

  window.addEventListener('blur', () => {
    if (state.saveTimer) flushSave();
  });

  window.addEventListener('beforeunload', () => {
    if (state.saveTimer) {
      clearTimeout(state.saveTimer);
      state.saveTimer = null;
      saveCurrent();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function platformLabel(info) {
  if (!info) return 'Desktop';
  if (info.platform === 'win32') return `Windows · ${info.arch}`;
  if (info.platform === 'darwin') return `macOS · ${info.arch}`;
  return `Linux · ${info.arch}`;
}

async function loadData() {
  const [info, data] = await Promise.all([window.vidro.info(), window.vidro.notes.list()]);
  state.notes = data.notes || [];
  state.settings = { ...state.settings, ...(data.settings || {}) };

  els.versionChip.textContent = `v${info.version}`;
  els.aboutVersion.textContent = info.version;
  els.aboutPlatform.textContent = platformLabel(info);
  els.aboutElectron.textContent = info.electron;

  applyTheme();
  applyFontSize(state.settings.fontSize);
  applySortMode();
  renderNotes();

  const last = state.notes.find((note) => note.id === state.settings.lastNoteId);
  if (last) await openNote(last.id);
  else if (state.notes.length) await openNote(state.notes[0].id);
  else showEmptyState();
}

// Test hooks: only present when the window is opened with ?smoke=1.
if (new URLSearchParams(window.location.search).has('smoke')) {
  window.__vidroVoiceModelTest = async () => {
    const engine = await ensureVoice('local');
    await engine.loadModel();
    return { ok: true };
  };

  window.__vidroInsertTest = async () => {
    const note = await window.vidro.notes.create({ title: 'Teste de inserção', body: 'início fim' });
    state.notes.unshift(note);
    await openNote(note.id);

    const ta = els.noteBody;
    ta.focus();
    // Select "fim" (7..10) and dictate over the selection.
    ta.setSelectionRange(7, 10);
    state.voice.active = true;
    state.voice.session = {
      noteId: note.id,
      before: ta.value.slice(0, 7),
      insertStart: 7,
      insertLength: 3,
      committed: '',
      partial: '',
    };
    appendFinal('meio');
    state.voice.session.partial = 'parcial';
    renderVoiceText(true);
    const afterReplace = ta.value;

    // Manual edit while dictating: the session must re-anchor at the caret.
    ta.setSelectionRange(ta.value.length, ta.value.length);
    ta.setRangeText('!', ta.value.length, ta.value.length, 'end');
    reanchorVoice();
    appendFinal('nova linha depois');
    const afterReanchor = ta.value;

    state.voice.active = false;
    state.voice.session = null;
    await window.vidro.notes.remove(note.id);
    state.notes = state.notes.filter((item) => item.id !== note.id);
    await openNote(state.notes[0]?.id);
    renderNotes();
    return { afterReplace, afterReanchor };
  };

  window.__vidroVoiceWavTest = async (wavBase64) => {
    const engine = await ensureVoice('local');
    const model = await engine.loadModel();
    const binary = atob(wavBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes.buffer);
    const channel = audio.getChannelData(0);

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const runOnce = async (grammar) => {
      const started = Date.now();
      let recognizer;
      try {
        recognizer = grammar
          ? new model.KaldiRecognizer(16000, grammar)
          : new model.KaldiRecognizer(16000);
      } catch (error) {
        return { error: String(error?.message || error) };
      }
      const finals = [];
      let partial = '';
      recognizer.on('result', (message) => {
        const text = message?.result?.text;
        if (text) finals.push(text);
      });
      recognizer.on('partialresult', (message) => {
        partial = message?.result?.partial || '';
      });
      // Pace audio at the real 16 kHz rate so worker decoding never lags behind.
      const chunkSize = 1024;
      for (let offset = 0; offset < channel.length; offset += chunkSize) {
        const length = Math.min(chunkSize, channel.length - offset);
        const buffer = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: 16000 });
        buffer.copyToChannel(channel.subarray(offset, offset + length), 0);
        recognizer.acceptWaveform(buffer);
        await wait(64);
      }
      const silence = new AudioBuffer({ length: 16000, numberOfChannels: 1, sampleRate: 16000 });
      for (let i = 0; i < 6; i += 1) {
        recognizer.acceptWaveform(silence);
        await wait(180);
      }
      await wait(1200);
      recognizer.remove();
      await wait(800);
      return { text: finals.join(' ').trim(), partial, finals: finals.length, ms: Date.now() - started };
    };
    const { buildDictationGrammar } = await import('./vocabulary.mjs');
    const grammar = await buildDictationGrammar({
      notes: [{ title: 'Compras', body: 'reunião com a equipe para revisar o orçamento do projeto e agendar a entrega' }],
      personalWords: ['Orçamento'],
      corrections: [{ from: 'norte', to: 'Notes' }],
    });
    const baseline = await runOnce(null);
    const personalized = await runOnce(grammar);
    const text = baseline.text || '';
    // Demonstrate the correction layer on the exact mistakes of this sample.
    const corrected = applyCorrections(text, [{ from: 'norte', to: 'Notes' }, { from: 'vós', to: 'voz' }]);
    return { text, corrected, baseline, personalized, grammarLength: grammar.length, duration: audio.duration };
  };
}

async function init() {
  bindWindowControls();
  bindGlassPointer();
  bindEditor();
  bindSidebar();
  bindSettings();
  bindSpell();
  bindAi();
  bindConfirm();
  bindUpdates();
  bindShortcuts();

  try {
    await loadData();
  } catch (error) {
    console.error('[vidro] failed to load', error);
    showEmptyState();
    toast('Não consegui carregar suas notas.', 'error');
  }

  // Parse the local voice bundle while idle: startup stays light and the
  // first dictation does not pay for it. The 32 MB model still loads on
  // demand, and the online engine needs no warm-up at all.
  const warmVoice = () => {
    if (state.settings.voiceMode !== 'online') ensureVoice('local').catch(() => {});
  };
  if (window.requestIdleCallback) window.requestIdleCallback(warmVoice);
  else setTimeout(warmVoice, 2000);

  initUpdater().catch(() => {});
}

init();
