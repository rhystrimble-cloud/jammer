/**
 * Noise Jammer – UI, multi-touch, sequencer, presets, auto-jam, MIDI
 */

(() => {
  const synth = new NoiseJammerSynth();
  let audioReady = false;

  const powerBtn = document.getElementById('powerBtn');
  const statusText = document.getElementById('statusText');
  const midiDot = document.getElementById('midiDot');
  const scopeCanvas = document.getElementById('scope');
  const scopeCtx = scopeCanvas.getContext('2d');
  const ribbon = document.getElementById('ribbon');
  const ribbonPos = document.getElementById('ribbonPos');
  const keyboardEl = document.getElementById('keyboard');
  const sequencerEl = document.getElementById('sequencer');
  const jamBtn = document.getElementById('jamBtn');
  const jamStatus = document.getElementById('jamStatus');

  const STEPS = 8;
  let seqSteps = Array(STEPS).fill(null).map(() => ({ on: false, note: 60 }));
  let seqPlaying = false;
  let seqIndex = 0;
  let seqTimer = null;
  let currentBpm = 128;

  let jamActive = false;
  let jamInterval = null;
  let jamNoteTimer = null;

  const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

  const PRESETS = {
    bass: {
      wave: 'sawtooth', octave: -1, detune: 0, glide: 0.08,
      cutoff: 480, resonance: 9, envToCut: 0.55, lfoToCut: 0.1,
      lfoRate: 0.4, lfoDepth: 0.2, lfoWave: 'sine', lfoToPitch: 0.02,
      attack: 0.01, release: 0.35, volume: 0.8, drive: 0.45,
      delayTime: 0.12, feedback: 0.2, delayMix: 0.12, lfoToDelay: 0.05,
      fold: 0.1, crush: 0.05, noiseAmt: 0.08, reverb: 0.08
    },
    lead: {
      wave: 'square', octave: 1, detune: 6, glide: 0.03,
      cutoff: 3200, resonance: 6, envToCut: 0.4, lfoToCut: 0.3,
      lfoRate: 5.5, lfoDepth: 0.4, lfoWave: 'triangle', lfoToPitch: 0.18,
      attack: 0.005, release: 0.22, volume: 0.7, drive: 0.3,
      delayTime: 0.28, feedback: 0.35, delayMix: 0.28, lfoToDelay: 0.15,
      fold: 0.2, crush: 0.08, noiseAmt: 0.12, reverb: 0.2
    },
    drone: {
      wave: 'sawtooth', octave: 0, detune: 12, glide: 0.4,
      cutoff: 900, resonance: 12, envToCut: 0.15, lfoToCut: 0.45,
      lfoRate: 0.15, lfoDepth: 0.55, lfoWave: 'sine', lfoToPitch: 0.08,
      attack: 0.8, release: 1.8, volume: 0.65, drive: 0.25,
      delayTime: 0.55, feedback: 0.78, delayMix: 0.55, lfoToDelay: 0.35,
      fold: 0.25, crush: 0.15, noiseAmt: 0.35, reverb: 0.45
    },
    chaos: {
      wave: 'noise', octave: 0, detune: 0, glide: 0.01,
      cutoff: 1800, resonance: 18, envToCut: 0.6, lfoToCut: 0.7,
      lfoRate: 11, lfoDepth: 0.8, lfoWave: 'square', lfoToPitch: 0.4,
      attack: 0.001, release: 0.15, volume: 0.68, drive: 0.7,
      delayTime: 0.09, feedback: 0.88, delayMix: 0.5, lfoToDelay: 0.6,
      fold: 0.7, crush: 0.55, noiseAmt: 0.85, reverb: 0.25
    },
    pluck: {
      wave: 'triangle', octave: 0, detune: 0, glide: 0.01,
      cutoff: 4500, resonance: 3, envToCut: 0.7, lfoToCut: 0.05,
      lfoRate: 2, lfoDepth: 0.15, lfoWave: 'sine', lfoToPitch: 0.02,
      attack: 0.001, release: 0.18, volume: 0.75, drive: 0.15,
      delayTime: 0.18, feedback: 0.25, delayMix: 0.2, lfoToDelay: 0.05,
      fold: 0.05, crush: 0.02, noiseAmt: 0.05, reverb: 0.12
    },
    acid: {
      wave: 'sawtooth', octave: 0, detune: 0, glide: 0.12,
      cutoff: 600, resonance: 16, envToCut: 0.85, lfoToCut: 0.2,
      lfoRate: 0.3, lfoDepth: 0.25, lfoWave: 'sine', lfoToPitch: 0.05,
      attack: 0.005, release: 0.2, volume: 0.78, drive: 0.4,
      delayTime: 0.15, feedback: 0.3, delayMix: 0.18, lfoToDelay: 0.1,
      fold: 0.18, crush: 0.12, noiseAmt: 0.1, reverb: 0.1
    }
  };

  powerBtn.addEventListener('click', async () => {
    if (!audioReady) {
      await synth.init();
      audioReady = true;
      powerBtn.classList.add('on');
      statusText.textContent = 'ON';
      statusText.classList.add('on');
      startScope();
      initMIDI();
      setTimeout(() => {
        synth.noteOn(48, 0.35);
        setTimeout(() => synth.noteOff(), 350);
      }, 80);
    } else {
      await synth.resume();
    }
  });

  function resizeScope() {
    const rect = scopeCanvas.parentElement.getBoundingClientRect();
    scopeCanvas.width = rect.width * devicePixelRatio;
    scopeCanvas.height = rect.height * devicePixelRatio;
    scopeCtx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }
  window.addEventListener('resize', resizeScope);
  resizeScope();

  function startScope() {
    function draw() {
      requestAnimationFrame(draw);
      const data = synth.getAnalyserData();
      if (!data) return;
      const w = scopeCanvas.width / devicePixelRatio;
      const h = scopeCanvas.height / devicePixelRatio;
      scopeCtx.fillStyle = '#05000a';
      scopeCtx.fillRect(0, 0, w, h);
      scopeCtx.lineWidth = 1.6;
      scopeCtx.strokeStyle = '#ff2d95';
      scopeCtx.shadowColor = '#ff2d95';
      scopeCtx.shadowBlur = 6;
      scopeCtx.beginPath();
      const slice = w / data.length;
      let x = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] / 128.0;
        const y = (v * h) / 2;
        if (i === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
        x += slice;
      }
      scopeCtx.stroke();
      scopeCtx.shadowBlur = 0;
    }
    draw();
  }

  // Multi-touch ribbon with Pointer Events
  let ribbonPointerId = null;

  function ribbonNoteFromX(clientX) {
    const rect = ribbon.getBoundingClientRect();
    let t = (clientX - rect.left) / rect.width;
    t = Math.max(0, Math.min(1, t));
    return 48 + t * 24;
  }

  function updateRibbonUI(clientX) {
    const rect = ribbon.getBoundingClientRect();
    let t = (clientX - rect.left) / rect.width;
    t = Math.max(0, Math.min(1, t));
    ribbonPos.style.left = (t * 100) + '%';
    ribbonPos.classList.add('active');
  }

  ribbon.addEventListener('pointerdown', (e) => {
    if (!audioReady) return;
    e.preventDefault();
    ribbon.setPointerCapture(e.pointerId);
    ribbonPointerId = e.pointerId;
    const note = ribbonNoteFromX(e.clientX);
    updateRibbonUI(e.clientX);
    synth.noteOn(note, 0.88);
    synth.setPitch(note, false);
  });

  ribbon.addEventListener('pointermove', (e) => {
    if (ribbonPointerId !== e.pointerId || !audioReady) return;
    e.preventDefault();
    const note = ribbonNoteFromX(e.clientX);
    updateRibbonUI(e.clientX);
    synth.setPitch(note, true);
  });

  function endRibbon(e) {
    if (ribbonPointerId !== e.pointerId) return;
    ribbonPointerId = null;
    ribbonPos.classList.remove('active');
    synth.noteOff();
  }
  ribbon.addEventListener('pointerup', endRibbon);
  ribbon.addEventListener('pointercancel', endRibbon);

  function buildKeyboard() {
    keyboardEl.innerHTML = '';
    const whiteMidis = [60, 62, 64, 65, 67, 69, 71, 72];
    whiteMidis.forEach(m => {
      const key = document.createElement('div');
      key.className = 'key';
      key.dataset.midi = m;
      attachKeyEvents(key, m);
      keyboardEl.appendChild(key);
    });
    const blacks = [
      { m: 61, left: 9.5 }, { m: 63, left: 22 },
      { m: 66, left: 46.5 }, { m: 68, left: 59 }, { m: 70, left: 71.5 }
    ];
    blacks.forEach(b => {
      const key = document.createElement('div');
      key.className = 'key black';
      key.dataset.midi = b.m;
      key.style.left = b.left + '%';
      attachKeyEvents(key, b.m);
      keyboardEl.appendChild(key);
    });
  }

  function attachKeyEvents(el, midi) {
    const down = (e) => {
      e.preventDefault();
      if (!audioReady) return;
      el.classList.add('active');
      synth.noteOn(midi, 0.9);
    };
    const up = () => {
      el.classList.remove('active');
      synth.noteOff();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }
  buildKeyboard();

  function bindSlider(id, param, formatter) {
    const el = document.getElementById(id);
    const valEl = document.getElementById(id + 'Val');
    if (!el) return;
    const update = () => {
      let v = parseFloat(el.value);
      if (param === 'octave') v = parseInt(el.value, 10);
      synth.setParam(param, v);
      if (valEl) valEl.textContent = formatter ? formatter(v) : v.toFixed(2);
    };
    el.addEventListener('input', update);
    update();
  }

  bindSlider('octave', 'octave', v => (v > 0 ? '+' : '') + v);
  bindSlider('detune', 'detune', v => v.toFixed(0));
  bindSlider('glide', 'glide', v => v.toFixed(2));
  bindSlider('cutoff', 'cutoff', v => (v >= 1000 ? (v/1000).toFixed(1)+'k' : v.toFixed(0)));
  bindSlider('resonance', 'resonance', v => v.toFixed(1));
  bindSlider('envToCut', 'envToCut', v => v.toFixed(2));
  bindSlider('lfoToCut', 'lfoToCut', v => v.toFixed(2));
  bindSlider('lfoRate', 'lfoRate', v => v.toFixed(1));
  bindSlider('lfoDepth', 'lfoDepth', v => v.toFixed(2));
  bindSlider('lfoToPitch', 'lfoToPitch', v => v.toFixed(2));
  bindSlider('attack', 'attack', v => v.toFixed(3));
  bindSlider('release', 'release', v => v.toFixed(2));
  bindSlider('volume', 'volume', v => v.toFixed(2));
  bindSlider('drive', 'drive', v => v.toFixed(2));
  bindSlider('delayTime', 'delayTime', v => v.toFixed(2));
  bindSlider('feedback', 'feedback', v => v.toFixed(2));
  bindSlider('delayMix', 'delayMix', v => v.toFixed(2));
  bindSlider('lfoToDelay', 'lfoToDelay', v => v.toFixed(2));
  bindSlider('fold', 'fold', v => v.toFixed(2));
  bindSlider('crush', 'crush', v => v.toFixed(2));
  bindSlider('noiseAmt', 'noiseAmt', v => v.toFixed(2));
  bindSlider('reverb', 'reverb', v => v.toFixed(2));

  document.getElementById('waveSelect').addEventListener('change', e => synth.setParam('wave', e.target.value));
  document.getElementById('lfoWave').addEventListener('change', e => synth.setParam('lfoWave', e.target.value));

  function syncUIFromParams() {
    const p = synth.params;
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
      const valEl = document.getElementById(id + 'Val');
      if (valEl) {
        if (id === 'cutoff') valEl.textContent = val >= 1000 ? (val/1000).toFixed(1)+'k' : val.toFixed(0);
        else if (id === 'octave') valEl.textContent = (val > 0 ? '+' : '') + val;
        else if (typeof val === 'number') valEl.textContent = Number.isInteger(val) ? val : val.toFixed(2);
      }
    };
    ['octave','detune','glide','cutoff','resonance','envToCut','lfoToCut','lfoRate','lfoDepth','lfoToPitch',
     'attack','release','volume','drive','delayTime','feedback','delayMix','lfoToDelay','fold','crush','noiseAmt','reverb'
    ].forEach(k => set(k, p[k]));
    document.getElementById('waveSelect').value = p.wave;
    document.getElementById('lfoWave').value = p.lfoWave;
  }

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.preset;
      const p = PRESETS[name];
      if (!p) return;
      if (!audioReady) powerBtn.click();
      synth.applyPreset(p);
      syncUIFromParams();
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      jamStatus.textContent = 'preset: ' + name.toUpperCase();
    });
  });

  function buildSequencer() {
    sequencerEl.innerHTML = '';
    for (let i = 0; i < STEPS; i++) {
      const step = document.createElement('div');
      step.className = 'step';
      step.dataset.idx = i;
      step.innerHTML = `<span class="note"></span>`;
      let pressTimer = null;
      step.addEventListener('pointerdown', () => {
        pressTimer = setTimeout(() => {
          if (seqSteps[i].on) {
            seqSteps[i].note = ((seqSteps[i].note - 48 + 1) % 24) + 48;
            renderSeq();
          }
          pressTimer = null;
        }, 420);
      });
      step.addEventListener('pointerup', () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          toggleStep(i);
        }
      });
      step.addEventListener('pointerleave', () => { if (pressTimer) clearTimeout(pressTimer); });
      sequencerEl.appendChild(step);
    }
    renderSeq();
  }

  function toggleStep(i) {
    seqSteps[i].on = !seqSteps[i].on;
    if (seqSteps[i].on && seqSteps[i].note === 60) {
      seqSteps[i].note = 48 + Math.floor(Math.random() * 18);
    }
    renderSeq();
  }

  function renderSeq() {
    const steps = sequencerEl.querySelectorAll('.step');
    steps.forEach((el, i) => {
      el.classList.toggle('on', seqSteps[i].on);
      el.classList.toggle('playing', seqPlaying && i === seqIndex);
      el.querySelector('.note').textContent = seqSteps[i].on ? NOTE_NAMES[seqSteps[i].note % 12] : '';
    });
  }

  function seqTick() {
    synth.noteOff();
    if (seqSteps[seqIndex].on) synth.noteOn(seqSteps[seqIndex].note, 0.86);
    renderSeq();
    seqIndex = (seqIndex + 1) % STEPS;
  }

  function startSeq() {
    if (seqPlaying) return;
    seqPlaying = true;
    document.getElementById('seqPlay').classList.add('active');
    document.getElementById('seqPlay').textContent = '■';
    const interval = (60 / currentBpm) * 1000 / 2;
    seqTick();
    seqTimer = setInterval(seqTick, interval);
  }

  function stopSeq() {
    seqPlaying = false;
    clearInterval(seqTimer);
    seqTimer = null;
    synth.noteOff();
    document.getElementById('seqPlay').classList.remove('active');
    document.getElementById('seqPlay').textContent = '▶';
    renderSeq();
  }

  document.getElementById('seqPlay').addEventListener('click', () => {
    if (!audioReady) { powerBtn.click(); return; }
    if (seqPlaying) stopSeq(); else startSeq();
  });
  document.getElementById('seqClear').addEventListener('click', () => {
    seqSteps.forEach(s => s.on = false);
    renderSeq();
  });
  document.getElementById('bpm').addEventListener('change', e => {
    currentBpm = Math.max(40, Math.min(240, parseInt(e.target.value, 10) || 128));
    e.target.value = currentBpm;
    if (seqPlaying) { stopSeq(); startSeq(); }
  });

  buildSequencer();
  [0, 2, 3, 5, 7].forEach((i, idx) => {
    seqSteps[i].on = true;
    seqSteps[i].note = 48 + [0, 3, 5, 7, 10][idx];
  });
  renderSeq();

  const scales = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    pentatonic: [0, 3, 5, 7, 10],
    chromatic: [0,1,2,3,4,5,6,7,8,9,10,11]
  };

  function pickNote(root = 48, scale = 'pentatonic') {
    const deg = scales[scale][Math.floor(Math.random() * scales[scale].length)];
    return root + deg + (Math.random() > 0.65 ? 12 : 0);
  }

  function startJam() {
    if (!audioReady) {
      powerBtn.click();
      setTimeout(startJam, 280);
      return;
    }
    jamActive = true;
    jamBtn.classList.add('active');
    jamBtn.textContent = 'STOP JAM';
    jamStatus.textContent = 'jamming…';

    const useSeq = document.getElementById('jamSeq').checked;
    const useMod = document.getElementById('jamMod').checked;
    const chaos = document.getElementById('jamNoise').checked;

    if (useSeq) {
      seqSteps.forEach(s => {
        s.on = Math.random() > 0.4;
        s.note = pickNote(48 + (Math.random() > 0.5 ? 0 : 12), chaos ? 'chromatic' : 'pentatonic');
      });
      renderSeq();
      if (!seqPlaying) startSeq();
    }

    if (useMod || chaos) {
      jamInterval = setInterval(() => {
        if (!jamActive) return;
        if (useMod) {
          synth.modulate('cutoff', (Math.random() - 0.5) * 2000, 0.7);
          synth.modulate('lfoRate', (Math.random() - 0.5) * 5, 1.0);
          if (Math.random() > 0.55) synth.modulate('resonance', (Math.random() - 0.5) * 7, 0.5);
        }
        if (chaos) {
          synth.modulate('delayTime', (Math.random() - 0.5) * 0.35, 0.35);
          synth.modulate('feedback', (Math.random() - 0.5) * 0.3, 0.4);
          synth.modulate('fold', (Math.random() - 0.5) * 0.25, 0.4);
          if (Math.random() > 0.82) {
            const waves = ['sawtooth', 'square', 'triangle', 'noise'];
            const w = waves[Math.floor(Math.random() * waves.length)];
            document.getElementById('waveSelect').value = w;
            synth.setParam('wave', w);
          }
        }
        if (useSeq && Math.random() > 0.65) {
          const idx = Math.floor(Math.random() * STEPS);
          seqSteps[idx].on = Math.random() > 0.28;
          seqSteps[idx].note = pickNote(48, chaos ? 'chromatic' : 'minor');
          renderSeq();
        }
        jamStatus.textContent = `jam • cut ${Math.round(synth.params.cutoff)} • lfo ${synth.params.lfoRate.toFixed(1)}`;
      }, chaos ? 1100 : 2000);
    }

    if (!useSeq) {
      const playRandom = () => {
        if (!jamActive) return;
        const n = pickNote(45, chaos ? 'chromatic' : 'pentatonic');
        synth.noteOn(n, 0.7 + Math.random() * 0.25);
        const dur = 180 + Math.random() * 550;
        setTimeout(() => {
          synth.noteOff();
          if (jamActive) jamNoteTimer = setTimeout(playRandom, 80 + Math.random() * 380);
        }, dur);
      };
      playRandom();
    }
  }

  function stopJam() {
    jamActive = false;
    jamBtn.classList.remove('active');
    jamBtn.textContent = 'START JAM';
    jamStatus.textContent = 'ready';
    clearInterval(jamInterval);
    clearTimeout(jamNoteTimer);
  }

  jamBtn.addEventListener('click', () => jamActive ? stopJam() : startJam());

  function initMIDI() {
    if (!navigator.requestMIDIAccess) return;
    navigator.requestMIDIAccess({ sysex: false }).then(access => {
      midiDot.classList.add('on');
      for (let input of access.inputs.values()) input.onmidimessage = onMIDI;
      access.onstatechange = () => {
        for (let input of access.inputs.values()) input.onmidimessage = onMIDI;
      };
    }).catch(() => {});
  }

  function onMIDI(msg) {
    const [status, note, vel] = msg.data;
    const cmd = status & 0xf0;
    if (cmd === 0x90 && vel > 0) synth.noteOn(note, vel / 127);
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) synth.noteOff();
  }

  document.body.addEventListener('touchmove', (e) => {
    if (!e.target.closest('.ribbon, .keyboard, .step, .slider, .btn') && e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });

  jamStatus.textContent = 'tap power, then play or jam';
})();
