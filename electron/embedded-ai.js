'use strict';

/**
 * Embedded AI: llama.cpp (node-llama-cpp) running in the main process.
 * The GGUF model is downloaded on demand into userData/models.
 */

const { app } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const MODEL = {
  file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
  url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf',
  label: 'Qwen2.5 0.5B (embutida)',
};

const MIN_MODEL_BYTES = 50 * 1024 * 1024;
const IDLE_RELEASE_MS = 10 * 60 * 1000;

let llama = null;
let llamaPromise = null;
let model = null;
let context = null;
let idleTimer = null;

function modelPath() {
  return path.join(app.getPath('userData'), 'models', MODEL.file);
}

async function status() {
  const stat = await fsp.stat(modelPath()).catch(() => null);
  return {
    downloaded: Boolean(stat && stat.size > MIN_MODEL_BYTES),
    bytes: stat?.size || 0,
    path: modelPath(),
    label: MODEL.label,
  };
}

async function download(onProgress, signal) {
  const target = modelPath();
  const existing = await status();
  if (existing.downloaded) return { ok: true, already: true };

  const response = await fetch(MODEL.url, { signal, redirect: 'follow' });
  if (!response.ok || !response.body) {
    throw new Error(`Falha ao baixar o modelo (${response.status}).`);
  }

  const total = Number(response.headers.get('content-length')) || 0;
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.part`;
  let received = 0;
  const progress = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      onProgress?.({
        received,
        total,
        percent: total ? Math.min(100, (received / total) * 100) : 0,
      });
      callback(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(response.body), progress, fs.createWriteStream(tmp));
    await fsp.rename(tmp, target);
    onProgress?.({ received, total, percent: 100, done: true });
    return { ok: true };
  } catch (error) {
    await fsp.rm(tmp, { force: true }).catch(() => {});
    if (error?.name === 'AbortError') return { ok: false, canceled: true };
    throw error;
  }
}

async function getLlama() {
  if (llama) return llama;
  if (!llamaPromise) {
    llamaPromise = import('node-llama-cpp')
      .then(async ({ getLlama }) => {
        llama = await getLlama();
        return llama;
      })
      .catch((error) => {
        llamaPromise = null;
        throw error;
      });
  }
  return llamaPromise;
}

async function getContext() {
  if (context) return context;
  const engine = await getLlama();
  if (!model) model = await engine.loadModel({ modelPath: modelPath() });
  if (!context) context = await model.createContext({ contextSize: 4096 });
  return context;
}

async function generate({ system, user }) {
  clearTimeout(idleTimer);
  idleTimer = null;
  const info = await status();
  if (!info.downloaded) {
    throw new Error('Baixe o modelo de IA em Ajustes → Inteligência artificial.');
  }

  const ctx = await getContext();
  const { LlamaChatSession } = await import('node-llama-cpp');
  const session = new LlamaChatSession({
    contextSequence: ctx.getSequence(),
    systemPrompt: system || undefined,
  });

  try {
    const answer = await session.prompt(String(user || ''), {
      maxTokens: 512,
      temperature: 0.3,
    });
    return String(answer || '').trim();
  } finally {
    try {
      session.dispose({ disposeSequence: true });
    } catch {
      /* already disposed */
    }
    scheduleRelease();
  }
}

function scheduleRelease() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(async () => {
    idleTimer = null;
    try {
      await context?.dispose();
    } catch {
      /* already disposed */
    }
    try {
      await model?.dispose();
    } catch {
      /* already disposed */
    }
    context = null;
    model = null;
  }, IDLE_RELEASE_MS);
}

module.exports = {
  MODEL,
  modelPath,
  status,
  download,
  generate,
};
