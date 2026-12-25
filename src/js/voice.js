// Voice dictation powered by vosk-browser (WASM, fully offline).
// The Portuguese model ships with the app and is loaded from the main process.

import * as VoskModule from 'vosk-browser';

const MODEL_SAMPLE_RATE = 16000;
// 1024 frames at 16 kHz = 64 ms per chunk (half the delay of 2048).
const AUDIO_CHUNK_FRAMES = 1024;
// Vosk only emits a final result after a silence endpoint. During continuous
// speech the partial hypothesis grows forever, so decoding and UI updates get
// progressively slower. Finalizing stable long partials keeps both bounded.
const MAX_PARTIAL_WORDS = 10;
const HARD_PARTIAL_WORDS = 16;
const MIN_FINALIZE_INTERVAL_MS = 700;
const createModel = VoskModule.createModel || VoskModule.default?.createModel;

function friendlyError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Permissão do microfone negada. Libere o microfone nas configurações do sistema.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Nenhum microfone foi encontrado. Conecte um e tente novamente.';
  }
  if (name === 'NotReadableError') {
    return 'O microfone está em uso por outro aplicativo.';
  }
  return error?.message || 'Não foi possível iniciar o ditado.';
}

// Fallback for systems where the AudioContext refuses 16 kHz.
function resampleTo16k(buffer) {
  if (buffer.sampleRate === MODEL_SAMPLE_RATE) return buffer;
  const ratio = buffer.sampleRate / MODEL_SAMPLE_RATE;
  const length = Math.max(1, Math.round(buffer.length / ratio));
  const out = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: MODEL_SAMPLE_RATE });
  const source = buffer.getChannelData(0);
  const target = out.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const position = i * ratio;
    const index = Math.floor(position);
    const fraction = position - index;
    const a = source[index] ?? 0;
    const b = source[index + 1] ?? a;
    target[i] = a + (b - a) * fraction;
  }
  return out;
}

export class VoiceDictation {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.model = null;
    this.modelPromise = null;
    this.idleTimer = null;
    this.recognizer = null;
    this.stream = null;
    this.context = null;
    this.source = null;
    this.processor = null;
    this.analyser = null;
    this.recorder = null;
    this.recordingChunks = null;
    this.recordStartedAt = 0;
    this.shouldRecord = true;
    this.raf = null;
    this.running = false;
    this.generation = 0;
    this.partialText = '';
    this.partialStable = 0;
    this.lastFinalizeAt = 0;
    this.autoFinalize = true;
  }

  get active() {
    return this.running;
  }

  emit(name, payload) {
    try {
      this.callbacks[name]?.(payload);
    } catch (error) {
      console.error('[voice] callback failed', error);
    }
  }

  async loadModel() {
    if (!createModel) throw new Error('Biblioteca de voz indisponível.');
    if (this.model) return this.model;
    // Share one in-flight load so a preload and a click cannot initialize twice.
    if (!this.modelPromise) {
      this.modelPromise = this.loadModelOnce().catch((error) => {
        this.modelPromise = null;
        throw error;
      });
    }
    return this.modelPromise;
  }

  async loadModelOnce() {
    const bytes = await window.vidro.voice.getModel();
    if (!bytes || !bytes.byteLength) throw new Error('Modelo de voz não encontrado na instalação.');

    const blob = new Blob([bytes], { type: 'application/gzip' });
    const url = URL.createObjectURL(blob);
    try {
      const model = await createModel(url, -1);
      model.on?.('error', (message) => {
        console.error('[voice] model error', message);
        if (this.running) this.emit('error', 'O modelo de voz encontrou um problema.');
      });
      this.model = model;
      return model;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async start(options = {}) {
    if (this.running) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.shouldRecord = options.record !== false;
    this.grammar = typeof options.grammar === 'string' && options.grammar.length > 2
      ? options.grammar
      : null;
    this.autoFinalize = options.autoFinalize !== false;
    this.partialText = '';
    this.partialStable = 0;
    this.lastFinalizeAt = 0;
    this.running = true;
    const generation = (this.generation += 1);

    try {
      this.emit('state', { state: 'loading-model' });
      await this.loadModel();
      if (!this.running || generation !== this.generation) return;

      this.emit('state', { state: 'loading-mic' });
      // Echo cancellation and noise suppression add latency and can smear
      // speech for the recognizer; AGC alone keeps the level usable.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      if (!this.running || generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      if (this.shouldRecord) this.startRecording(stream);

      // Some Linux audio stacks refuse a 16 kHz context; the chunks are
      // resampled in resampleTo16k() when the context runs at another rate.
      let context;
      try {
        context = new AudioContext({ sampleRate: MODEL_SAMPLE_RATE, latencyHint: 'interactive' });
      } catch {
        context = new AudioContext({ latencyHint: 'interactive' });
      }
      this.context = context;
      await context.resume();
      if (!this.running || generation !== this.generation) return;

      // Audio is resampled to 16 kHz above, so the recognizer always runs at
      // the model rate even when the context had to use another rate.
      // The optional grammar biases decoding toward the user's vocabulary.
      this.recognizer = this.grammar
        ? new this.model.KaldiRecognizer(MODEL_SAMPLE_RATE, this.grammar)
        : new this.model.KaldiRecognizer(MODEL_SAMPLE_RATE);
      this.recognizer.on('result', (message) => {
        if (!this.running) return;
        this.partialText = '';
        this.partialStable = 0;
        this.lastFinalizeAt = Date.now();
        const text = message?.result?.text;
        if (text) this.emit('final', text);
      });
      this.recognizer.on('partialresult', (message) => {
        if (!this.running) return;
        const text = message?.result?.partial || '';
        if (!text) {
          this.partialText = '';
          this.partialStable = 0;
          this.emit('partial', '');
          return;
        }
        this.partialStable = text === this.partialText ? this.partialStable + 1 : 0;
        this.partialText = text;
        const words = text.trim().split(/\s+/).filter(Boolean);
        const now = Date.now();
        const shouldFinalize = this.autoFinalize
          && (words.length >= HARD_PARTIAL_WORDS
            || (words.length >= MAX_PARTIAL_WORDS && this.partialStable >= 2))
          && now - this.lastFinalizeAt >= MIN_FINALIZE_INTERVAL_MS;
        if (shouldFinalize) {
          // FinalResult closes the current utterance and resets the decoder,
          // keeping both recognition cost and editor updates flat while speaking.
          this.lastFinalizeAt = now;
          try {
            this.recognizer.retrieveFinalResult();
          } catch (error) {
            console.warn('[voice] early finalize failed', error);
            this.emit('partial', text);
          }
          return;
        }
        this.emit('partial', text);
      });

      const source = context.createMediaStreamSource(stream);
      this.source = source;

      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.75;
      this.analyser = analyser;
      source.connect(analyser);

      const processor = context.createScriptProcessor(AUDIO_CHUNK_FRAMES, 1, 1);
      this.processor = processor;
      processor.onaudioprocess = (event) => {
        if (!this.running || !this.recognizer) return;
        try {
          const buffer = resampleTo16k(event.inputBuffer);
          this.recognizer.acceptWaveform(buffer);
        } catch (error) {
          console.error('[voice] acceptWaveform failed', error);
        }
      };

      // ScriptProcessor only runs when connected, so route it through a silent gain.
      const mute = context.createGain();
      mute.gain.value = 0;
      source.connect(processor);
      processor.connect(mute);
      mute.connect(context.destination);

      this.emit('state', { state: 'listening' });
      this.startMeter();
    } catch (error) {
      console.error('[voice] start failed', error);
      await this.stop();
      this.emit('error', friendlyError(error));
    }
  }

  startRecording(stream) {
    if (typeof MediaRecorder === 'undefined') return;
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    const mimeType = candidates.find((type) => (
      typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(type)
    ));
    try {
      const chunks = [];
      this.recordingChunks = chunks;
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.start(1000);
      this.recorder = recorder;
      this.recordStartedAt = Date.now();
    } catch (error) {
      console.warn('[voice] recording unavailable', error);
      this.recorder = null;
      this.recordingChunks = null;
    }
  }

  async finishRecording() {
    const recorder = this.recorder;
    const chunks = this.recordingChunks || [];
    this.recorder = null;
    this.recordingChunks = null;
    if (!recorder) return null;

    if (recorder.state !== 'inactive') {
      await new Promise((resolve) => {
        recorder.addEventListener('stop', () => resolve(), { once: true });
        try {
          recorder.stop();
        } catch {
          resolve();
        }
      });
    }

    if (!chunks.length) return null;
    const mime = recorder.mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: mime });
    if (!blob.size) return null;
    return {
      data: new Uint8Array(await blob.arrayBuffer()),
      mime,
      duration: Math.max(0, (Date.now() - (this.recordStartedAt || Date.now())) / 1000),
    };
  }

  startMeter() {
    const analyser = this.analyser;
    if (!analyser) return;
    const samples = new Uint8Array(analyser.fftSize);
    let last = 0;

    const tick = (time) => {
      if (!this.running) return;
      if (time - last >= 33) {
        last = time;
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i += 1) {
          const value = (samples[i] - 128) / 128;
          sum += value * value;
        }
        const level = Math.min(1, Math.sqrt(sum / samples.length) * 3.4);
        this.emit('level', { level, samples: new Uint8Array(samples) });
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  async stop() {
    this.running = false;
    this.generation += 1;
    this.partialText = '';
    this.partialStable = 0;

    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    try {
      this.processor?.disconnect();
      this.source?.disconnect();
      this.analyser?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.processor = null;
    this.source = null;
    this.analyser = null;

    // Finish the audio file while the microphone stream is still alive.
    const recording = await this.finishRecording();

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.context) {
      try {
        await this.context.close();
      } catch {
        /* already closed */
      }
      this.context = null;
    }
    if (this.recognizer) {
      try {
        this.recognizer.remove();
      } catch {
        /* already removed */
      }
      this.recognizer = null;
    }
    this.emit('state', { state: 'idle' });
    this.scheduleModelRelease();
    return recording;
  }

  // The WASM model can use hundreds of MB. After a while without dictation,
  // release it; the next start loads it again.
  scheduleModelRelease() {
    clearTimeout(this.idleTimer);
    if (!this.model) return;
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.running) return;
      try {
        this.model?.terminate();
      } catch {
        /* already terminated */
      }
      this.model = null;
      this.modelPromise = null;
    }, 5 * 60 * 1000);
  }

  dispose() {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.stop();
    try {
      this.model?.terminate();
    } catch {
      /* already terminated */
    }
    this.model = null;
    this.modelPromise = null;
  }
}
