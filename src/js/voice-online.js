// Online dictation via the Web Speech API (cloud recognition, pt-BR).
// Same callback surface as voice.js (state / partial / final / level / error)
// so the editor, corrections and recording handling stay shared. Audio for
// the waveform meter and the optional recording still comes from a local
// getUserMedia stream when the browser allows both captures at once.

const RESTART_DELAY_MS = 180;

function recognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function onlineVoiceSupported() {
  return Boolean(recognitionCtor());
}

function friendlyError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone negada para o reconhecimento online. Libere o microfone ou use o modo Local.';
    case 'network':
      return 'O modo Online precisa de internet para reconhecer a voz. Verifique a conexão ou use o modo Local.';
    case 'audio-capture':
      return 'Nenhum microfone foi encontrado para o reconhecimento online.';
    default:
      return 'O reconhecimento online falhou. Tente o modo Local.';
  }
}

export class OnlineDictation {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.recognition = null;
    this.stream = null;
    this.context = null;
    this.analyser = null;
    this.recorder = null;
    this.recordingChunks = null;
    this.recordStartedAt = 0;
    this.shouldRecord = true;
    this.raf = null;
    this.running = false;
    this.generation = 0;
    this.restartTimer = null;
    this.sawResult = false;
  }

  get active() {
    return this.running;
  }

  emit(name, payload) {
    try {
      this.callbacks[name]?.(payload);
    } catch (error) {
      console.error('[voice-online] callback failed', error);
    }
  }

  // Parity with the local engine so shared test hooks keep working.
  async loadModel() {
    return null;
  }

  async start(options = {}) {
    if (this.running) return;
    const Ctor = recognitionCtor();
    if (!Ctor) {
      this.emit('error', 'Reconhecimento online indisponível neste sistema. Use o modo Local (Vosk).');
      return;
    }
    this.shouldRecord = options.record !== false;
    this.sawResult = false;
    this.running = true;
    const generation = (this.generation += 1);

    this.emit('state', { state: 'loading-mic' });

    // Local mic capture feeds only the waveform meter and the optional
    // recording; recognition itself runs in the browser's speech service.
    // If it is refused we still try recognition, which asks on its own.
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
    } catch {
      this.stream = null;
    }
    if (!this.running || generation !== this.generation) {
      this.stopStream();
      return;
    }
    if (this.stream) {
      if (this.shouldRecord) this.startRecording(this.stream);
      this.startMeter(this.stream);
    }

    const recognition = new Ctor();
    this.recognition = recognition;
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      if (!this.running) return;
      this.sawResult = true;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result?.[0]?.transcript || '';
        if (!text.trim()) continue;
        if (result.isFinal) this.emit('final', text.trim());
        else interim += `${text} `;
      }
      if (interim.trim()) this.emit('partial', interim.trim());
      else if (this.running) this.emit('partial', '');
    };

    recognition.onerror = (event) => {
      if (!this.running) return;
      const code = event?.error || '';
      // "no-speech" / "aborted" are routine in continuous mode: onend restarts.
      if (code === 'no-speech' || code === 'aborted') return;
      console.error('[voice-online] recognition error', code);
      this.running = false;
      this.generation += 1;
      this.teardown();
      this.emit('error', friendlyError(code));
    };

    recognition.onend = () => {
      if (!this.running) return;
      // Continuous recognition stops on its own after silence or a long
      // utterance; restart it so dictation feels endless.
      clearTimeout(this.restartTimer);
      this.restartTimer = setTimeout(() => {
        if (!this.running) return;
        try {
          recognition.start();
        } catch {
          /* already running */
        }
      }, RESTART_DELAY_MS);
    };

    try {
      recognition.start();
    } catch (error) {
      console.error('[voice-online] start failed', error);
      this.running = false;
      this.teardown();
      this.emit('error', 'Não foi possível iniciar o reconhecimento online.');
      return;
    }
    this.emit('state', { state: 'listening' });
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
      console.warn('[voice-online] recording unavailable', error);
      this.recorder = null;
      this.recordingChunks = null;
    }
  }

  startMeter(stream) {
    try {
      this.context = new AudioContext({ latencyHint: 'interactive' });
      const source = this.context.createMediaStreamSource(stream);
      const analyser = this.context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      this.analyser = analyser;
      this.meterSource = source;
    } catch {
      this.analyser = null;
      return;
    }
    const samples = new Uint8Array(this.analyser.fftSize);
    let last = 0;
    const tick = (time) => {
      if (!this.running) return;
      if (time - last >= 33) {
        last = time;
        this.analyser.getByteTimeDomainData(samples);
        this.emit('level', { level: 0, samples: new Uint8Array(samples) });
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stopStream() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  teardown() {
    clearTimeout(this.restartTimer);
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    try {
      this.meterSource?.disconnect();
      this.analyser?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.analyser = null;
    this.meterSource = null;
    if (this.context) {
      this.context.close().catch(() => {});
      this.context = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.onresult = null;
        this.recognition.abort();
      } catch {
        /* already stopped */
      }
      this.recognition = null;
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

  async stop() {
    this.running = false;
    this.generation += 1;
    clearTimeout(this.restartTimer);
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    const recordingPromise = this.finishRecording();
    this.teardown();
    this.stopStream();
    this.emit('state', { state: 'idle' });
    return recordingPromise;
  }
}
