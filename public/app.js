/**
 * 방구석랩 98 Pro — BandLab-Style DAW UI Controller
 * Unlimited song length, multi-track arrangement, Piano Roll, Drum Machine,
 * Chord Progression Editor, and Guitar Fretboard/Strum/TAB Studio.
 */
(function () {
  'use strict';

  const {
    WebAudioSynthEngine,
    NOTE_NAMES,
    GUITAR_OPEN_MIDI,
    GUITAR_CHORD_SHAPES,
    midiToName,
  } = window.MusicEngine;

  const {
    DRUM_ROWS,
    createEmptyDrumSteps,
    buildPpongDisco,
    buildDawnRock,
    buildArcadeRun,
    buildBlankProject,
    generateAutoSong,
    DRUM_PRESETS,
    CHORD_PRESETS,
  } = window.DAWPresets;

  const TONE_OPTIONS = {
    piano: [
      { value: 'grand', label: '그랜드 피아노' },
      { value: 'ep', label: '일렉 피아노(EP)' },
      { value: 'chiptune', label: '오락실 칩튠' },
      { value: 'karaoke', label: '노래방 신스' },
    ],
    drum: [
      { value: '808', label: '808 힙합킷' },
      { value: 'rock', label: '방구석 록킷' },
      { value: 'ppong', label: '뽕짝 리듬박스' },
    ],
    chord: [
      { value: 'pad', label: '따뜻한 패드' },
      { value: 'brass', label: '브라스 신스' },
      { value: 'organ', label: '레트로 오르간' },
      { value: 'lofi', label: '로파이 건반' },
    ],
    guitar: [
      { value: 'acoustic', label: '클린 통기타' },
      { value: 'rock', label: '오버드라이브 락' },
      { value: 'funk', label: '펑키 쨉기타' },
      { value: 'bass', label: '슬랩 베이스기타' },
    ],
  };

  const TRACK_DEFAULTS = {
    piano: { name: '🎹 추가 피아노', tone: 'grand', color: '#00d9ff' },
    drum: { name: '🥁 추가 드럼', tone: '808', color: '#ff2a85' },
    chord: { name: '🎼 추가 코드', tone: 'pad', color: '#ffe600' },
    guitar: { name: '🎸 추가 기타', tone: 'acoustic', color: '#39ff14' },
  };

  const STRING_NAMES = ['6번줄 E2', '5번줄 A2', '4번줄 D3', '3번줄 G3', '2번줄 B3', '1번줄 e4'];
  const CHORD_PATTERN_LABELS = {
    sustain: '🌊 길게 패드',
    pulse: '💓 4박 쿵짝',
    offbeat: '🕺 엇박 디스코',
    arp: '✨ 아르페지오',
  };

  // Computer keyboard -> Piano MIDI offset (from C of current pianoBaseOctave)
  const KEYBOARD_MAP = {
    KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5,
    KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12,
  };

  const engine = new WebAudioSynthEngine();

  let state = {
    ...buildPpongDisco(),
    metronomeEnabled: false,
    autoExtend: true,
    masterVolume: 0.8,
    selectedTrackId: 'track-piano',
    selectedBar: 0,
    barWidthPx: 118,
    pianoBaseOctave: 4,
    pianoNoteLen: 2,
    guitarSubMode: 'strum', // 'strum' | 'tab'
    guitarSelectedFret: 0,
    activeStepVisual: -1,
  };

  let tapTimes = [];

  // ==================== DOM ELEMENTS ====================
  const el = {
    songTitle: document.getElementById('song-title-input'),
    btnCrt: document.getElementById('btn-crt'),
    btnHelp: document.getElementById('btn-help'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    helpModal: document.getElementById('help-modal'),

    btnRewind: document.getElementById('btn-rewind'),
    btnPlay: document.getElementById('btn-play'),
    btnStop: document.getElementById('btn-stop'),
    btnLoop: document.getElementById('btn-loop'),
    loopStart: document.getElementById('loop-start'),
    loopEnd: document.getElementById('loop-end'),
    btnMetronome: document.getElementById('btn-metronome'),

    lcdPos: document.getElementById('lcd-pos'),
    lcdTime: document.getElementById('lcd-time'),
    bpmInput: document.getElementById('bpm-input'),
    btnBpmDown: document.getElementById('btn-bpm-down'),
    btnBpmUp: document.getElementById('btn-bpm-up'),
    btnTap: document.getElementById('btn-tap'),
    mascot: document.getElementById('mascot'),
    visualizer: document.getElementById('visualizer'),
    masterVolume: document.getElementById('master-volume'),

    demoSelect: document.getElementById('demo-select'),
    btnAutoCompose: document.getElementById('btn-auto-compose'),
    btnQuickSave: document.getElementById('btn-quick-save'),
    btnQuickLoad: document.getElementById('btn-quick-load'),
    btnSaveJson: document.getElementById('btn-save-json'),
    btnLoadJson: document.getElementById('btn-load-json'),
    fileLoadInput: document.getElementById('file-load-input'),
    btnExportWav: document.getElementById('btn-export-wav'),

    totalBarsBadge: document.getElementById('total-bars-badge'),
    btnAdd4Bars: document.getElementById('btn-add-4-bars'),
    btnAdd16Bars: document.getElementById('btn-add-16-bars'),
    btnAutoExtend: document.getElementById('btn-auto-extend'),
    jumpBarInput: document.getElementById('jump-bar-input'),
    btnJumpBar: document.getElementById('btn-jump-bar'),
    btnZoomOut: document.getElementById('btn-zoom-out'),
    btnZoomIn: document.getElementById('btn-zoom-in'),

    selectedBarLabel: document.getElementById('selected-bar-label'),
    btnPrevBar: document.getElementById('btn-prev-bar'),
    btnNextBar: document.getElementById('btn-next-bar'),
    btnCopyNext: document.getElementById('btn-copy-next'),
    btnFillAll: document.getElementById('btn-fill-all'),
    btnClearBar: document.getElementById('btn-clear-bar'),

    addTrackType: document.getElementById('add-track-type'),
    btnAddTrack: document.getElementById('btn-add-track'),
    trackHeadersList: document.getElementById('track-headers-list'),
    timelineScroll: document.getElementById('timeline-scroll'),
    timelineCanvas: document.getElementById('timeline-canvas'),
    timelineRuler: document.getElementById('timeline-ruler'),
    timelineLanes: document.getElementById('timeline-lanes'),
    playhead: document.getElementById('playhead'),

    editorTabs: Array.from(document.querySelectorAll('.editor-tab')),
    editorTrackInfo: document.getElementById('editor-track-info'),
    editorBodies: {
      piano: document.getElementById('editor-piano'),
      drum: document.getElementById('editor-drum'),
      chord: document.getElementById('editor-chord'),
      guitar: document.getElementById('editor-guitar'),
    },

    // Piano
    pianoOctDown: document.getElementById('piano-oct-down'),
    pianoOctUp: document.getElementById('piano-oct-up'),
    pianoOctLabel: document.getElementById('piano-oct-label'),
    pianoLenBtns: Array.from(document.querySelectorAll('.piano-len-btn')),
    pianoDemoMelody: document.getElementById('piano-demo-melody'),
    pianoRollGrid: document.getElementById('piano-roll-grid'),

    // Drum
    drumPresetBtns: Array.from(document.querySelectorAll('.drum-preset-btn')),
    drumGrid: document.getElementById('drum-grid'),

    // Chord
    chordRootSelect: document.getElementById('chord-root-select'),
    chordTypeSelect: document.getElementById('chord-type-select'),
    chordPatternSelect: document.getElementById('chord-pattern-select'),
    btnAuditionChord: document.getElementById('btn-audition-chord'),
    chordProgBtns: Array.from(document.querySelectorAll('.chord-prog-btn')),
    chordSlotsWrap: document.getElementById('chord-slots-wrap'),

    // Guitar
    guitarModeStrum: document.getElementById('guitar-mode-strum'),
    guitarModeTab: document.getElementById('guitar-mode-tab'),
    guitarStrumControls: document.getElementById('guitar-strum-controls'),
    guitarTabControls: document.getElementById('guitar-tab-controls'),
    guitarChordSelect: document.getElementById('guitar-chord-select'),
    guitarDirSelect: document.getElementById('guitar-dir-select'),
    btnGuitarStrumTest: document.getElementById('btn-guitar-strum-test'),
    btnGuitarGogo: document.getElementById('btn-guitar-gogo'),
    guitarFretBadge: document.getElementById('guitar-fret-badge'),
    guitarFretboard: document.getElementById('guitar-fretboard'),
    guitarStrumGrid: document.getElementById('guitar-strum-grid'),
    guitarTabGrid: document.getElementById('guitar-tab-grid'),

    statusMsg: document.getElementById('status-msg'),
  };

  function setStatus(msg) {
    el.statusMsg.textContent = msg;
  }

  function getSelectedTrack() {
    let track = state.tracks.find((t) => t.id === state.selectedTrackId);
    if (!track && state.tracks.length > 0) {
      track = state.tracks[0];
      state.selectedTrackId = track.id;
    }
    return track;
  }

  function ensureBarData(track, barIndex) {
    if (!track.bars[barIndex]) {
      if (track.type === 'piano') track.bars[barIndex] = { notes: [] };
      else if (track.type === 'drum') track.bars[barIndex] = { steps: createEmptyDrumSteps() };
      else if (track.type === 'chord') track.bars[barIndex] = { chords: [] };
      else if (track.type === 'guitar') track.bars[barIndex] = { strums: [], tabs: [] };
    }
    return track.bars[barIndex];
  }

  function extendBars(count) {
    state.totalBars += count;
    el.loopEnd.max = String(state.totalBars);
    el.jumpBarInput.max = String(state.totalBars);
    updateTopDisplays();
    renderTimeline();
    setStatus(`∞ 노래 길이가 ${state.totalBars}마디로 확장되었습니다! (제한 없음)`);
  }

  // ==================== ENGINE BINDING ====================
  engine.getState = () => state;
  engine.onAutoExtend = (count) => {
    extendBars(count);
  };
  engine.onStepVisual = (globalStep) => {
    state.activeStepVisual = globalStep;
    const barIdx = Math.floor(globalStep / 16);
    const stepInBar = globalStep % 16;
    const beat = Math.floor(stepInBar / 4) + 1;
    const sub = (stepInBar % 4) + 1;

    el.lcdPos.textContent = `BAR ${String(barIdx + 1).padStart(3, '0')} : ${beat} : ${sub}`;

    const secPerStep = 60 / state.bpm / 4;
    const totalSec = globalStep * secPerStep;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
    el.lcdTime.textContent = `${String(mins).padStart(2, '0')}:${secs} | 총 ${state.totalBars}마디 (∞)`;

    // Move playhead
    const x = (globalStep / 16) * state.barWidthPx;
    el.playhead.style.left = `${x}px`;

    // Auto-scroll timeline gently if playhead goes out of view
    if (engine.isPlaying) {
      const viewLeft = el.timelineScroll.scrollLeft;
      const viewRight = viewLeft + el.timelineScroll.clientWidth;
      if (x > viewRight - 40 || x < viewLeft) {
        el.timelineScroll.scrollLeft = Math.max(0, x - 120);
      }
    }

    // Bounce mascot on quarter-note beats!
    if (stepInBar % 4 === 0 && engine.isPlaying) {
      el.mascot.classList.remove('bounce', 'bounce-alt');
      el.mascot.classList.add(beat % 2 === 1 ? 'bounce' : 'bounce-alt');
      setTimeout(() => el.mascot.classList.remove('bounce', 'bounce-alt'), 120);
    }

    // Highlight active step inside bottom editor if viewing the currently playing bar
    highlightEditorStep(barIdx === state.selectedBar ? stepInBar : -1);
  };

  function highlightEditorStep(stepInBar) {
    document.querySelectorAll('.step-playing').forEach((n) => n.classList.remove('step-playing'));
    if (stepInBar < 0) return;

    const track = getSelectedTrack();
    if (!track) return;
    if (track.type === 'piano') {
      el.pianoRollGrid.querySelectorAll(`.pr-cell[data-step="${stepInBar}"]`).forEach((c) => c.classList.add('step-playing'));
    } else if (track.type === 'drum') {
      el.drumGrid.querySelectorAll(`.drum-step[data-step="${stepInBar}"]`).forEach((c) => c.classList.add('step-playing'));
    } else if (track.type === 'chord') {
      const beatIdx = Math.floor(stepInBar / 4);
      const slot = el.chordSlotsWrap.querySelector(`.chord-slot[data-beat="${beatIdx}"]`);
      if (slot) slot.classList.add('step-playing');
    } else if (track.type === 'guitar') {
      const strum = el.guitarStrumGrid.querySelector(`.strum-step[data-step="${stepInBar}"]`);
      if (strum) strum.classList.add('step-playing');
      el.guitarTabGrid.querySelectorAll(`.tab-cell[data-step="${stepInBar}"]`).forEach((c) => c.classList.add('step-playing'));
    }
  }

  // ==================== VISUALIZER & VU METERS LOOP ====================
  function startVisualizerLoop() {
    const canvas = el.visualizer;
    const ctx2d = canvas.getContext('2d');
    const freqData = new Uint8Array(128);

    function draw() {
      requestAnimationFrame(draw);
      engine.decayMeters();

      // Update mini track VU bars
      for (const track of state.tracks) {
        const fill = document.getElementById(`vu-${track.id}`);
        if (fill) {
          const pct = Math.round((engine.trackMeters[track.id] || 0) * 100);
          fill.style.width = `${pct}%`;
        }
      }

      ctx2d.fillStyle = '#05060c';
      ctx2d.fillRect(0, 0, canvas.width, canvas.height);

      if (engine.analyser) {
        engine.analyser.getByteFrequencyData(freqData);
        const bars = 24;
        const barW = canvas.width / bars;
        for (let i = 0; i < bars; i++) {
          const v = freqData[i * 2] / 255;
          const h = Math.max(2, v * (canvas.height - 4));
          ctx2d.fillStyle = v > 0.7 ? '#ff2a85' : v > 0.4 ? '#ffe600' : '#39ff14';
          ctx2d.fillRect(i * barW + 1, canvas.height - h, barW - 2, h);
        }
      } else {
        // Idle retro baseline
        ctx2d.fillStyle = '#1f4d2e';
        ctx2d.fillRect(0, canvas.height - 3, canvas.width, 2);
      }
    }
    draw();
  }

  // ==================== TOP DISPLAYS ====================
  function updateTopDisplays() {
    el.songTitle.value = state.title;
    el.bpmInput.value = state.bpm;
    el.loopStart.value = state.loopStartBar;
    el.loopEnd.value = state.loopEndBar;
    el.btnLoop.classList.toggle('active', state.loopEnabled);
    el.btnMetronome.classList.toggle('active', state.metronomeEnabled);
    el.btnAutoExtend.classList.toggle('active', state.autoExtend);
    el.btnAutoExtend.textContent = `⚡ 자동확장: ${state.autoExtend ? 'ON' : 'OFF'}`;
    el.totalBarsBadge.textContent = `현재 ${state.totalBars}마디`;
    el.selectedBarLabel.textContent = `편집 중: ${state.selectedBar + 1}마디`;
    el.jumpBarInput.value = state.selectedBar + 1;
    const curTimePrefix = (el.lcdTime.textContent || '00:00.0').split('|')[0].trim();
    el.lcdTime.textContent = `${curTimePrefix} | 총 ${state.totalBars}마디 (∞)`;

    const track = getSelectedTrack();
    if (track) {
      el.editorTrackInfo.textContent = `트랙: ${track.name} • ${state.selectedBar + 1}마디`;
    }
  }

  // ==================== TRACK HEADERS RENDER ====================
  function renderTrackHeaders() {
    el.trackHeadersList.innerHTML = '';

    for (const track of state.tracks) {
      const header = document.createElement('div');
      header.className = `track-header ${track.id === state.selectedTrackId ? 'selected' : ''}`;
      header.style.borderLeftColor = track.color;

      // Row 1: name + M / S / delete
      const row1 = document.createElement('div');
      row1.className = 'track-header-row1';

      const nameInput = document.createElement('input');
      nameInput.className = 'track-name-input';
      nameInput.value = track.name;
      nameInput.addEventListener('click', (e) => e.stopPropagation());
      nameInput.addEventListener('input', (e) => {
        track.name = e.target.value;
        updateTopDisplays();
      });

      const msBtns = document.createElement('div');
      msBtns.className = 'track-ms-btns';

      const mBtn = document.createElement('button');
      mBtn.className = `ms-btn ${track.muted ? 'mute-on' : ''}`;
      mBtn.textContent = 'M';
      mBtn.title = '음소거 (Mute)';
      mBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        track.muted = !track.muted;
        renderTrackHeaders();
      });

      const sBtn = document.createElement('button');
      sBtn.className = `ms-btn ${track.solo ? 'solo-on' : ''}`;
      sBtn.textContent = 'S';
      sBtn.title = '솔로 (Solo)';
      sBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        track.solo = !track.solo;
        renderTrackHeaders();
      });

      msBtns.append(mBtn, sBtn);

      if (state.tracks.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.className = 'ms-btn del-btn';
        delBtn.textContent = '✕';
        delBtn.title = '트랙 삭제';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.tracks = state.tracks.filter((t) => t.id !== track.id);
          if (state.selectedTrackId === track.id) {
            state.selectedTrackId = state.tracks[0]?.id || '';
          }
          renderAll();
        });
        msBtns.appendChild(delBtn);
      }

      row1.append(nameInput, msBtns);

      // Row 2: tone selector + vol + pan
      const row2 = document.createElement('div');
      row2.className = 'track-header-row2';

      const toneSel = document.createElement('select');
      toneSel.className = 'track-tone-select';
      (TONE_OPTIONS[track.type] || []).forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (opt.value === track.tone) o.selected = true;
        toneSel.appendChild(o);
      });
      toneSel.addEventListener('click', (e) => e.stopPropagation());
      toneSel.addEventListener('change', (e) => {
        track.tone = e.target.value;
        setStatus(`${track.name} 음색을 [${e.target.selectedOptions[0].text}]로 변경했습니다.`);
      });

      const sliders = document.createElement('div');
      sliders.className = 'track-sliders';

      const vol = document.createElement('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '1';
      vol.step = '0.02';
      vol.value = String(track.volume);
      vol.title = '트랙 볼륨';
      vol.addEventListener('click', (e) => e.stopPropagation());
      vol.addEventListener('input', (e) => {
        track.volume = Number(e.target.value);
      });

      const pan = document.createElement('input');
      pan.type = 'range';
      pan.min = '-1';
      pan.max = '1';
      pan.step = '0.05';
      pan.value = String(track.pan);
      pan.title = '좌우 패닝 (Pan)';
      pan.addEventListener('click', (e) => e.stopPropagation());
      pan.addEventListener('input', (e) => {
        track.pan = Number(e.target.value);
      });

      sliders.append('V', vol, 'P', pan);
      row2.append(toneSel, sliders);

      // Mini VU meter
      const vu = document.createElement('div');
      vu.className = 'track-vu-bar';
      const vuFill = document.createElement('div');
      vuFill.className = 'track-vu-fill';
      vuFill.id = `vu-${track.id}`;
      vu.appendChild(vuFill);

      header.append(row1, row2, vu);
      header.addEventListener('click', () => {
        state.selectedTrackId = track.id;
        renderAll();
      });

      el.trackHeadersList.appendChild(header);
    }
  }

  // ==================== TIMELINE RENDER ====================
  function getBarSummary(track, barData) {
    if (!barData) return { hasData: false, label: '', levels: [] };
    if (track.type === 'piano') {
      const notes = barData.notes || [];
      if (!notes.length) return { hasData: false, label: '', levels: [] };
      const levels = new Array(16).fill(0);
      notes.forEach((n) => {
        levels[n.step] = Math.max(levels[n.step], Math.min(100, ((n.midi - 48) / 36) * 100));
      });
      return { hasData: true, label: `🎹 ${notes.length}음`, levels };
    }
    if (track.type === 'drum') {
      const steps = barData.steps;
      if (!steps) return { hasData: false, label: '', levels: [] };
      const levels = new Array(16).fill(0);
      let hits = 0;
      for (const arr of Object.values(steps)) {
        arr.forEach((v, i) => {
          if (v) {
            hits++;
            levels[i] = Math.min(100, levels[i] + 30);
          }
        });
      }
      return { hasData: hits > 0, label: `🥁 ${hits}타`, levels };
    }
    if (track.type === 'chord') {
      const chords = barData.chords || [];
      if (!chords.length) return { hasData: false, label: '', levels: [] };
      const names = chords.map((c) => `${NOTE_NAMES[c.root]}${c.type === 'Maj' ? '' : c.type}`).join(' ');
      const levels = new Array(16).fill(45);
      return { hasData: true, label: `🎼 ${names}`, levels };
    }
    if (track.type === 'guitar') {
      const strums = barData.strums || [];
      const tabs = barData.tabs || [];
      if (!strums.length && !tabs.length) return { hasData: false, label: '', levels: [] };
      const levels = new Array(16).fill(0);
      strums.forEach((s) => (levels[s.step] = 85));
      tabs.forEach((t) => (levels[t.step] = Math.max(levels[t.step], 55)));
      const label = strums.length ? `🎸 ${strums[0].chord} (${strums.length + tabs.length})` : `🎸 TAB (${tabs.length})`;
      return { hasData: true, label, levels };
    }
    return { hasData: false, label: '', levels: [] };
  }

  function renderTimeline() {
    const totalWidth = state.totalBars * state.barWidthPx + 96;
    el.timelineCanvas.style.width = `${totalWidth}px`;

    // Ruler
    el.timelineRuler.innerHTML = '';
    for (let b = 0; b < state.totalBars; b++) {
      const r = document.createElement('div');
      const inLoop = state.loopEnabled && b + 1 >= state.loopStartBar && b + 1 <= state.loopEndBar;
      r.className = `ruler-bar ${inLoop ? 'in-loop' : ''} ${b === state.selectedBar ? 'selected-bar' : ''}`;
      r.style.width = `${state.barWidthPx}px`;
      r.textContent = `${b + 1}마디`;
      r.title = `${b + 1}마디로 재생 헤드 이동`;
      r.addEventListener('click', () => {
        state.selectedBar = b;
        engine.seek(b * 16);
        renderAll();
      });
      el.timelineRuler.appendChild(r);
    }

    // End-cap infinite extend button right inside the ruler!
    const extBtn = document.createElement('button');
    extBtn.className = 'ruler-extend-btn';
    extBtn.textContent = '+4 마디 ∞';
    extBtn.title = '마디를 무한히 추가합니다';
    extBtn.addEventListener('click', () => extendBars(4));
    el.timelineRuler.appendChild(extBtn);

    // Lanes
    el.timelineLanes.innerHTML = '';
    for (const track of state.tracks) {
      const lane = document.createElement('div');
      lane.className = 'timeline-lane';

      for (let b = 0; b < state.totalBars; b++) {
        const clip = document.createElement('div');
        const isSelected = track.id === state.selectedTrackId && b === state.selectedBar;
        clip.className = `timeline-clip ${isSelected ? 'selected' : ''}`;
        clip.style.width = `${state.barWidthPx}px`;

        const summary = getBarSummary(track, track.bars[b]);
        const block = document.createElement('div');
        if (summary.hasData) {
          block.className = 'clip-block';
          block.style.background = track.color;
          const lbl = document.createElement('div');
          lbl.className = 'clip-label';
          lbl.textContent = summary.label;

          const barsWrap = document.createElement('div');
          barsWrap.className = 'clip-preview-bars';
          summary.levels.forEach((lv) => {
            const d = document.createElement('div');
            d.className = 'clip-mini-dot';
            d.style.height = `${Math.max(4, lv)}%`;
            barsWrap.appendChild(d);
          });

          block.append(lbl, barsWrap);
        } else {
          block.className = 'clip-block empty';
          block.textContent = '+';
        }

        clip.appendChild(block);
        clip.addEventListener('click', () => {
          state.selectedTrackId = track.id;
          state.selectedBar = b;
          renderAll();
        });

        lane.appendChild(clip);
      }

      el.timelineLanes.appendChild(lane);
    }
  }

  // ==================== EDITOR RENDERING ====================
  function renderActiveEditor() {
    const track = getSelectedTrack();
    if (!track) return;

    // Sync active tab
    el.editorTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.type === track.type);
    });
    Object.entries(el.editorBodies).forEach(([type, node]) => {
      node.classList.toggle('active', type === track.type);
    });

    if (track.type === 'piano') renderPianoEditor(track);
    else if (track.type === 'drum') renderDrumEditor(track);
    else if (track.type === 'chord') renderChordEditor(track);
    else if (track.type === 'guitar') renderGuitarEditor(track);
  }

  // --- 1. PIANO ROLL EDITOR (Full 7 Octaves: C1 ~ B7, 84 Keys!) ---
  let pianoHasInitialScroll = false;

  function renderPianoEditor(track) {
    const barData = ensureBarData(track, state.selectedBar);
    const prevScrollTop = el.pianoRollGrid.scrollTop;
    const startMidi = 24; // C1
    const endMidi = 107; // B7 (7 full octaves = 84 keys!)
    el.pianoOctLabel.textContent = `전체 7옥타브 (C1~B7) | 키보드: C${state.pianoBaseOctave}`;

    el.pianoRollGrid.innerHTML = '';
    const blackSemis = new Set([1, 3, 6, 8, 10]);

    for (let midi = endMidi; midi >= startMidi; midi--) {
      const isBlack = blackSemis.has(midi % 12);
      const row = document.createElement('div');
      row.className = `pr-row ${isBlack ? 'black-row' : ''}`;

      const key = document.createElement('div');
      key.className = `pr-key ${isBlack ? 'black-key' : 'white-key'}`;
      key.dataset.midi = String(midi);
      key.textContent = midiToName(midi);
      key.addEventListener('mousedown', () => {
        engine.playPiano(midi, null, 0.4, {
          trackId: track.id,
          tone: track.tone,
          volume: track.volume,
          pan: track.pan,
        });
      });

      const stepsDiv = document.createElement('div');
      stepsDiv.className = 'pr-steps';

      for (let st = 0; st < 16; st++) {
        const cell = document.createElement('div');
        const hasNote = barData.notes.some((n) => n.midi === midi && st >= n.step && st < n.step + (n.len || 1));
        cell.className = `pr-cell ${hasNote ? 'has-note' : ''}`;
        cell.dataset.step = String(st);

        cell.addEventListener('click', () => {
          const existingIdx = barData.notes.findIndex((n) => n.midi === midi && st >= n.step && st < n.step + (n.len || 1));
          if (existingIdx >= 0) {
            barData.notes.splice(existingIdx, 1);
          } else {
            barData.notes.push({ step: st, midi, len: state.pianoNoteLen, vel: 0.85 });
            engine.playPiano(midi, null, 0.3, {
              trackId: track.id,
              tone: track.tone,
              volume: track.volume,
              pan: track.pan,
            });
          }
          renderTimeline();
          renderPianoEditor(track);
        });

        stepsDiv.appendChild(cell);
      }

      row.append(key, stepsDiv);
      el.pianoRollGrid.appendChild(row);
    }

    if (!pianoHasInitialScroll || state.pianoShouldScroll) {
      // Center around the top of the selected keyboard octave (20px per row)
      const targetMidi = (state.pianoBaseOctave + 1) * 12 + 12;
      const rowIndexFromTop = Math.max(0, endMidi - targetMidi);
      el.pianoRollGrid.scrollTop = Math.max(0, rowIndexFromTop * 20 - 20);
      pianoHasInitialScroll = true;
      state.pianoShouldScroll = false;
    } else {
      el.pianoRollGrid.scrollTop = prevScrollTop;
    }
  }

  // --- 2. DRUM MACHINE EDITOR ---
  function renderDrumEditor(track) {
    const barData = ensureBarData(track, state.selectedBar);
    el.drumGrid.innerHTML = '';

    for (const rowDef of DRUM_ROWS) {
      const row = document.createElement('div');
      row.className = 'drum-row';

      const pad = document.createElement('button');
      pad.className = 'drum-pad-btn';
      pad.style.borderLeft = `5px solid ${rowDef.color}`;
      pad.textContent = rowDef.label;
      pad.addEventListener('click', () => {
        engine.playDrum(rowDef.key, null, {
          trackId: track.id,
          tone: track.tone,
          volume: track.volume,
          pan: track.pan,
        });
      });

      const stepsWrap = document.createElement('div');
      stepsWrap.className = 'drum-steps';

      const arr = barData.steps[rowDef.key] || new Array(16).fill(0);
      barData.steps[rowDef.key] = arr;

      for (let st = 0; st < 16; st++) {
        const btn = document.createElement('button');
        const val = arr[st];
        btn.className = `drum-step ${st % 4 === 0 ? 'beat-start' : ''} ${val === 1 ? 'on' : val === 2 ? 'accent' : ''}`;
        btn.style.setProperty('--drum-color', rowDef.color);
        btn.dataset.step = String(st);
        btn.textContent = val === 2 ? '강' : val === 1 ? rowDef.short : '';

        btn.addEventListener('click', () => {
          arr[st] = (arr[st] + 1) % 3; // 0 -> 1 (normal) -> 2 (accent) -> 0
          if (arr[st] > 0) {
            engine.playDrum(rowDef.key, null, {
              trackId: track.id,
              tone: track.tone,
              volume: track.volume,
              pan: track.pan,
              velocity: arr[st] === 2 ? 1.0 : 0.78,
            });
          }
          renderTimeline();
          renderDrumEditor(track);
        });

        stepsWrap.appendChild(btn);
      }

      row.append(pad, stepsWrap);
      el.drumGrid.appendChild(row);
    }
  }

  // --- 3. CHORD PROGRESSION EDITOR ---
  function renderChordEditor(track) {
    const barData = ensureBarData(track, state.selectedBar);
    el.chordSlotsWrap.innerHTML = '';

    // 4 beat slots (each beat = 4 steps)
    const grid = document.createElement('div');
    grid.className = 'chord-beat-grid';

    for (let beat = 0; beat < 4; beat++) {
      const stepStart = beat * 4;
      const existing = barData.chords.find((c) => c.step === stepStart);

      const slot = document.createElement('div');
      slot.className = `chord-slot ${existing ? 'filled' : ''}`;
      slot.dataset.beat = String(beat);

      const head = document.createElement('div');
      head.className = 'chord-slot-head';
      head.innerHTML = `<span>${beat + 1}박자 (스텝 ${stepStart + 1})</span><span>${existing ? '클릭: 삭제' : '클릭: 코드 배치'}</span>`;

      const nameDiv = document.createElement('div');
      nameDiv.className = 'chord-slot-name';
      nameDiv.textContent = existing
        ? `${NOTE_NAMES[existing.root]}${existing.type === 'Maj' ? '' : existing.type}`
        : '+ 빈 슬롯';

      const patDiv = document.createElement('div');
      patDiv.className = 'chord-slot-pat';
      patDiv.textContent = existing
        ? `${CHORD_PATTERN_LABELS[existing.pattern] || '길게 패드'} (${existing.len / 4}박)`
        : '위에서 코드/주법을 고르고 클릭';

      slot.append(head, nameDiv, patDiv);
      slot.addEventListener('click', () => {
        const idx = barData.chords.findIndex((c) => c.step === stepStart);
        if (idx >= 0) {
          barData.chords.splice(idx, 1);
        } else {
          const root = Number(el.chordRootSelect.value);
          const type = el.chordTypeSelect.value;
          const pattern = el.chordPatternSelect.value;
          // Default to 16 steps if beat 0 and empty, else 4 steps
          const len = beat === 0 && barData.chords.length === 0 ? 16 : 4;
          barData.chords.push({ step: stepStart, root, type, len, pattern });
          engine.playChord(root, type, null, 0.75, {
            trackId: track.id,
            tone: track.tone,
            volume: track.volume,
            pan: track.pan,
          });
        }
        renderTimeline();
        renderChordEditor(track);
      });

      grid.appendChild(slot);
    }

    // Quick clickable diatonic chord palette (C key)
    const palette = document.createElement('div');
    palette.className = 'chord-quick-palette';
    const palTitle = document.createElement('span');
    palTitle.className = 'sub-label';
    palTitle.textContent = '빠른 코드 선택 & 미리듣기:';
    palette.appendChild(palTitle);

    const quickChords = [
      { label: 'C', root: 0, type: 'Maj' },
      { label: 'Dm', root: 2, type: 'Min' },
      { label: 'Em', root: 4, type: 'Min' },
      { label: 'F', root: 5, type: 'Maj' },
      { label: 'G', root: 7, type: 'Maj' },
      { label: 'G7', root: 7, type: '7' },
      { label: 'Am', root: 9, type: 'Min' },
      { label: 'E7', root: 4, type: '7' },
      { label: 'CMaj7', root: 0, type: 'Maj7' },
      { label: 'Am7', root: 9, type: 'm7' },
    ];

    quickChords.forEach((qc) => {
      const chip = document.createElement('button');
      chip.className = 'chord-chip';
      chip.textContent = qc.label;
      chip.addEventListener('click', () => {
        el.chordRootSelect.value = String(qc.root);
        el.chordTypeSelect.value = qc.type;
        engine.playChord(qc.root, qc.type, null, 0.7, {
          trackId: track.id,
          tone: track.tone,
          volume: track.volume,
          pan: track.pan,
        });
      });
      palette.appendChild(chip);
    });

    el.chordSlotsWrap.append(grid, palette);
  }

  // --- 4. GUITAR STUDIO EDITOR ---
  function renderGuitarFretboard(track) {
    el.guitarFretboard.innerHTML = '';
    // Display high e (index 5) at top down to low E (index 0) at bottom, like real TAB!
    for (let s = 5; s >= 0; s--) {
      const row = document.createElement('div');
      row.className = 'fret-row';

      const lbl = document.createElement('div');
      lbl.className = 'fret-string-label';
      lbl.textContent = STRING_NAMES[s];
      row.appendChild(lbl);

      for (let fret = 0; fret <= 12; fret++) {
        const cell = document.createElement('div');
        cell.className = `fret-cell ${fret === state.guitarSelectedFret ? 'active-fret' : ''}`;
        cell.textContent = String(fret);
        cell.title = `${STRING_NAMES[s]} ${fret}프렛 (${midiToName(GUITAR_OPEN_MIDI[s] + fret)})`;
        cell.addEventListener('click', () => {
          state.guitarSelectedFret = fret;
          el.guitarFretBadge.textContent = fret === 0 ? '0 프렛 (개방현)' : `${fret} 프렛`;
          engine.playGuitarString(GUITAR_OPEN_MIDI[s] + fret, null, 0.65, {
            trackId: track.id,
            tone: track.tone,
            volume: track.volume,
            pan: track.pan,
          });
          renderGuitarFretboard(track);
        });
        row.appendChild(cell);
      }

      el.guitarFretboard.appendChild(row);
    }
  }

  function renderGuitarEditor(track) {
    const barData = ensureBarData(track, state.selectedBar);
    renderGuitarFretboard(track);

    const isStrum = state.guitarSubMode === 'strum';
    el.guitarModeStrum.classList.toggle('active', isStrum);
    el.guitarModeTab.classList.toggle('active', !isStrum);
    el.guitarStrumControls.classList.toggle('hidden', !isStrum);
    el.guitarTabControls.classList.toggle('hidden', isStrum);
    el.guitarStrumGrid.classList.toggle('hidden', !isStrum);
    el.guitarTabGrid.classList.toggle('hidden', isStrum);

    // Strum 16-step strip
    el.guitarStrumGrid.innerHTML = '';
    for (let st = 0; st < 16; st++) {
      const existing = barData.strums.find((x) => x.step === st);
      const cell = document.createElement('div');
      cell.className = `strum-step ${existing ? 'filled' : ''}`;
      cell.dataset.step = String(st);

      const num = document.createElement('div');
      num.className = 'strum-num';
      num.textContent = `${st + 1}`;

      const arrow = document.createElement('div');
      arrow.className = 'strum-arrow';
      arrow.textContent = existing ? (existing.dir === 'up' ? '↑' : existing.dir === 'mute' ? '×' : '↓') : '·';

      const ch = document.createElement('div');
      ch.className = 'strum-chord';
      ch.textContent = existing ? existing.chord : '';

      cell.append(num, arrow, ch);
      cell.addEventListener('click', () => {
        const idx = barData.strums.findIndex((x) => x.step === st);
        if (idx >= 0) {
          barData.strums.splice(idx, 1);
        } else {
          const chord = el.guitarChordSelect.value;
          const dir = el.guitarDirSelect.value;
          barData.strums.push({ step: st, chord, dir });
          engine.playGuitarStrum(chord, dir, null, 0.45, {
            trackId: track.id,
            tone: track.tone,
            volume: track.volume,
            pan: track.pan,
          });
        }
        renderTimeline();
        renderGuitarEditor(track);
      });

      el.guitarStrumGrid.appendChild(cell);
    }

    // 6-String TAB 16-step grid
    el.guitarTabGrid.innerHTML = '';
    for (let s = 5; s >= 0; s--) {
      const row = document.createElement('div');
      row.className = 'tab-row';

      const lbl = document.createElement('div');
      lbl.className = 'tab-label';
      lbl.textContent = STRING_NAMES[s].split(' ')[1];

      const stepsWrap = document.createElement('div');
      stepsWrap.className = 'tab-steps';

      for (let st = 0; st < 16; st++) {
        const existing = barData.tabs.find((t) => t.string === s && t.step === st);
        const cell = document.createElement('div');
        cell.className = `tab-cell ${existing ? 'filled' : ''}`;
        cell.dataset.step = String(st);
        cell.textContent = existing ? String(existing.fret) : '-';

        cell.addEventListener('click', () => {
          const idx = barData.tabs.findIndex((t) => t.string === s && t.step === st);
          if (idx >= 0) {
            barData.tabs.splice(idx, 1);
          } else {
            const fret = state.guitarSelectedFret;
            barData.tabs.push({ step: st, string: s, fret, len: 2 });
            engine.playGuitarString(GUITAR_OPEN_MIDI[s] + fret, null, 0.5, {
              trackId: track.id,
              tone: track.tone,
              volume: track.volume,
              pan: track.pan,
            });
          }
          renderTimeline();
          renderGuitarEditor(track);
        });

        stepsWrap.appendChild(cell);
      }

      row.append(lbl, stepsWrap);
      el.guitarTabGrid.appendChild(row);
    }
  }

  function renderAll() {
    updateTopDisplays();
    renderTrackHeaders();
    renderTimeline();
    renderActiveEditor();
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    // Populate selects
    NOTE_NAMES.forEach((n, idx) => {
      const o = document.createElement('option');
      o.value = String(idx);
      o.textContent = n;
      el.chordRootSelect.appendChild(o);
    });
    Object.keys(GUITAR_CHORD_SHAPES).forEach((ch) => {
      const o = document.createElement('option');
      o.value = ch;
      o.textContent = ch;
      el.guitarChordSelect.appendChild(o);
    });

    el.songTitle.addEventListener('input', (e) => {
      state.title = e.target.value;
    });

    el.btnCrt.addEventListener('click', () => {
      document.body.classList.toggle('crt-on');
      el.btnCrt.classList.toggle('active', document.body.classList.contains('crt-on'));
    });

    el.btnHelp.addEventListener('click', () => el.helpModal.classList.remove('hidden'));
    el.btnCloseHelp.addEventListener('click', () => el.helpModal.classList.add('hidden'));
    el.helpModal.addEventListener('click', (e) => {
      if (e.target === el.helpModal) el.helpModal.classList.add('hidden');
    });

    // Transport
    function togglePlay() {
      if (engine.isPlaying) {
        engine.pause();
        el.btnPlay.textContent = '▶ 재생';
        el.btnPlay.classList.remove('playing');
        setStatus('일시정지됨.');
      } else {
        engine.start();
        el.btnPlay.textContent = '⏸ 일시정지';
        el.btnPlay.classList.add('playing');
        setStatus(`재생 중... (${state.bpm} BPM • ${state.totalBars}마디 무제한 엔진)`);
      }
    }

    el.btnPlay.addEventListener('click', togglePlay);
    el.btnStop.addEventListener('click', () => {
      engine.stop();
      el.btnPlay.textContent = '▶ 재생';
      el.btnPlay.classList.remove('playing');
      setStatus('정지 및 처음으로 이동.');
    });
    el.btnRewind.addEventListener('click', () => {
      engine.seek(0);
      state.selectedBar = 0;
      el.timelineScroll.scrollLeft = 0;
      renderAll();
    });

    el.btnLoop.addEventListener('click', () => {
      state.loopEnabled = !state.loopEnabled;
      updateTopDisplays();
      renderTimeline();
      setStatus(state.loopEnabled ? `루프 ON (${state.loopStartBar}~${state.loopEndBar}마디)` : '루프 OFF — 끝까지 재생하면 무한 확장!');
    });

    el.loopStart.addEventListener('change', () => {
      state.loopStartBar = Math.max(1, Math.min(state.totalBars, Number(el.loopStart.value) || 1));
      if (state.loopEndBar < state.loopStartBar) state.loopEndBar = state.loopStartBar;
      updateTopDisplays();
      renderTimeline();
    });

    el.loopEnd.addEventListener('change', () => {
      state.loopEndBar = Math.max(state.loopStartBar, Math.min(state.totalBars, Number(el.loopEnd.value) || state.totalBars));
      updateTopDisplays();
      renderTimeline();
    });

    el.btnMetronome.addEventListener('click', () => {
      state.metronomeEnabled = !state.metronomeEnabled;
      updateTopDisplays();
    });

    function setBpm(v) {
      state.bpm = Math.max(40, Math.min(240, Math.round(v)));
      el.bpmInput.value = state.bpm;
    }
    el.bpmInput.addEventListener('change', () => setBpm(Number(el.bpmInput.value) || 120));
    el.btnBpmDown.addEventListener('click', () => setBpm(state.bpm - 2));
    el.btnBpmUp.addEventListener('click', () => setBpm(state.bpm + 2));
    el.btnTap.addEventListener('click', () => {
      const now = performance.now();
      tapTimes = tapTimes.filter((t) => now - t < 2500);
      tapTimes.push(now);
      if (tapTimes.length >= 2) {
        const diffs = [];
        for (let i = 1; i < tapTimes.length; i++) diffs.push(tapTimes[i] - tapTimes[i - 1]);
        const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        setBpm(60000 / avg);
        setStatus(`TAP 템포 감지: ${state.bpm} BPM!`);
      }
    });

    el.masterVolume.addEventListener('input', (e) => {
      state.masterVolume = Number(e.target.value);
      engine.setMasterVolume(state.masterVolume);
    });

    // Demos & Auto Compose
    el.demoSelect.addEventListener('change', () => {
      engine.stop();
      el.btnPlay.textContent = '▶ 재생';
      el.btnPlay.classList.remove('playing');
      const v = el.demoSelect.value;
      const proj =
        v === 'ppong_disco'
          ? buildPpongDisco()
          : v === 'dawn_rock'
          ? buildDawnRock()
          : v === 'arcade_run'
          ? buildArcadeRun()
          : buildBlankProject();
      Object.assign(state, proj, {
        selectedTrackId: proj.tracks[0].id,
        selectedBar: 0,
      });
      renderAll();
      setStatus(`데모곡 [${state.title}] 불러오기 완료!`);
    });

    el.btnAutoCompose.addEventListener('click', () => {
      engine.stop();
      el.btnPlay.textContent = '▶ 재생';
      el.btnPlay.classList.remove('playing');
      const proj = generateAutoSong(Math.max(8, state.totalBars));
      Object.assign(state, proj, {
        selectedTrackId: proj.tracks[0].id,
        selectedBar: 0,
      });
      renderAll();
      setStatus(`🎲 방구석 자동작곡 완료: "${state.title}" (${state.bpm} BPM)! ▶ 눌러서 감상하세요!`);
    });

    // Reliable Download Helper (prevents early ObjectURL revocation across browsers)
    const STORAGE_KEY = 'bangguseok_lab_98_quicksave';

    function sanitizeFilename(name, fallback) {
      const cleaned = String(name || fallback || 'bangguseok_98')
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '_')
        .replace(/\s+/g, '_');
      return cleaned || 'bangguseok_98';
    }

    function downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1500);
    }

    function serializeProject() {
      return {
        version: '1.0',
        savedAt: new Date().toISOString(),
        title: state.title,
        bpm: state.bpm,
        totalBars: state.totalBars,
        loopEnabled: state.loopEnabled,
        loopStartBar: state.loopStartBar,
        loopEndBar: state.loopEndBar,
        autoExtend: state.autoExtend,
        masterVolume: state.masterVolume,
        tracks: state.tracks,
      };
    }

    function applyLoadedProject(data, sourceLabel) {
      if (!data || !Array.isArray(data.tracks) || !data.tracks.length) {
        throw new Error('트랙 데이터가 없습니다.');
      }
      engine.stop();
      el.btnPlay.textContent = '▶ 재생';
      el.btnPlay.classList.remove('playing');
      Object.assign(state, {
        title: data.title || '불러온 곡',
        bpm: Math.max(40, Math.min(240, Number(data.bpm) || 120)),
        totalBars: Math.max(1, Number(data.totalBars) || 8),
        loopEnabled: Boolean(data.loopEnabled),
        loopStartBar: Math.max(1, Number(data.loopStartBar) || 1),
        loopEndBar: Math.max(1, Number(data.loopEndBar) || Number(data.totalBars) || 8),
        autoExtend: data.autoExtend !== undefined ? Boolean(data.autoExtend) : true,
        masterVolume: data.masterVolume !== undefined ? Number(data.masterVolume) : state.masterVolume,
        tracks: data.tracks,
        selectedTrackId: data.tracks[0].id,
        selectedBar: 0,
      });
      el.masterVolume.value = String(state.masterVolume);
      engine.setMasterVolume(state.masterVolume);
      el.timelineScroll.scrollLeft = 0;
      renderAll();
      setStatus(`✅ ${sourceLabel} 완료: [${state.title}] (${state.bpm} BPM, ${state.totalBars}마디)`);
    }

    // Browser Quick Save & Restore
    el.btnQuickSave.addEventListener('click', () => {
      try {
        const payload = serializeProject();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        setStatus(`📌 브라우저 퀵저장 완료! [${payload.title}] (${new Date().toLocaleTimeString()})`);
      } catch (err) {
        setStatus(`브라우저 저장 실패: ${err.message}`);
      }
    });

    el.btnQuickLoad.addEventListener('click', () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          setStatus('브라우저에 저장된 프로젝트가 없습니다. 먼저 [📌 퀵저장] 또는 [💾 파일저장]을 눌러주세요.');
          return;
        }
        applyLoadedProject(JSON.parse(raw), '브라우저 퀵복원');
      } catch (err) {
        setStatus(`퀵복원 오류: ${err.message}`);
      }
    });

    // JSON File Save & Load (also updates quick-save)
    el.btnSaveJson.addEventListener('click', () => {
      try {
        const payload = serializeProject();
        const jsonStr = JSON.stringify(payload, null, 2);
        try {
          localStorage.setItem(STORAGE_KEY, jsonStr);
        } catch {
          // Ignore quota errors on quick-save mirror
        }
        const filename = `${sanitizeFilename(state.title, 'bangguseok_98')}.json`;
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        downloadBlob(blob, filename);
        setStatus(`💾 프로젝트 파일 저장 완료: ${filename} (브라우저 퀵저장에도 백업됨)`);
      } catch (err) {
        setStatus(`파일 저장 오류: ${err.message}`);
      }
    });

    el.btnLoadJson.addEventListener('click', () => el.fileLoadInput.click());
    el.fileLoadInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || ''));
          applyLoadedProject(data, `파일 불러오기 (${file.name})`);
        } catch (err) {
          setStatus(`JSON 프로젝트 불러오기 실패: ${err.message}`);
        }
      };
      reader.onerror = () => setStatus('파일을 읽는 중 오류가 발생했습니다.');
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    // Offline WAV Music File Export
    el.btnExportWav.addEventListener('click', async () => {
      el.btnExportWav.disabled = true;
      el.btnExportWav.textContent = '⏳ 렌더링 중...';
      setStatus('💿 순수 신디사이저로 전체 곡을 WAV 음악 파일로 합성 중...');
      try {
        const { blob, durationSec, bars } = await engine.exportWav(state);
        const filename = `${sanitizeFilename(state.title, 'bangguseok_98')}.wav`;
        downloadBlob(blob, filename);
        const mb = (blob.size / (1024 * 1024)).toFixed(2);
        setStatus(`💿 음악파일 저장 완료: ${filename} (${bars}마디 · ${durationSec.toFixed(1)}초 · ${mb}MB)`);
      } catch (err) {
        setStatus(`음악파일(WAV) 추출 오류: ${err.message}`);
      } finally {
        el.btnExportWav.disabled = false;
        el.btnExportWav.textContent = '💿 음악파일(WAV)';
      }
    });

    // Unlimited Length Controls
    el.btnAdd4Bars.addEventListener('click', () => extendBars(4));
    el.btnAdd16Bars.addEventListener('click', () => extendBars(16));
    el.btnAutoExtend.addEventListener('click', () => {
      state.autoExtend = !state.autoExtend;
      updateTopDisplays();
    });

    el.btnJumpBar.addEventListener('click', () => {
      const target = Math.max(1, Number(el.jumpBarInput.value) || 1);
      if (target > state.totalBars) {
        state.totalBars = target;
      }
      state.selectedBar = target - 1;
      el.timelineScroll.scrollLeft = Math.max(0, state.selectedBar * state.barWidthPx - 60);
      renderAll();
      setStatus(`${target}마디로 이동했습니다.`);
    });

    el.btnZoomOut.addEventListener('click', () => {
      state.barWidthPx = Math.max(64, state.barWidthPx - 18);
      renderTimeline();
    });
    el.btnZoomIn.addEventListener('click', () => {
      state.barWidthPx = Math.min(220, state.barWidthPx + 18);
      renderTimeline();
    });

    // Bar Navigation & Clip Actions
    el.btnPrevBar.addEventListener('click', () => {
      state.selectedBar = Math.max(0, state.selectedBar - 1);
      renderAll();
    });
    el.btnNextBar.addEventListener('click', () => {
      if (state.selectedBar + 1 >= state.totalBars) {
        extendBars(4);
      }
      state.selectedBar += 1;
      renderAll();
    });
    el.btnCopyNext.addEventListener('click', () => {
      const track = getSelectedTrack();
      if (!track) return;
      if (state.selectedBar + 1 >= state.totalBars) {
        extendBars(4);
      }
      const src = ensureBarData(track, state.selectedBar);
      track.bars[state.selectedBar + 1] = JSON.parse(JSON.stringify(src));
      state.selectedBar += 1;
      renderAll();
      setStatus(`${track.name} ${state.selectedBar}마디 → ${state.selectedBar + 1}마디로 복사 완료!`);
    });
    el.btnFillAll.addEventListener('click', () => {
      const track = getSelectedTrack();
      if (!track) return;
      const src = ensureBarData(track, state.selectedBar);
      for (let b = 0; b < state.totalBars; b++) {
        track.bars[b] = JSON.parse(JSON.stringify(src));
      }
      renderAll();
      setStatus(`${track.name}의 현재 마디 패턴을 전체 ${state.totalBars}마디에 채웠습니다!`);
    });
    el.btnClearBar.addEventListener('click', () => {
      const track = getSelectedTrack();
      if (!track) return;
      delete track.bars[state.selectedBar];
      renderAll();
      setStatus(`${track.name} ${state.selectedBar + 1}마디를 비웠습니다.`);
    });

    // Add Track
    el.btnAddTrack.addEventListener('click', () => {
      const type = el.addTrackType.value;
      const def = TRACK_DEFAULTS[type];
      const newTrack = {
        id: `track-${type}-${Date.now()}`,
        name: `${def.name} ${state.tracks.length + 1}`,
        type,
        tone: def.tone,
        color: def.color,
        volume: 0.78,
        pan: 0,
        muted: false,
        solo: false,
        bars: {},
      };
      state.tracks.push(newTrack);
      state.selectedTrackId = newTrack.id;
      renderAll();
      setStatus(`새 트랙 [${newTrack.name}] 추가 완료!`);
    });

    // Editor Tabs -> jump to matching track (or create one if deleted)
    el.editorTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const type = tab.dataset.type;
        let match = state.tracks.find((t) => t.type === type);
        if (!match) {
          const def = TRACK_DEFAULTS[type];
          match = {
            id: `track-${type}-${Date.now()}`,
            name: def.name,
            type,
            tone: def.tone,
            color: def.color,
            volume: 0.8,
            pan: 0,
            muted: false,
            solo: false,
            bars: {},
          };
          state.tracks.push(match);
        }
        state.selectedTrackId = match.id;
        renderAll();
      });
    });

    // Piano Editor Controls (Full 7-Octave C1~B7 range + keyboard octave shift)
    el.pianoOctDown.addEventListener('click', () => {
      state.pianoBaseOctave = Math.max(1, state.pianoBaseOctave - 1);
      state.pianoShouldScroll = true;
      renderActiveEditor();
      setStatus(`피아노 키보드 연주 옥타브: C${state.pianoBaseOctave} (피아노 롤은 C1~B7 7옥타브 전체 표시)`);
    });
    el.pianoOctUp.addEventListener('click', () => {
      state.pianoBaseOctave = Math.min(7, state.pianoBaseOctave + 1);
      state.pianoShouldScroll = true;
      renderActiveEditor();
      setStatus(`피아노 키보드 연주 옥타브: C${state.pianoBaseOctave} (피아노 롤은 C1~B7 7옥타브 전체 표시)`);
    });
    el.pianoLenBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pianoNoteLen = Number(btn.dataset.len);
        el.pianoLenBtns.forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    el.pianoDemoMelody.addEventListener('click', () => {
      const track = getSelectedTrack();
      if (!track || track.type !== 'piano') return;
      const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14];
      const base = (state.pianoBaseOctave + 1) * 12;
      const notes = [];
      for (let st = 0; st < 16; st += 2) {
        if (Math.random() < 0.7) {
          notes.push({ step: st, midi: base + scale[Math.floor(Math.random() * scale.length)], len: 2, vel: 0.85 });
        }
      }
      track.bars[state.selectedBar] = { notes };
      renderAll();
      setStatus('랜덤 멜로디를 현재 마디에 채웠습니다!');
    });

    // Drum Presets
    el.drumPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = getSelectedTrack();
        if (!track || track.type !== 'drum') return;
        const fn = DRUM_PRESETS[btn.dataset.preset];
        if (fn) {
          track.bars[state.selectedBar] = fn();
          renderAll();
          setStatus(`드럼 프리셋 [${btn.textContent}] 적용!`);
        }
      });
    });

    // Chord Controls
    el.btnAuditionChord.addEventListener('click', () => {
      const track = getSelectedTrack();
      engine.playChord(Number(el.chordRootSelect.value), el.chordTypeSelect.value, null, 0.9, {
        trackId: track?.id,
        tone: track?.tone || 'pad',
        volume: track?.volume ?? 0.75,
      });
    });
    el.chordProgBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = getSelectedTrack();
        if (!track || track.type !== 'chord') return;
        const prog = CHORD_PRESETS[btn.dataset.prog];
        if (!prog) return;
        const pat = el.chordPatternSelect.value;
        while (state.selectedBar + prog.length > state.totalBars) {
          state.totalBars += 4;
        }
        prog.forEach((ch, idx) => {
          track.bars[state.selectedBar + idx] = {
            chords: [{ step: 0, root: ch.root, type: ch.type, len: 16, pattern: pat }],
          };
        });
        renderAll();
        setStatus(`국민 4마디 진행 [${btn.textContent}] 입력 완료!`);
      });
    });

    // Guitar Controls
    el.guitarModeStrum.addEventListener('click', () => {
      state.guitarSubMode = 'strum';
      renderActiveEditor();
    });
    el.guitarModeTab.addEventListener('click', () => {
      state.guitarSubMode = 'tab';
      renderActiveEditor();
    });
    el.btnGuitarStrumTest.addEventListener('click', () => {
      const track = getSelectedTrack();
      engine.playGuitarStrum(el.guitarChordSelect.value, el.guitarDirSelect.value, null, 0.55, {
        trackId: track?.id,
        tone: track?.tone || 'acoustic',
        volume: track?.volume ?? 0.8,
      });
    });
    el.btnGuitarGogo.addEventListener('click', () => {
      const track = getSelectedTrack();
      if (!track || track.type !== 'guitar') return;
      const ch = el.guitarChordSelect.value;
      const barData = ensureBarData(track, state.selectedBar);
      barData.strums = [
        { step: 0, chord: ch, dir: 'down' },
        { step: 4, chord: ch, dir: 'down' },
        { step: 6, chord: ch, dir: 'up' },
        { step: 10, chord: ch, dir: 'up' },
        { step: 12, chord: ch, dir: 'down' },
        { step: 14, chord: ch, dir: 'up' },
      ];
      renderAll();
      setStatus(`통기타 고고 리듬 (${ch}) 입력 완료!`);
    });

    // Global Keyboard Shortcuts (Space = Play/Pause, A~K = Live Piano Jam!)
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
        return;
      }

      if (e.repeat) return;
      if (KEYBOARD_MAP[e.code] !== undefined) {
        const midi = (state.pianoBaseOctave + 1) * 12 + KEYBOARD_MAP[e.code];
        const pianoTrack = state.tracks.find((t) => t.type === 'piano') || getSelectedTrack();
        engine.playPiano(midi, null, 0.45, {
          trackId: pianoTrack?.id,
          tone: pianoTrack?.tone || 'grand',
          volume: pianoTrack?.volume ?? 0.8,
        });
        const keyEl = el.pianoRollGrid.querySelector(`.pr-key[data-midi="${midi}"]`);
        if (keyEl) {
          keyEl.classList.add('key-lit');
          setTimeout(() => keyEl.classList.remove('key-lit'), 180);
        }
      }
    });
  }

  // ==================== INIT ====================
  bindEvents();
  renderAll();
  startVisualizerLoop();
})();
