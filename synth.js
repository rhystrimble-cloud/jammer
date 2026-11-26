/**
 * Noise Jammer – Core Web Audio Synth Engine v2
 * Monotron + Noise Maschine character, wavefold, bitcrush, reverb, stronger noise
 */

class NoiseJammerSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.isOn = false;

    this.osc = null;
    this.noiseNode = null;
    this.noiseGain = null;
    this.filter = null;
    this.envGain = null;
    this.delay = null;
    this.delayFeedback = null;
    this.delayMix = null;
    this.dryGain = null;
    this.drive = null;
    this.folder = null;
    this.crusher = null;
    this.reverb = null;
    this.reverbGain = null;
    this.analyser = null;
    this.noiseMix = null;

    this.lfo = null;
    this.lfoGainPitch = null;
    this.lfoGainCut = null;
    this.lfoGainDelay = null;

    this.currentNote = 60;
    this.isGated = false;
    this.glideTime = 0.04;
    this.baseCutoff = 2200;

    this.params = {
      wave: 'sawtooth',
      octave: 0,
      detune: 0,
      cutoff: 2200,
      resonance: 5,
      envToCut: 0.35,
      lfoToCut: 0.25,
      lfoRate: 4,
      lfoDepth: 0.35,
      lfoWave: 'sine',
      lfoToPitch: 0.12,
      attack: 0.01,
      release: 0.28,
      volume: 0.72,
      drive: 0.35,
      delayTime: 0.22,
      feedback: 0.45,
      delayMix: 0.32,
      lfoToDelay: 0.18,
      fold: 0.15,
      crush: 0.1,
      noiseAmt: 0.2,
      reverb: 0.15
    };

    this.noiseBuffer = null;
    this.impulse = null;
  }

  async init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    await this.ctx.resume();

    this.master = this.ctx.createGain();
    this.master.gain.value = this.params.volume;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.75;

    // Soft clip
    this.drive = this.ctx.createWaveShaper();
    this.drive.curve = this.makeDriveCurve(this.params.drive);
    this.drive.oversample = '2x';

    // Wavefolder (simple transfer)
    this.folder = this.ctx.createWaveShaper();
    this.folder.curve = this.makeFoldCurve(this.params.fold);
    this.folder.oversample = '2x';

    // Cheap bitcrush / sample-hold feel via waveshaper + gain (approximation)
    this.crusher = this.ctx.createWaveShaper();
    this.crusher.curve = this.makeCrushCurve(this.params.crush);

    // Simple reverb (convolver with generated impulse)
    this.reverb = this.ctx.createConvolver();
    this.impulse = this.makeImpulse(1.6, 2.2);
    this.reverb.buffer = this.impulse;
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = this.params.reverb;

    // Noise mix bus
    this.noiseMix = this.ctx.createGain();
    this.noiseMix.gain.value = this.params.noiseAmt * 0.5;

    // Master chain: folder -> crusher -> drive -> analyser -> dest
    // + reverb parallel
    this.master.connect(this.folder);
    this.folder.connect(this.crusher);
    this.crusher.connect(this.drive);
    this.drive.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.drive.connect(this.reverb);
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.ctx.destination);

    // Filter + envelope
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.params.cutoff;
    this.filter.Q.value = this.params.resonance;

    this.envGain = this.ctx.createGain();
    this.envGain.gain.value = 0;

    // Delay
    this.delay = this.ctx.createDelay(2.0);
    this.delay.delayTime.value = this.params.delayTime;
    this.delayFeedback = this.ctx.createGain();
    this.delayFeedback.gain.value = this.params.feedback;
    this.delayMix = this.ctx.createGain();
    this.delayMix.gain.value = this.params.delayMix;
    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 1 - this.params.delayMix * 0.65;

    this.filter.connect(this.envGain);
    this.envGain.connect(this.dryGain);
    this.envGain.connect(this.delay);
    this.delay.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delay);
    this.delay.connect(this.delayMix);
    this.dryGain.connect(this.master);
    this.delayMix.connect(this.master);

    // Also inject noise into filter for character
    this.noiseMix.connect(this.filter);

    // LFO
    this.lfo = this.ctx.createOscillator();
    this.lfo.type = this.params.lfoWave;
    this.lfo.frequency.value = this.params.lfoRate;
    this.lfoGainPitch = this.ctx.createGain();
    this.lfoGainPitch.gain.value = 0;
    this.lfoGainCut = this.ctx.createGain();
    this.lfoGainCut.gain.value = 0;
    this.lfoGainDelay = this.ctx.createGain();
    this.lfoGainDelay.gain.value = 0;
    this.lfo.connect(this.lfoGainPitch);
    this.lfo.connect(this.lfoGainCut);
    this.lfo.connect(this.lfoGainDelay);
    this.lfo.start();

    this.noiseBuffer = this.createNoiseBuffer();
    this.isOn = true;
    this.updateAllParams();
  }

  createNoiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  makeImpulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = rate * seconds;
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  makeDriveCurve(amount) {
    const k = amount * 80 + 1;
    const n = 44100;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  makeFoldCurve(amount) {
    const n = 4096;
    const curve = new Float32Array(n);
    const drive = 1 + amount * 8;
    for (let i = 0; i < n; i++) {
      let x = (i * 2) / n - 1;
      x *= drive;
      // soft fold
      curve[i] = Math.sin(x * Math.PI * 0.5) * (0.7 + amount * 0.4);
    }
    return curve;
  }

  makeCrushCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    const steps = Math.max(2, Math.floor(2 + (1 - amount) * 30));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      const crushed = Math.round(x * steps) / steps;
      curve[i] = crushed * (0.85 + amount * 0.3);
    }
    return curve;
  }

  noteOn(midi, velocity = 0.9) {
    if (!this.isOn) return;
    this.currentNote = midi;
    const freq = this.midiToFreq(midi + this.params.octave * 12);

    if (this.params.wave === 'noise') {
      this.startNoise(1.0);
    } else {
      this.startOsc(freq);
      // always a little noise character
      this.startNoise(this.params.noiseAmt * 0.6);
    }

    const now = this.ctx.currentTime;
    const g = this.envGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(velocity, now + this.params.attack);

    const cut = this.filter.frequency;
    const envAmt = this.params.envToCut * 4500;
    cut.cancelScheduledValues(now);
    cut.setValueAtTime(this.params.cutoff, now);
    cut.linearRampToValueAtTime(this.params.cutoff + envAmt, now + this.params.attack * 0.7);

    this.isGated = true;
  }

  noteOff() {
    if (!this.isOn || !this.isGated) return;
    const now = this.ctx.currentTime;
    const g = this.envGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + this.params.release);

    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(this.filter.frequency.value, now);
    this.filter.frequency.linearRampToValueAtTime(this.params.cutoff, now + this.params.release);

    this.isGated = false;

    setTimeout(() => {
      if (!this.isGated) {
        this.stopOsc();
        this.stopNoise();
      }
    }, (this.params.release + 0.08) * 1000);
  }

  startOsc(freq) {
    this.stopOsc();
    this.osc = this.ctx.createOscillator();
    this.osc.type = this.params.wave === 'noise' ? 'sawtooth' : this.params.wave;
    this.osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    this.osc.detune.value = this.params.detune;
    try { this.lfoGainPitch.connect(this.osc.frequency); } catch (e) {}
    this.osc.connect(this.filter);
    this.osc.start();
  }

  stopOsc() {
    if (this.osc) {
      try {
        this.lfoGainPitch.disconnect();
        this.osc.stop();
        this.osc.disconnect();
      } catch (e) {}
      this.osc = null;
    }
  }

  startNoise(level = 0.5) {
    this.stopNoise();
    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = this.noiseBuffer;
    this.noiseNode.loop = true;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = level;
    this.noiseNode.connect(this.noiseGain);
    this.noiseGain.connect(this.noiseMix);
    this.noiseNode.start();
  }

  stopNoise() {
    if (this.noiseNode) {
      try {
        this.noiseNode.stop();
        this.noiseNode.disconnect();
        if (this.noiseGain) this.noiseGain.disconnect();
      } catch (e) {}
      this.noiseNode = null;
      this.noiseGain = null;
    }
  }

  setPitch(midi, glide = true) {
    this.currentNote = midi;
    if (!this.osc || this.params.wave === 'noise') return;
    const freq = this.midiToFreq(midi + this.params.octave * 12);
    const now = this.ctx.currentTime;
    if (glide && this.glideTime > 0.001) {
      this.osc.frequency.cancelScheduledValues(now);
      this.osc.frequency.setValueAtTime(this.osc.frequency.value, now);
      this.osc.frequency.linearRampToValueAtTime(freq, now + this.glideTime);
    } else {
      this.osc.frequency.setValueAtTime(freq, now);
    }
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  updateAllParams() {
    if (!this.isOn) return;
    Object.keys(this.params).forEach(k => this.setParam(k, this.params[k]));
  }

  setParam(name, value) {
    this.params[name] = value;
    if (!this.isOn) return;
    const now = this.ctx.currentTime;

    switch (name) {
      case 'volume':
        this.master.gain.setTargetAtTime(value, now, 0.02);
        break;
      case 'cutoff':
        this.baseCutoff = value;
        if (!this.isGated) this.filter.frequency.setTargetAtTime(value, now, 0.03);
        break;
      case 'resonance':
        this.filter.Q.setTargetAtTime(value, now, 0.02);
        break;
      case 'lfoRate':
        this.lfo.frequency.setTargetAtTime(value, now, 0.02);
        break;
      case 'lfoWave':
        this.lfo.type = value;
        break;
      case 'lfoDepth':
      case 'lfoToPitch':
        this.lfoGainPitch.gain.setTargetAtTime(
          this.params.lfoToPitch * this.params.lfoDepth * 48, now, 0.05
        );
        break;
      case 'lfoToCut':
        this.lfoGainCut.gain.setTargetAtTime(
          this.params.lfoToCut * this.params.lfoDepth * 2200, now, 0.05
        );
        try { this.lfoGainCut.connect(this.filter.frequency); } catch (e) {}
        break;
      case 'lfoToDelay':
        this.lfoGainDelay.gain.setTargetAtTime(
          this.params.lfoToDelay * this.params.lfoDepth * 0.18, now, 0.05
        );
        try { this.lfoGainDelay.connect(this.delay.delayTime); } catch (e) {}
        break;
      case 'delayTime':
        this.delay.delayTime.setTargetAtTime(value, now, 0.05);
        break;
      case 'feedback':
        this.delayFeedback.gain.setTargetAtTime(value, now, 0.03);
        break;
      case 'delayMix':
        this.delayMix.gain.setTargetAtTime(value, now, 0.03);
        this.dryGain.gain.setTargetAtTime(1 - value * 0.6, now, 0.03);
        break;
      case 'drive':
        this.drive.curve = this.makeDriveCurve(value);
        break;
      case 'fold':
        this.folder.curve = this.makeFoldCurve(value);
        break;
      case 'crush':
        this.crusher.curve = this.makeCrushCurve(value);
        break;
      case 'noiseAmt':
        this.noiseMix.gain.setTargetAtTime(value * 0.55, now, 0.03);
        break;
      case 'reverb':
        this.reverbGain.gain.setTargetAtTime(value * 0.7, now, 0.05);
        break;
      case 'wave':
        if (this.osc && value !== 'noise') this.osc.type = value;
        break;
      case 'detune':
        if (this.osc) this.osc.detune.setTargetAtTime(value, now, 0.02);
        break;
      case 'octave':
        if (this.isGated) this.setPitch(this.currentNote, false);
        break;
      case 'glide':
        this.glideTime = value;
        break;
    }
  }

  modulate(param, amount, time = 0.12) {
    if (!this.isOn) return;
    const now = this.ctx.currentTime;
    switch (param) {
      case 'cutoff':
        this.filter.frequency.setTargetAtTime(
          Math.max(40, Math.min(12000, this.params.cutoff + amount)), now, time
        );
        break;
      case 'resonance':
        this.filter.Q.setTargetAtTime(
          Math.max(0, Math.min(28, this.params.resonance + amount)), now, time
        );
        break;
      case 'lfoRate':
        this.lfo.frequency.setTargetAtTime(
          Math.max(0.05, Math.min(35, this.params.lfoRate + amount)), now, time
        );
        break;
      case 'delayTime':
        this.delay.delayTime.setTargetAtTime(
          Math.max(0.01, Math.min(1.3, this.params.delayTime + amount)), now, time
        );
        break;
      case 'feedback':
        this.delayFeedback.gain.setTargetAtTime(
          Math.max(0, Math.min(0.93, this.params.feedback + amount)), now, time
        );
        break;
      case 'fold':
        this.setParam('fold', Math.max(0, Math.min(1, this.params.fold + amount)));
        break;
    }
  }

  applyPreset(p) {
    Object.keys(p).forEach(k => {
      if (this.params.hasOwnProperty(k)) this.setParam(k, p[k]);
    });
  }

  getAnalyserData() {
    if (!this.analyser) return null;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(data);
    return data;
  }

  async resume() {
    if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
  }
}

window.NoiseJammerSynth = NoiseJammerSynth;
