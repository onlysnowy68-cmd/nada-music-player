import { SynthConfig, Track } from '../types/music';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface AudioDeck {
  el: HTMLAudioElement;
  gain: GainNode;
  source?: MediaElementAudioSourceNode;
}

class NadaAudioEngine {
  private ctx: AudioContext | null = null;
  private filters: BiquadFilterNode[] = [];
  private bassBoostFilter: BiquadFilterNode | null = null;
  private panner: StereoPannerNode | null = null;
  private boostGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private deckA: AudioDeck | null = null;
  private deckB: AudioDeck | null = null;
  private activeDeckKey: 'A' | 'B' = 'A';

  private activeTrack: Track | null = null;
  private isPlaying = false;
  private currentTime = 0;
  private duration = 0;
  private volume = 0.85;
  private muted = false;
  private playbackRate = 1;

  // Crossfade & Gapless settings
  private crossfadeEnabled = false;
  private crossfadeSeconds = 4;
  private crossfadeTriggered = false;

  // Synth fallback timer
  private schedulerTimer: number | null = null;
  private lastTickPerf = 0;
  private nextStepTime = 0;
  private currentStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  // Callbacks
  private onTimeUpdateCb: ((time: number, duration: number) => void) | null = null;
  private onEndedCb: (() => void) | null = null;
  private onCrossfadeNextCb: (() => void) | null = null;
  private onErrorCb: ((msg: string) => void) | null = null;
  private mediaSessionHandlers: {
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
  } | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      const specs: Array<{ freq: number; type: BiquadFilterType }> = [
        { freq: 60, type: 'lowshelf' },
        { freq: 230, type: 'peaking' },
        { freq: 910, type: 'peaking' },
        { freq: 3600, type: 'peaking' },
        { freq: 14000, type: 'highshelf' },
      ];

      this.filters = specs.map((spec) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = spec.type;
        filter.frequency.value = spec.freq;
        filter.Q.value = 1.1;
        filter.gain.value = 0;
        return filter;
      });

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 80;
      this.bassBoostFilter.gain.value = 0;

      this.panner = this.ctx.createStereoPanner();
      this.panner.pan.value = 0;

      this.boostGain = this.ctx.createGain();
      this.boostGain.gain.value = 1;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;

      for (let i = 0; i < this.filters.length - 1; i++) {
        this.filters[i].connect(this.filters[i + 1]);
      }
      this.filters[this.filters.length - 1].connect(this.bassBoostFilter);
      this.bassBoostFilter.connect(this.panner);
      this.panner.connect(this.boostGain);
      this.boostGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.25);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createDeck(ctx: AudioContext, key: 'A' | 'B'): AudioDeck {
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.preload = 'metadata';

    const gain = ctx.createGain();
    gain.gain.value = 1;

    // Attach to Web Audio DSP chain; note: some third-party CORS streams without
    // Access-Control-Allow-Origin headers cannot be processed by Web Audio MediaElementSource.
    // We detect CORS issues cleanly and fall back seamlessly to standard HTMLAudio output.
    let source: MediaElementAudioSourceNode | undefined;
    try {
      source = ctx.createMediaElementSource(el);
      source.connect(gain);
      gain.connect(this.filters[0]);
    } catch {
      source = undefined;
    }

    el.addEventListener('timeupdate', () => {
      if (this.activeDeckKey !== key || !this.activeTrack?.audioUrl) return;
      this.currentTime = el.currentTime;
      const realDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : this.activeTrack.duration;
      this.duration = realDur;
      this.onTimeUpdateCb?.(this.currentTime, this.duration);

      if (
        this.crossfadeEnabled &&
        !this.crossfadeTriggered &&
        realDur > this.crossfadeSeconds + 2 &&
        realDur - this.currentTime <= this.crossfadeSeconds
      ) {
        this.crossfadeTriggered = true;
        this.onCrossfadeNextCb?.();
      }
    });

    el.addEventListener('ended', () => {
      if (this.activeDeckKey !== key || !this.activeTrack?.audioUrl) return;
      this.isPlaying = false;
      this.onEndedCb?.();
    });

    el.addEventListener('error', () => {
      if (this.activeDeckKey !== key || !this.activeTrack?.audioUrl) return;
      // Retry without crossOrigin if remote stream blocks CORS WebAudio capture
      if (el.crossOrigin === 'anonymous' && this.activeTrack.isOnline) {
        el.crossOrigin = null;
        el.src = this.activeTrack.audioUrl;
        void el.play().catch(() => {
          this.isPlaying = false;
          this.onErrorCb?.('Gagal memutar aliran audio ini. Berkas rusak atau koneksi terputus.');
        });
        return;
      }
      this.isPlaying = false;
      this.onErrorCb?.('Berkas audio tidak dapat diputar atau rusak.');
    });

    return { el, gain, source };
  }

  private getDeck(key: 'A' | 'B'): AudioDeck {
    const ctx = this.ensureContext();
    if (key === 'A') {
      if (!this.deckA) this.deckA = this.createDeck(ctx, 'A');
      return this.deckA;
    }
    if (!this.deckB) this.deckB = this.createDeck(ctx, 'B');
    return this.deckB;
  }

  public setCallbacks(callbacks: {
    onTimeUpdate: (time: number, duration: number) => void;
    onEnded: () => void;
    onCrossfadeNext: () => void;
    onError: (msg: string) => void;
  }) {
    this.onTimeUpdateCb = callbacks.onTimeUpdate;
    this.onEndedCb = callbacks.onEnded;
    this.onCrossfadeNextCb = callbacks.onCrossfadeNext;
    this.onErrorCb = callbacks.onError;
  }

  public registerMediaSessionHandlers(handlers: {
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
  }) {
    this.mediaSessionHandlers = handlers;
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', handlers.onPlay);
      navigator.mediaSession.setActionHandler('pause', handlers.onPause);
      navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrev);
      navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.seek(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.seek(Math.max(0, this.currentTime - (details.seekOffset || 10)));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.seek(Math.min(this.duration, this.currentTime + (details.seekOffset || 10)));
      });
    } catch {
      // Ignore unsupported actions
    }
  }

  private updateMediaSessionMetadata(track: Track) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    try {
      const artwork: MediaImage[] = track.coverUrl
        ? [{ src: track.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
        : [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
      navigator.mediaSession.playbackState = this.isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore
    }
  }

  public async loadAndPlay(track: Track, startAt = 0, useCrossfade = false): Promise<void> {
    const ctx = this.ensureContext();
    this.stopSynthTimer();
    this.crossfadeTriggered = false;

    const prevDeck = this.activeDeckKey === 'A' ? this.deckA : this.deckB;
    const shouldCrossfade =
      useCrossfade &&
      this.crossfadeEnabled &&
      Boolean(prevDeck && !prevDeck.el.paused) &&
      Boolean(track.audioUrl);

    if (shouldCrossfade && prevDeck) {
      // Fade out previous deck smoothly while starting next on opposite deck
      const fadeSec = this.crossfadeSeconds;
      prevDeck.gain.gain.setValueAtTime(prevDeck.gain.gain.value, ctx.currentTime);
      prevDeck.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + fadeSec);
      window.setTimeout(() => {
        prevDeck.el.pause();
        prevDeck.gain.gain.setValueAtTime(1, ctx.currentTime);
      }, fadeSec * 1000 + 60);

      this.activeDeckKey = this.activeDeckKey === 'A' ? 'B' : 'A';
    } else {
      if (this.deckA) this.deckA.el.pause();
      if (this.deckB) this.deckB.el.pause();
    }

    this.activeTrack = track;
    this.currentTime = startAt;
    this.duration = track.duration;
    this.isPlaying = true;
    this.updateMediaSessionMetadata(track);

    if (track.audioUrl) {
      const deck = this.getDeck(this.activeDeckKey);
      deck.el.crossOrigin = track.isLocal ? 'anonymous' : null;
      deck.el.src = track.audioUrl;
      deck.el.playbackRate = this.playbackRate;
      deck.el.currentTime = startAt;
      deck.el.volume = this.muted ? 0 : this.volume;

      if (shouldCrossfade) {
        deck.gain.gain.setValueAtTime(0.001, ctx.currentTime);
        deck.gain.gain.linearRampToValueAtTime(1, ctx.currentTime + this.crossfadeSeconds);
      } else {
        deck.gain.gain.setValueAtTime(1, ctx.currentTime);
      }

      try {
        await deck.el.play();
      } catch {
        this.isPlaying = false;
      }
      this.onTimeUpdateCb?.(this.currentTime, this.duration);
    } else if (track.synthConfig) {
      this.startSynthLoop(ctx, track.synthConfig, startAt);
    }
  }

  public async play(): Promise<void> {
    if (!this.activeTrack) return;
    const ctx = this.ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'playing';
    }

    if (this.activeTrack.audioUrl) {
      const deck = this.getDeck(this.activeDeckKey);
      if (!deck.el.src) {
        deck.el.crossOrigin = this.activeTrack.isLocal ? 'anonymous' : null;
        deck.el.src = this.activeTrack.audioUrl;
        deck.el.currentTime = this.currentTime;
      }
      try {
        await deck.el.play();
      } catch {
        this.isPlaying = false;
      }
    } else if (this.activeTrack.synthConfig) {
      this.startSynthLoop(ctx, this.activeTrack.synthConfig, this.currentTime);
    }
  }

  public pause(): void {
    this.isPlaying = false;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'paused';
    }
    if (this.deckA && !this.deckA.el.paused) this.deckA.el.pause();
    if (this.deckB && !this.deckB.el.paused) this.deckB.el.pause();
    this.stopSynthTimer();
  }

  public seek(seconds: number): void {
    if (!this.activeTrack) return;
    const clamped = Math.max(0, Math.min(seconds, this.duration || this.activeTrack.duration));
    this.currentTime = clamped;

    if (this.activeTrack.audioUrl) {
      const deck = this.getDeck(this.activeDeckKey);
      deck.el.currentTime = clamped;
    } else if (this.activeTrack.synthConfig) {
      const stepDur = this.getStepDuration(this.activeTrack.synthConfig.bpm);
      this.currentStep = Math.floor(clamped / stepDur);
      if (this.ctx) {
        this.nextStepTime = this.ctx.currentTime + 0.04;
      }
    }
    this.onTimeUpdateCb?.(this.currentTime, this.duration);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.deckA) this.deckA.el.volume = this.muted ? 0 : this.volume;
    if (this.deckB) this.deckB.el.volume = this.muted ? 0 : this.volume;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.setVolume(this.volume);
  }

  public setPlaybackRate(rate: number): void {
    this.playbackRate = rate;
    if (this.deckA) this.deckA.el.playbackRate = rate;
    if (this.deckB) this.deckB.el.playbackRate = rate;
  }

  public setCrossfade(enabled: boolean, seconds: number): void {
    this.crossfadeEnabled = enabled;
    this.crossfadeSeconds = Math.max(1, Math.min(12, seconds));
  }

  public setEqBandGain(index: number, gainDb: number): void {
    if (this.filters[index] && this.ctx) {
      this.filters[index].gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.03);
    }
  }

  public applyAllEqGains(gains: number[]): void {
    gains.forEach((g, idx) => this.setEqBandGain(idx, g));
  }

  public setBassBoost(db: number): void {
    if (this.bassBoostFilter && this.ctx) {
      this.bassBoostFilter.gain.setTargetAtTime(
        Math.max(0, Math.min(12, db)),
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public setVolumeBoost(multiplier: number): void {
    if (this.boostGain && this.ctx) {
      this.boostGain.gain.setTargetAtTime(
        Math.max(1, Math.min(2, multiplier)),
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public setBalance(pan: number): void {
    if (this.panner && this.ctx) {
      this.panner.pan.setTargetAtTime(
        Math.max(-1, Math.min(1, pan)),
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getAnalyserBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 64;
  }

  private stopSynthTimer(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private getStepDuration(bpm: number): number {
    return 60 / (bpm * this.playbackRate) / 4;
  }

  private startSynthLoop(ctx: AudioContext, config: SynthConfig, startTime: number): void {
    this.stopSynthTimer();
    const stepDur = this.getStepDuration(config.bpm);
    this.currentStep = Math.floor(startTime / stepDur);
    this.nextStepTime = ctx.currentTime + 0.05;
    this.lastTickPerf = performance.now();

    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.activeTrack?.synthConfig) return;

      const nowPerf = performance.now();
      const deltaSec = ((nowPerf - this.lastTickPerf) / 1000) * this.playbackRate;
      this.lastTickPerf = nowPerf;
      this.currentTime += deltaSec;

      if (this.currentTime >= this.duration) {
        this.currentTime = this.duration;
        this.onTimeUpdateCb?.(this.currentTime, this.duration);
        this.pause();
        this.onEndedCb?.();
        return;
      }

      this.onTimeUpdateCb?.(this.currentTime, this.duration);

      const lookahead = 0.14;
      const currentStepDur = this.getStepDuration(config.bpm);
      while (this.nextStepTime < ctx.currentTime + lookahead) {
        this.scheduleStep(ctx, config, this.currentStep, this.nextStepTime, currentStepDur);
        this.nextStepTime += currentStepDur;
        this.currentStep++;
      }
    }, 35);
  }

  private scheduleStep(
    ctx: AudioContext,
    config: SynthConfig,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.filters.length) return;
    const inputNode = this.filters[0];
    const stepInBar = step % 16;
    const barIndex = Math.floor(step / 16) % config.chords.length;
    const chord = config.chords[barIndex];

    if (stepInBar === 0 || stepInBar === 10) {
      const chordDur = stepInBar === 0 ? stepDur * 14.5 : stepDur * 5.5;
      chord.forEach((midi, voiceIdx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = config.waveform;
        osc.frequency.setValueAtTime(midiToFreq(midi), time);
        osc.detune.setValueAtTime((voiceIdx - 1.5) * 4, time);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(config.padFilterHz, time);
        filter.frequency.exponentialRampToValueAtTime(Math.max(280, config.padFilterHz * 0.45), time + chordDur);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(0.08, time + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0008, time + chordDur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(inputNode);
        osc.start(time);
        osc.stop(time + chordDur + 0.05);
      });
    }

    const bassOffset = config.bassPattern[stepInBar];
    if (bassOffset >= 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const dur = stepDur * 2.8;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(chord[0] - 12 + bassOffset), time);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.22, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(gain);
      gain.connect(inputNode);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }

    const arpIdx = config.arpPattern[stepInBar];
    if (arpIdx >= 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const dur = stepDur * 2.2;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(chord[arpIdx % chord.length]), time);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.065, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, time + dur);
      osc.connect(gain);
      gain.connect(inputNode);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }

    if (config.hasDrums && (stepInBar === 0 || stepInBar === 10)) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(115, time);
      kickOsc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      kickGain.gain.setValueAtTime(0.26, time);
      kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      kickOsc.connect(kickGain);
      kickGain.connect(inputNode);
      kickOsc.start(time);
      kickOsc.stop(time + 0.2);
    }

    if (config.hasDrums && (stepInBar === 4 || stepInBar === 12) && this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      const snareGain = ctx.createGain();
      snareGain.gain.setValueAtTime(0.08, time);
      snareGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      noise.connect(bp);
      bp.connect(snareGain);
      snareGain.connect(inputNode);
      noise.start(time);
      noise.stop(time + 0.12);
    }
  }
}

export const audioEngine = new NadaAudioEngine();
