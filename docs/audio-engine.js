/**
 * 방구석랩 98 — 100% Pure Web Audio API Synth Engine
 * Zero external audio files. Synthesizes Piano, Drums, Chords, Guitar, and Metronome in real time,
 * plus OfflineAudioContext WAV export for unlimited-length songs.
 */

(function (global) {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const CHORD_INTERVALS = {
    Maj: [0, 4, 7],
    Min: [0, 3, 7],
    '7': [0, 4, 7, 10],
    Maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    Sus4: [0, 5, 7],
    Dim: [0, 3, 6],
    '5': [0, 7, 12],
  };

  // Standard 6-string guitar open string MIDI notes: E2(40), A2(45), D3(50), G3(55), B3(59), E4(64)
  const GUITAR_OPEN_MIDI = [40, 45, 50, 55, 59, 64];

  // Common guitar chord shapes (fret per string from low E to high e; -1 = muted)
  const GUITAR_CHORD_SHAPES = {
    C: [-1, 3, 2, 0, 1, 0],
    Cm: [-1, 3, 5, 5, 4, 3],
    D: [-1, -1, 0, 2, 3, 2],
    Dm: [-1, -1, 0, 2, 3, 1],
    E: [0, 2, 2, 1, 0, 0],
    Em: [0, 2, 2, 0, 0, 0],
    F: [1, 3, 3, 2, 1, 1],
    Fm: [1, 3, 3, 1, 1, 1],
    G: [3, 2, 0, 0, 0, 3],
    Gm: [3, 5, 5, 3, 3, 3],
    A: [-1, 0, 2, 2, 2, 0],
    Am: [-1, 0, 2, 2, 1, 0],
    B: [-1, 2, 4, 4, 4, 2],
    Bm: [-1, 2, 4, 4, 3, 2],
    A7: [-1, 0, 2, 0, 2, 0],
    E7: [0, 2, 0, 1, 0, 0],
    G7: [3, 2, 0, 0, 0, 1],
    D7: [-1, -1, 0, 2, 1, 2],
    C7: [-1, 3, 2, 3, 1, 0],
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function midiToName(midi) {
    const note = NOTE_NAMES[((midi % 12) + 12) % 12];
    const octave = Math.floor(midi / 12) - 1;
    return `${note}${octave}`;
  }

  function getChordMidiNotes(rootIndex, type, baseOctave = 3) {
    const baseMidi = (baseOctave + 1) * 12 + rootIndex;
    const intervals = CHORD_INTERVALS[type] || CHORD_INTERVALS.Maj;
    return intervals.map((i) => baseMidi + i);
  }

  function makeDistortionCurve(amount) {
    const k = typeof amount === 'number' ? amount : 50;
    const nSamples = 44100;
    const curve = new Float32Array(nSamples);
    const deg = Math.PI / 180;
    for (let i = 0; i < nSamples; i++) {
      const x = (i * 2) / nSamples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  class WebAudioSynthEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.analyser = null;
      this.noiseBuffer = null;
      this.distortionCurve = makeDistortionCurve(65);
      this.trackMeters = {};

      // Transport & lookahead scheduler state
      this.isPlaying = false;
      this.currentStep = 0; // 16th-note index (unlimited!)
      this.nextNoteTime = 0;
      this.schedulerTimer = null;
      this.lookaheadMs = 25;
      this.scheduleAheadSec = 0.12;

      // Callbacks provided by app.js
      this.getState = null;
      this.onStepVisual = null;
      this.onAutoExtend = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.8;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.12;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.78;

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    }

    _createNoiseBuffer(ctx) {
      const length = ctx.sampleRate * 1.5;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    setMasterVolume(val) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
      }
    }

    _bumpMeter(trackId, level) {
      if (!trackId) return;
      this.trackMeters[trackId] = Math.max(this.trackMeters[trackId] || 0, Math.min(1, level));
    }

    decayMeters() {
      for (const id of Object.keys(this.trackMeters)) {
        this.trackMeters[id] *= 0.86;
        if (this.trackMeters[id] < 0.01) this.trackMeters[id] = 0;
      }
    }

    _createTrackOutput(ctx, dest, volume = 0.8, pan = 0) {
      const gain = ctx.createGain();
      gain.gain.value = volume;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        gain.connect(panner);
        panner.connect(dest);
      } else {
        gain.connect(dest);
      }
      return gain;
    }

    // ==================== 1. PIANO SYNTH ====================
    playPiano(midi, time, duration = 0.35, opts = {}, ctxOverride = null, destOverride = null) {
      const ctx = ctxOverride || this.ensureContext();
      const dest = destOverride || this.masterGain;
      const now = time != null ? time : ctx.currentTime;
      const tone = opts.tone || 'grand';
      const velocity = opts.velocity != null ? opts.velocity : 0.8;
      const out = this._createTrackOutput(ctx, dest, (opts.volume ?? 0.8) * velocity, opts.pan ?? 0);
      const freq = midiToFreq(midi);

      if (!ctxOverride) this._bumpMeter(opts.trackId, 0.75 * velocity);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const env = ctx.createGain();

      if (tone === 'chiptune') {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);
        filter.frequency.setValueAtTime(3400, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.28, now + 0.005);
        env.gain.exponentialRampToValueAtTime(0.14, now + duration * 0.6);
        env.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.06);
        osc.connect(filter);
        filter.connect(env);
        env.connect(out);
        osc.start(now);
        osc.stop(now + duration + 0.08);
        return;
      }

      if (tone === 'ep') {
        // Electric Piano (Rhodes-like FM bell + warm sine)
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(freq, now);
        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * 7, now);
        modGain.gain.setValueAtTime(freq * 1.4, now);
        modGain.gain.exponentialRampToValueAtTime(1, now + 0.14);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);

        const sub = ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(freq, now);

        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.38, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.15, now + Math.max(0.15, duration));
        env.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.35);

        filter.frequency.setValueAtTime(2800, now);
        filter.frequency.exponentialRampToValueAtTime(900, now + duration + 0.25);

        carrier.connect(filter);
        sub.connect(filter);
        filter.connect(env);
        env.connect(out);

        carrier.start(now);
        mod.start(now);
        sub.start(now);
        const stopAt = now + duration + 0.38;
        carrier.stop(stopAt);
        mod.stop(stopAt);
        sub.stop(stopAt);
        return;
      }

      if (tone === 'karaoke') {
        // Classic 90s Korean 노래방 bright saw+triangle synth piano
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(freq, now);
        o2.frequency.setValueAtTime(freq * 2, now);
        o1.detune.setValueAtTime(-5, now);
        o2.detune.setValueAtTime(5, now);

        const o2Gain = ctx.createGain();
        o2Gain.gain.value = 0.25;

        filter.frequency.setValueAtTime(4200, now);
        filter.frequency.exponentialRampToValueAtTime(1200, now + duration + 0.15);

        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.32, now + 0.006);
        env.gain.exponentialRampToValueAtTime(0.12, now + duration);
        env.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.2);

        o1.connect(filter);
        o2.connect(o2Gain);
        o2Gain.connect(filter);
        filter.connect(env);
        env.connect(out);

        o1.start(now);
        o2.start(now);
        o1.stop(now + duration + 0.22);
        o2.stop(now + duration + 0.22);
        return;
      }

      // Default: Grand Piano (additive harmonics + hammer attack)
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sine';
      o3.type = 'sawtooth';
      o1.frequency.setValueAtTime(freq, now);
      o2.frequency.setValueAtTime(freq * 2, now);
      o3.frequency.setValueAtTime(freq, now);
      o3.detune.setValueAtTime(3.5, now);

      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      const g3 = ctx.createGain();
      g3.gain.value = 0.14;

      filter.frequency.setValueAtTime(Math.min(7000, freq * 10), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(450, freq * 2.2), now + duration + 0.35);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.45, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.18, now + Math.max(0.12, duration * 0.8));
      env.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.45);

      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      o3.connect(g3);
      g3.connect(filter);
      filter.connect(env);
      env.connect(out);

      const stopAt = now + duration + 0.48;
      o1.start(now);
      o2.start(now);
      o3.start(now);
      o1.stop(stopAt);
      o2.stop(stopAt);
      o3.stop(stopAt);
    }

    // ==================== 2. DRUM SYNTH ====================
    playDrum(drumType, time, opts = {}, ctxOverride = null, destOverride = null) {
      const ctx = ctxOverride || this.ensureContext();
      const dest = destOverride || this.masterGain;
      let noiseBuf;
      if (ctxOverride) {
        if (!ctxOverride._noiseBuffer) {
          ctxOverride._noiseBuffer = this._createNoiseBuffer(ctxOverride);
        }
        noiseBuf = ctxOverride._noiseBuffer;
      } else {
        noiseBuf = this.noiseBuffer;
      }
      const now = time != null ? time : ctx.currentTime;
      const kit = opts.tone || '808';
      const velocity = opts.velocity != null ? opts.velocity : 0.9;
      const out = this._createTrackOutput(ctx, dest, (opts.volume ?? 0.85) * velocity, opts.pan ?? 0);

      if (!ctxOverride) this._bumpMeter(opts.trackId, 0.85 * velocity);

      switch (drumType) {
        case 'kick': {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = kit === 'rock' ? 'triangle' : 'sine';
          const startFreq = kit === 'ppong' ? 185 : kit === 'rock' ? 140 : 160;
          const endFreq = kit === '808' ? 38 : 48;
          const decay = kit === '808' ? 0.38 : 0.22;

          osc.frequency.setValueAtTime(startFreq, now);
          osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.07);
          env.gain.setValueAtTime(0.95, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + decay);

          osc.connect(env);
          env.connect(out);
          osc.start(now);
          osc.stop(now + decay + 0.02);
          break;
        }
        case 'snare': {
          // Noise snap
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuf;
          const nFilter = ctx.createBiquadFilter();
          nFilter.type = 'highpass';
          nFilter.frequency.setValueAtTime(kit === 'ppong' ? 1800 : 1100, now);
          const nEnv = ctx.createGain();
          nEnv.gain.setValueAtTime(0.65, now);
          nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          noise.connect(nFilter);
          nFilter.connect(nEnv);
          nEnv.connect(out);
          noise.start(now);
          noise.stop(now + 0.19);

          // Body tone
          const body = ctx.createOscillator();
          body.type = 'triangle';
          body.frequency.setValueAtTime(kit === 'rock' ? 210 : 180, now);
          body.frequency.exponentialRampToValueAtTime(95, now + 0.08);
          const bEnv = ctx.createGain();
          bEnv.gain.setValueAtTime(0.45, now);
          bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          body.connect(bEnv);
          bEnv.connect(out);
          body.start(now);
          body.stop(now + 0.12);
          break;
        }
        case 'hihatC':
        case 'hihatO': {
          const isOpen = drumType === 'hihatO';
          const dur = isOpen ? 0.28 : 0.055;
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(6800, now);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(10200, now);
          const env = ctx.createGain();
          env.gain.setValueAtTime(isOpen ? 0.34 : 0.28, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + dur);

          noise.connect(hp);
          hp.connect(bp);
          bp.connect(env);
          env.connect(out);
          noise.start(now);
          noise.stop(now + dur + 0.02);
          break;
        }
        case 'clap': {
          // 3 staggered micro-bursts for classic 808 handclap
          [0, 0.012, 0.024].forEach((offset, idx) => {
            const noise = ctx.createBufferSource();
            noise.buffer = noiseBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1350, now + offset);
            bp.Q.value = 1.8;
            const env = ctx.createGain();
            const tail = idx === 2 ? 0.16 : 0.03;
            env.gain.setValueAtTime(0.55, now + offset);
            env.gain.exponentialRampToValueAtTime(0.001, now + offset + tail);
            noise.connect(bp);
            bp.connect(env);
            env.connect(out);
            noise.start(now + offset);
            noise.stop(now + offset + tail + 0.02);
          });
          break;
        }
        case 'tom': {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(82, now + 0.18);
          env.gain.setValueAtTime(0.7, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(env);
          env.connect(out);
          osc.start(now);
          osc.stop(now + 0.24);
          break;
        }
        case 'crash': {
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(4200, now);
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.38, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          noise.connect(hp);
          hp.connect(env);
          env.connect(out);
          noise.start(now);
          noise.stop(now + 0.68);
          break;
        }
        case 'cowbell': {
          // Iconic 808 cowbell (540Hz + 800Hz square waves through bandpass)
          const o1 = ctx.createOscillator();
          const o2 = ctx.createOscillator();
          o1.type = 'square';
          o2.type = 'square';
          o1.frequency.setValueAtTime(540, now);
          o2.frequency.setValueAtTime(800, now);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(720, now);
          bp.Q.value = 2.6;
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.45, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          o1.connect(bp);
          o2.connect(bp);
          bp.connect(env);
          env.connect(out);
          o1.start(now);
          o2.start(now);
          o1.stop(now + 0.26);
          o2.stop(now + 0.26);
          break;
        }
      }
    }

    // ==================== 3. CHORD SYNTH ====================
    playChord(rootIndex, chordType, time, duration = 0.8, opts = {}, ctxOverride = null, destOverride = null) {
      const ctx = ctxOverride || this.ensureContext();
      const dest = destOverride || this.masterGain;
      const now = time != null ? time : ctx.currentTime;
      const tone = opts.tone || 'pad';
      const velocity = opts.velocity != null ? opts.velocity : 0.75;
      const out = this._createTrackOutput(ctx, dest, (opts.volume ?? 0.65) * velocity, opts.pan ?? 0);
      const notes = getChordMidiNotes(rootIndex, chordType, opts.octave ?? 3);

      if (!ctxOverride) this._bumpMeter(opts.trackId, 0.7 * velocity);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const masterEnv = ctx.createGain();

      let wave = 'sawtooth';
      let attack = 0.04;
      let release = 0.28;
      let cutoffStart = 2200;
      let cutoffEnd = 900;

      if (tone === 'brass') {
        wave = 'sawtooth';
        attack = 0.025;
        release = 0.14;
        cutoffStart = 3600;
        cutoffEnd = 1400;
      } else if (tone === 'organ') {
        wave = 'triangle';
        attack = 0.008;
        release = 0.08;
        cutoffStart = 3000;
        cutoffEnd = 2400;
      } else if (tone === 'lofi') {
        wave = 'sine';
        attack = 0.02;
        release = 0.25;
        cutoffStart = 1400;
        cutoffEnd = 650;
      }

      filter.frequency.setValueAtTime(cutoffStart, now);
      filter.frequency.exponentialRampToValueAtTime(cutoffEnd, now + duration + release);

      const peak = 0.26 / Math.sqrt(notes.length);
      masterEnv.gain.setValueAtTime(0.001, now);
      masterEnv.gain.linearRampToValueAtTime(peak, now + attack);
      masterEnv.gain.setValueAtTime(peak * 0.85, now + Math.max(attack, duration - 0.04));
      masterEnv.gain.exponentialRampToValueAtTime(0.001, now + duration + release);

      filter.connect(masterEnv);
      masterEnv.connect(out);

      const stopAt = now + duration + release + 0.04;
      notes.forEach((midi, idx) => {
        const freq = midiToFreq(midi);
        const osc1 = ctx.createOscillator();
        osc1.type = wave;
        osc1.frequency.setValueAtTime(freq, now);
        osc1.detune.setValueAtTime((idx % 2 === 0 ? -6 : 6), now);
        osc1.connect(filter);
        osc1.start(now);
        osc1.stop(stopAt);

        if (tone === 'pad' || tone === 'brass') {
          const osc2 = ctx.createOscillator();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(freq, now);
          osc2.detune.setValueAtTime(idx % 2 === 0 ? 7 : -7, now);
          osc2.connect(filter);
          osc2.start(now);
          osc2.stop(stopAt);
        }
      });
    }

    // ==================== 4. GUITAR SYNTH ====================
    playGuitarString(midi, time, duration = 0.55, opts = {}, ctxOverride = null, destOverride = null) {
      const ctx = ctxOverride || this.ensureContext();
      const dest = destOverride || this.masterGain;
      const now = time != null ? time : ctx.currentTime;
      const tone = opts.tone || 'acoustic';
      const velocity = opts.velocity != null ? opts.velocity : 0.8;
      const muted = Boolean(opts.muted);
      const out = this._createTrackOutput(ctx, dest, (opts.volume ?? 0.78) * velocity, opts.pan ?? 0);
      const freq = midiToFreq(midi);

      if (!ctxOverride) this._bumpMeter(opts.trackId, 0.78 * velocity);

      const actualDur = muted ? 0.08 : duration;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = tone === 'bass' ? 'triangle' : 'sawtooth';
      osc2.type = 'triangle';
      const playFreq = tone === 'bass' ? freq * 0.5 : freq;
      osc1.frequency.setValueAtTime(playFreq, now);
      osc2.frequency.setValueAtTime(playFreq * (tone === 'funk' ? 2 : 1), now);
      osc2.detune.setValueAtTime(4, now);

      const g2 = ctx.createGain();
      g2.gain.value = tone === 'funk' ? 0.35 : 0.45;

      // Pluck filter envelope (bright attack → warm woody decay)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = tone === 'funk' ? 4.5 : 1.6;
      const startCut = muted ? 800 : tone === 'rock' ? 4600 : tone === 'bass' ? 1600 : 3800;
      const endCut = muted ? 240 : tone === 'rock' ? 1400 : tone === 'bass' ? 280 : 620;
      filter.frequency.setValueAtTime(startCut, now);
      filter.frequency.exponentialRampToValueAtTime(endCut, now + Math.min(actualDur, 0.35));

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(tone === 'rock' ? 0.32 : 0.36, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.11, now + actualDur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.001, now + actualDur + 0.18);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);

      if (tone === 'rock') {
        // Overdrive waveshaper + cabinet lowpass
        const shaper = ctx.createWaveShaper();
        shaper.curve = this.distortionCurve;
        shaper.oversample = '2x';
        const cab = ctx.createBiquadFilter();
        cab.type = 'lowpass';
        cab.frequency.setValueAtTime(3200, now);
        filter.connect(shaper);
        shaper.connect(cab);
        cab.connect(env);
      } else {
        filter.connect(env);
      }

      env.connect(out);

      const stopAt = now + actualDur + 0.22;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    }

    playGuitarStrum(chordName, direction, time, duration = 0.45, opts = {}, ctxOverride = null, destOverride = null) {
      const shape = GUITAR_CHORD_SHAPES[chordName] || GUITAR_CHORD_SHAPES.C;
      const strings = [];
      shape.forEach((fret, sIdx) => {
        if (fret >= 0) {
          strings.push(GUITAR_OPEN_MIDI[sIdx] + fret);
        }
      });
      if (direction === 'up') {
        strings.reverse();
      }
      const isMute = direction === 'mute';
      const strumSpread = isMute ? 0.006 : 0.015;
      const ctx = ctxOverride || this.ensureContext();
      const baseTime = time != null ? time : ctx.currentTime;
      const perStringVol = (opts.volume ?? 0.78) * (0.55 / Math.sqrt(Math.max(1, strings.length)));

      strings.forEach((midi, idx) => {
        this.playGuitarString(
          midi,
          baseTime + idx * strumSpread,
          duration,
          { ...opts, volume: perStringVol, muted: isMute },
          ctxOverride,
          destOverride
        );
      });
    }

    // ==================== METRONOME ====================
    playMetronome(isAccent, time, ctxOverride = null, destOverride = null) {
      const ctx = ctxOverride || this.ensureContext();
      const dest = destOverride || this.masterGain;
      const now = time != null ? time : ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isAccent ? 1200 : 820, now);
      env.gain.setValueAtTime(0.24, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(env);
      env.connect(dest);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    // ==================== SCHEDULER ====================
    start(startStep = null) {
      const ctx = this.ensureContext();
      if (this.isPlaying) return;
      if (startStep != null) {
        this.currentStep = Math.max(0, startStep);
      }
      this.isPlaying = true;
      this.nextNoteTime = ctx.currentTime + 0.04;
      this.schedulerTimer = setInterval(() => this._scheduler(), this.lookaheadMs);
    }

    pause() {
      this.isPlaying = false;
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
    }

    stop() {
      this.pause();
      this.currentStep = 0;
      if (this.onStepVisual) this.onStepVisual(0);
    }

    seek(step) {
      this.currentStep = Math.max(0, Math.floor(step));
      if (this.onStepVisual) this.onStepVisual(this.currentStep);
    }

    _scheduler() {
      if (!this.isPlaying || !this.getState) return;
      const state = this.getState();
      const stepDuration = 60 / state.bpm / 4; // 16th note in seconds

      while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
        const stepToPlay = this.currentStep;
        const scheduleTime = this.nextNoteTime;

        this._scheduleStep(state, stepToPlay, scheduleTime, stepDuration, null, null);

        // Visual sync callback
        const delayMs = Math.max(0, (scheduleTime - this.ctx.currentTime) * 1000);
        setTimeout(() => {
          if (this.isPlaying && this.onStepVisual) {
            this.onStepVisual(stepToPlay);
          }
        }, delayMs);

        // Advance step (supports loop OR unlimited auto-extension!)
        this.nextNoteTime += stepDuration;
        this.currentStep += 1;

        const totalSteps = state.totalBars * 16;
        if (state.loopEnabled) {
          const loopStartStep = Math.max(0, (state.loopStartBar - 1) * 16);
          const loopEndStep = Math.min(totalSteps, state.loopEndBar * 16);
          if (loopEndStep > loopStartStep && this.currentStep >= loopEndStep) {
            this.currentStep = loopStartStep;
          }
        } else if (this.currentStep >= totalSteps) {
          if (state.autoExtend) {
            // Unlimited song length! Automatically add 4 more bars seamlessly!
            if (this.onAutoExtend) this.onAutoExtend(4);
          } else {
            this.currentStep = 0;
          }
        }
      }
    }

    _scheduleStep(state, globalStep, time, stepDuration, ctxOverride, destOverride) {
      const barIndex = Math.floor(globalStep / 16);
      const stepInBar = globalStep % 16;

      // Metronome on every quarter note (steps 0, 4, 8, 12)
      if (!ctxOverride && state.metronomeEnabled && stepInBar % 4 === 0) {
        this.playMetronome(stepInBar === 0, time);
      }

      const anySolo = state.tracks.some((t) => t.solo);

      for (const track of state.tracks) {
        if (track.muted) continue;
        if (anySolo && !track.solo) continue;

        const barData = track.bars[barIndex];
        if (!barData) continue;

        const baseOpts = {
          trackId: track.id,
          tone: track.tone,
          volume: track.volume,
          pan: track.pan,
        };

        if (track.type === 'piano') {
          // barData.notes: [{ step, midi, len, vel }]
          if (Array.isArray(barData.notes)) {
            for (const n of barData.notes) {
              if (n.step === stepInBar) {
                this.playPiano(
                  n.midi,
                  time,
                  (n.len || 2) * stepDuration,
                  { ...baseOpts, velocity: n.vel ?? 0.85 },
                  ctxOverride,
                  destOverride
                );
              }
            }
          }
        } else if (track.type === 'drum') {
          // barData.steps: { kick: [0/1/2...16], snare: [...], ... }
          if (barData.steps) {
            for (const drumKey of Object.keys(barData.steps)) {
              const val = barData.steps[drumKey][stepInBar];
              if (val) {
                this.playDrum(
                  drumKey,
                  time,
                  { ...baseOpts, velocity: val === 2 ? 1.0 : 0.78 },
                  ctxOverride,
                  destOverride
                );
              }
            }
          }
        } else if (track.type === 'chord') {
          // barData.chords: [{ step, root, type, len, pattern }]
          if (Array.isArray(barData.chords)) {
            for (const c of barData.chords) {
              const len = c.len || 8;
              if (c.pattern === 'arp') {
                // Arpeggiate across chord duration on every 16th/8th step
                if (stepInBar >= c.step && stepInBar < c.step + len && (stepInBar - c.step) % 2 === 0) {
                  const notes = getChordMidiNotes(c.root, c.type, 4);
                  const idx = Math.floor((stepInBar - c.step) / 2) % notes.length;
                  this.playPiano(
                    notes[idx],
                    time,
                    stepDuration * 2.2,
                    { ...baseOpts, tone: 'ep', velocity: 0.75 },
                    ctxOverride,
                    destOverride
                  );
                }
              } else if (c.pattern === 'pulse') {
                // 4-on-the-floor / quarter-note stabs
                if (stepInBar >= c.step && stepInBar < c.step + len && (stepInBar - c.step) % 4 === 0) {
                  this.playChord(
                    c.root,
                    c.type,
                    time,
                    stepDuration * 2.5,
                    { ...baseOpts, velocity: 0.78 },
                    ctxOverride,
                    destOverride
                  );
                }
              } else if (c.pattern === 'offbeat') {
                // Offbeat reggae/disco stabs
                if (stepInBar >= c.step && stepInBar < c.step + len && (stepInBar - c.step) % 4 === 2) {
                  this.playChord(
                    c.root,
                    c.type,
                    time,
                    stepDuration * 1.6,
                    { ...baseOpts, velocity: 0.8 },
                    ctxOverride,
                    destOverride
                  );
                }
              } else {
                // Sustained chord on c.step
                if (c.step === stepInBar) {
                  this.playChord(
                    c.root,
                    c.type,
                    time,
                    len * stepDuration,
                    { ...baseOpts, velocity: 0.75 },
                    ctxOverride,
                    destOverride
                  );
                }
              }
            }
          }
        } else if (track.type === 'guitar') {
          // Supports BOTH strum hits AND 6-string tab notes simultaneously!
          if (Array.isArray(barData.strums)) {
            for (const s of barData.strums) {
              if (s.step === stepInBar) {
                this.playGuitarStrum(
                  s.chord,
                  s.dir || 'down',
                  time,
                  stepDuration * 3.2,
                  { ...baseOpts, velocity: 0.82 },
                  ctxOverride,
                  destOverride
                );
              }
            }
          }
          if (Array.isArray(barData.tabs)) {
            for (const t of barData.tabs) {
              if (t.step === stepInBar) {
                const midi = GUITAR_OPEN_MIDI[t.string] + t.fret;
                this.playGuitarString(
                  midi,
                  time,
                  (t.len || 2) * stepDuration,
                  { ...baseOpts, velocity: 0.85 },
                  ctxOverride,
                  destOverride
                );
              }
            }
          }
        }
      }
    }

    // ==================== OFFLINE WAV EXPORT ====================
    async exportWav(state) {
      const sampleRate = 44100;
      const stepDuration = 60 / state.bpm / 4;
      // Find last non-empty bar (or at least totalBars if small, capped safely by actual last used bar + 1)
      let lastBar = 0;
      for (const track of state.tracks) {
        for (const barKey of Object.keys(track.bars)) {
          const idx = Number(barKey);
          const b = track.bars[barKey];
          if (!b) continue;
          const hasData =
            (b.notes && b.notes.length > 0) ||
            (b.chords && b.chords.length > 0) ||
            (b.strums && b.strums.length > 0) ||
            (b.tabs && b.tabs.length > 0) ||
            (b.steps && Object.values(b.steps).some((arr) => arr.some((v) => v > 0)));
          if (hasData && idx > lastBar) lastBar = idx;
        }
      }
      const renderBars = Math.max(1, lastBar + 1);
      const totalSteps = renderBars * 16;
      const totalSec = totalSteps * stepDuration + 1.2;
      const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const offline = new OfflineCtx(2, Math.ceil(totalSec * sampleRate), sampleRate);

      const master = offline.createGain();
      master.gain.value = state.masterVolume ?? 0.8;
      const comp = offline.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 6;
      master.connect(comp);
      comp.connect(offline.destination);

      for (let step = 0; step < totalSteps; step++) {
        this._scheduleStep(state, step, step * stepDuration + 0.05, stepDuration, offline, master);
      }

      const rendered = await offline.startRendering();
      const blob = this._audioBufferToWavBlob(rendered);
      return { blob, durationSec: rendered.duration, bars: renderBars };
    }

    _audioBufferToWavBlob(buffer) {
      const numCh = buffer.numberOfChannels;
      const sampleRate = buffer.sampleRate;
      const length = buffer.length * numCh * 2;
      const arrayBuf = new ArrayBuffer(44 + length);
      const view = new DataView(arrayBuf);

      const writeStr = (offset, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };

      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + length, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, numCh, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * numCh * 2, true);
      view.setUint16(32, numCh * 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, length, true);

      const channels = [];
      for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));

      let offset = 44;
      for (let i = 0; i < buffer.length; i++) {
        for (let c = 0; c < numCh; c++) {
          const s = Math.max(-1, Math.min(1, channels[c][i]));
          view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
          offset += 2;
        }
      }

      return new Blob([arrayBuf], { type: 'audio/wav' });
    }
  }

  global.MusicEngine = {
    WebAudioSynthEngine,
    NOTE_NAMES,
    CHORD_INTERVALS,
    GUITAR_OPEN_MIDI,
    GUITAR_CHORD_SHAPES,
    midiToFreq,
    midiToName,
    getChordMidiNotes,
  };
})(window);
