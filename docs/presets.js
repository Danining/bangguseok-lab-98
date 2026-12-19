/**
 * 방구석랩 98 — Demo Songs, Quick Patterns & B-Grade Auto-Composer
 */
(function (global) {
  'use strict';

  const DRUM_ROWS = [
    { key: 'kick', label: '킥 (KICK)', short: 'KK', color: '#ff2a85' },
    { key: 'snare', label: '스네어 (SNR)', short: 'SN', color: '#ffe600' },
    { key: 'hihatC', label: '하이햇 닫힘', short: 'HC', color: '#00f0ff' },
    { key: 'hihatO', label: '하이햇 열림', short: 'HO', color: '#39ff14' },
    { key: 'clap', label: '박수 (CLAP)', short: 'CP', color: '#ff8c00' },
    { key: 'tom', label: '탐탐 (TOM)', short: 'TM', color: '#bd5fff' },
    { key: 'crash', label: '크래쉬 (CRS)', short: 'CR', color: '#ffffff' },
    { key: 'cowbell', label: '카우벨 (B급!)', short: 'CB', color: '#ff4d4d' },
  ];

  function createEmptyDrumSteps() {
    const steps = {};
    for (const row of DRUM_ROWS) {
      steps[row.key] = new Array(16).fill(0);
    }
    return steps;
  }

  function makeDrumBar(patternMap) {
    const steps = createEmptyDrumSteps();
    for (const [k, arr] of Object.entries(patternMap)) {
      if (steps[k]) {
        arr.forEach((stepIdx) => {
          if (stepIdx >= 0 && stepIdx < 16) steps[k][stepIdx] = 1;
        });
      }
    }
    return { steps };
  }

  function createDefaultTracks() {
    return [
      {
        id: 'track-piano',
        name: '🎹 방구석 피아노',
        type: 'piano',
        tone: 'grand',
        color: '#00d9ff',
        volume: 0.8,
        pan: -0.15,
        muted: false,
        solo: false,
        bars: {},
      },
      {
        id: 'track-drum',
        name: '🥁 808 뽕짝 드럼',
        type: 'drum',
        tone: '808',
        color: '#ff2a85',
        volume: 0.88,
        pan: 0,
        muted: false,
        solo: false,
        bars: {},
      },
      {
        id: 'track-chord',
        name: '🎼 신스 코드패드',
        type: 'chord',
        tone: 'pad',
        color: '#ffe600',
        volume: 0.65,
        pan: 0.1,
        muted: false,
        solo: false,
        bars: {},
      },
      {
        id: 'track-guitar',
        name: '🎸 야매 일렉/통기타',
        type: 'guitar',
        tone: 'acoustic',
        color: '#39ff14',
        volume: 0.78,
        pan: 0.2,
        muted: false,
        solo: false,
        bars: {},
      },
    ];
  }

  // ==================== DEMO 1: 방구석 뽕짝 디스코 ====================
  function buildPpongDisco() {
    const tracks = createDefaultTracks();
    tracks[0].tone = 'karaoke';
    tracks[0].name = '🎹 노래방 신스 피아노';
    tracks[1].tone = 'ppong';
    tracks[1].name = '🥁 뽕짝 디스코 드럼';
    tracks[2].tone = 'brass';
    tracks[2].name = '🎼 디스코 브라스 코드';
    tracks[3].tone = 'funk';
    tracks[3].name = '🎸 펑키 쨉기타';

    // Progression: Am | F | C | G | Am | Dm | E7 | Am (8 bars)
    const chordProg = [
      { root: 9, type: 'Min', gChord: 'Am' },
      { root: 5, type: 'Maj', gChord: 'F' },
      { root: 0, type: 'Maj', gChord: 'C' },
      { root: 7, type: 'Maj', gChord: 'G' },
      { root: 9, type: 'Min', gChord: 'Am' },
      { root: 2, type: 'Min', gChord: 'Dm' },
      { root: 4, type: '7', gChord: 'E7' },
      { root: 9, type: 'Min', gChord: 'Am' },
    ];

    // Piano melody (MIDI notes in C4-C6 range)
    const pianoBars = [
      [{ step: 0, midi: 69, len: 2 }, { step: 2, midi: 72, len: 2 }, { step: 4, midi: 76, len: 3 }, { step: 8, midi: 74, len: 2 }, { step: 10, midi: 72, len: 2 }, { step: 12, midi: 69, len: 4 }],
      [{ step: 0, midi: 65, len: 2 }, { step: 2, midi: 69, len: 2 }, { step: 4, midi: 72, len: 4 }, { step: 10, midi: 71, len: 2 }, { step: 12, midi: 69, len: 4 }],
      [{ step: 0, midi: 72, len: 2 }, { step: 2, midi: 74, len: 2 }, { step: 4, midi: 76, len: 4 }, { step: 8, midi: 79, len: 2 }, { step: 10, midi: 76, len: 2 }, { step: 12, midi: 72, len: 4 }],
      [{ step: 0, midi: 74, len: 3 }, { step: 4, midi: 71, len: 3 }, { step: 8, midi: 67, len: 2 }, { step: 10, midi: 71, len: 2 }, { step: 12, midi: 74, len: 4 }],
      [{ step: 0, midi: 76, len: 2 }, { step: 2, midi: 76, len: 2 }, { step: 4, midi: 72, len: 2 }, { step: 6, midi: 76, len: 2 }, { step: 8, midi: 81, len: 4 }, { step: 12, midi: 79, len: 4 }],
      [{ step: 0, midi: 77, len: 2 }, { step: 2, midi: 76, len: 2 }, { step: 4, midi: 74, len: 4 }, { step: 8, midi: 72, len: 2 }, { step: 10, midi: 74, len: 2 }, { step: 12, midi: 77, len: 4 }],
      [{ step: 0, midi: 76, len: 3 }, { step: 4, midi: 75, len: 1 }, { step: 5, midi: 76, len: 3 }, { step: 8, midi: 71, len: 2 }, { step: 10, midi: 74, len: 2 }, { step: 12, midi: 76, len: 4 }],
      [{ step: 0, midi: 81, len: 4 }, { step: 4, midi: 76, len: 2 }, { step: 6, midi: 72, len: 2 }, { step: 8, midi: 69, len: 6 }],
    ];

    for (let b = 0; b < 8; b++) {
      tracks[0].bars[b] = { notes: pianoBars[b] };
      tracks[1].bars[b] = makeDrumBar({
        kick: [0, 4, 8, 12],
        snare: [4, 12],
        clap: [4, 12],
        hihatC: [0, 2, 4, 6, 8, 10, 12, 14],
        hihatO: [2, 10],
        cowbell: b % 2 === 1 ? [0, 3, 6, 10, 14] : [0, 6, 12],
        crash: b === 0 || b === 4 ? [0] : [],
        tom: b === 7 ? [12, 13, 14, 15] : [],
      });
      tracks[2].bars[b] = {
        chords: [
          { step: 0, root: chordProg[b].root, type: chordProg[b].type, len: 16, pattern: b % 2 === 0 ? 'offbeat' : 'pulse' },
        ],
      };
      tracks[3].bars[b] = {
        strums: [
          { step: 0, chord: chordProg[b].gChord, dir: 'down' },
          { step: 2, chord: chordProg[b].gChord, dir: 'mute' },
          { step: 4, chord: chordProg[b].gChord, dir: 'up' },
          { step: 6, chord: chordProg[b].gChord, dir: 'down' },
          { step: 8, chord: chordProg[b].gChord, dir: 'mute' },
          { step: 10, chord: chordProg[b].gChord, dir: 'up' },
          { step: 12, chord: chordProg[b].gChord, dir: 'down' },
          { step: 14, chord: chordProg[b].gChord, dir: 'up' },
        ],
        tabs: [],
      };
    }

    return {
      title: '방구석 뽕짝 디스코 (빌보드 1위 예정)',
      bpm: 126,
      totalBars: 8,
      loopEnabled: true,
      loopStartBar: 1,
      loopEndBar: 8,
      tracks,
    };
  }

  // ==================== DEMO 2: 새벽 3시 감성 록발라드 ====================
  function buildDawnRock() {
    const tracks = createDefaultTracks();
    tracks[0].tone = 'ep';
    tracks[0].name = '🎹 새벽 감성 EP 피아노';
    tracks[1].tone = 'rock';
    tracks[1].name = '🥁 감성 락 드럼';
    tracks[2].tone = 'pad';
    tracks[2].name = '🎼 몽환 신스 패드';
    tracks[3].tone = 'rock';
    tracks[3].name = '🎸 울부짖는 락기타';

    const prog = [
      { root: 0, type: 'Maj7', gChord: 'C' },
      { root: 7, type: 'Maj', gChord: 'G' },
      { root: 9, type: 'm7', gChord: 'Am' },
      { root: 4, type: 'm7', gChord: 'Em' },
      { root: 5, type: 'Maj7', gChord: 'F' },
      { root: 0, type: 'Maj', gChord: 'C' },
      { root: 2, type: 'm7', gChord: 'Dm' },
      { root: 7, type: '7', gChord: 'G7' },
    ];

    const riffs = [
      [{ step: 0, string: 1, fret: 3, len: 2 }, { step: 4, string: 2, fret: 2, len: 2 }, { step: 8, string: 3, fret: 0, len: 4 }, { step: 12, string: 4, fret: 1, len: 4 }],
      [{ step: 0, string: 0, fret: 3, len: 2 }, { step: 4, string: 1, fret: 2, len: 2 }, { step: 8, string: 2, fret: 0, len: 4 }, { step: 12, string: 3, fret: 0, len: 4 }],
      [{ step: 0, string: 1, fret: 0, len: 2 }, { step: 4, string: 2, fret: 2, len: 2 }, { step: 8, string: 3, fret: 2, len: 4 }, { step: 12, string: 4, fret: 1, len: 4 }],
      [{ step: 0, string: 0, fret: 0, len: 2 }, { step: 4, string: 1, fret: 2, len: 2 }, { step: 8, string: 2, fret: 2, len: 4 }, { step: 12, string: 3, fret: 0, len: 4 }],
    ];

    for (let b = 0; b < 8; b++) {
      const baseMidi = 60 + prog[b].root;
      tracks[0].bars[b] = {
        notes: [
          { step: 0, midi: baseMidi, len: 4 },
          { step: 4, midi: baseMidi + 4, len: 4 },
          { step: 8, midi: baseMidi + 7, len: 4 },
          { step: 12, midi: baseMidi + 12, len: 4 },
        ],
      };
      tracks[1].bars[b] = makeDrumBar({
        kick: [0, 6, 8, 10],
        snare: [4, 12],
        hihatC: [0, 2, 4, 6, 8, 10, 12, 14],
        crash: b === 0 || b === 4 ? [0] : [],
        tom: b === 7 ? [13, 14, 15] : [],
      });
      tracks[2].bars[b] = {
        chords: [{ step: 0, root: prog[b].root, type: prog[b].type, len: 16, pattern: 'sustain' }],
      };
      tracks[3].bars[b] = {
        strums: [
          { step: 0, chord: prog[b].gChord, dir: 'down' },
          { step: 6, chord: prog[b].gChord, dir: 'down' },
          { step: 10, chord: prog[b].gChord, dir: 'up' },
        ],
        tabs: riffs[b % riffs.length],
      };
    }

    return {
      title: '새벽 3시 감성 록발라드',
      bpm: 94,
      totalBars: 8,
      loopEnabled: true,
      loopStartBar: 1,
      loopEndBar: 8,
      tracks,
    };
  }

  // ==================== DEMO 3: 8비트 오락실 질주 ====================
  function buildArcadeRun() {
    const tracks = createDefaultTracks();
    tracks[0].tone = 'chiptune';
    tracks[0].name = '🎹 8비트 오락실 리드';
    tracks[1].tone = '808';
    tracks[1].name = '🥁 오락실 펀치 드럼';
    tracks[2].tone = 'organ';
    tracks[2].name = '🎼 아르페지오 코드';
    tracks[3].tone = 'bass';
    tracks[3].name = '🎸 슬랩 록 베이스기타';

    const prog = [
      { root: 0, type: 'Maj', gChord: 'C', bassFret: 3, bassStr: 1 },
      { root: 7, type: 'Maj', gChord: 'G', bassFret: 3, bassStr: 0 },
      { root: 9, type: 'Min', gChord: 'Am', bassFret: 0, bassStr: 1 },
      { root: 5, type: 'Maj', gChord: 'F', bassFret: 1, bassStr: 0 },
    ];

    for (let b = 0; b < 8; b++) {
      const p = prog[b % 4];
      const lead = [0, 4, 7, 12, 7, 4, 7, 12];
      tracks[0].bars[b] = {
        notes: lead.map((iv, i) => ({
          step: i * 2,
          midi: 60 + p.root + iv,
          len: 1.5,
        })),
      };
      tracks[1].bars[b] = makeDrumBar({
        kick: [0, 3, 8, 10],
        snare: [4, 12],
        hihatC: [0, 2, 4, 6, 8, 10, 12, 14],
        cowbell: [2, 6, 10, 14],
        crash: b % 4 === 0 ? [0] : [],
      });
      tracks[2].bars[b] = {
        chords: [{ step: 0, root: p.root, type: p.type, len: 16, pattern: 'arp' }],
      };
      tracks[3].bars[b] = {
        strums: [],
        tabs: [0, 2, 4, 6, 8, 10, 12, 14].map((st, idx) => ({
          step: st,
          string: p.bassStr,
          fret: idx % 2 === 0 ? p.bassFret : p.bassFret + 2,
          len: 1.5,
        })),
      };
    }

    return {
      title: '8비트 오락실 질주 (100원짜리 감성)',
      bpm: 144,
      totalBars: 8,
      loopEnabled: true,
      loopStartBar: 1,
      loopEndBar: 8,
      tracks,
    };
  }

  function buildBlankProject() {
    return {
      title: '무제_최종_진짜최종_final2',
      bpm: 120,
      totalBars: 8,
      loopEnabled: false,
      loopStartBar: 1,
      loopEndBar: 8,
      tracks: createDefaultTracks(),
    };
  }

  // ==================== B-GRADE AUTO-COMPOSER ====================
  function generateAutoSong(barsCount = 8) {
    const tracks = createDefaultTracks();
    const progressions = [
      [
        { root: 0, type: 'Maj', g: 'C' },
        { root: 7, type: 'Maj', g: 'G' },
        { root: 9, type: 'Min', g: 'Am' },
        { root: 5, type: 'Maj', g: 'F' },
      ],
      [
        { root: 9, type: 'Min', g: 'Am' },
        { root: 5, type: 'Maj', g: 'F' },
        { root: 0, type: 'Maj', g: 'C' },
        { root: 7, type: 'Maj', g: 'G' },
      ],
      [
        { root: 2, type: 'Min', g: 'Dm' },
        { root: 7, type: '7', g: 'G7' },
        { root: 0, type: 'Maj7', g: 'C' },
        { root: 9, type: 'm7', g: 'Am' },
      ],
    ];
    const prog = progressions[Math.floor(Math.random() * progressions.length)];
    const pianoTones = ['grand', 'ep', 'chiptune', 'karaoke'];
    const drumTones = ['808', 'rock', 'ppong'];
    const chordTones = ['pad', 'brass', 'organ', 'lofi'];
    const guitarTones = ['acoustic', 'rock', 'funk', 'bass'];

    tracks[0].tone = pianoTones[Math.floor(Math.random() * pianoTones.length)];
    tracks[1].tone = drumTones[Math.floor(Math.random() * drumTones.length)];
    tracks[2].tone = chordTones[Math.floor(Math.random() * chordTones.length)];
    tracks[3].tone = guitarTones[Math.floor(Math.random() * guitarTones.length)];

    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
    const funnyTitles = [
      '대충 눌러봤는데 대박난 곡',
      '옆집 아저씨가 신고한 비트',
      '라면 물 끓는 동안 만든 명곡',
      '방구석 빌보드 핫100 직행열차',
      '야매 신디사이저 협주곡 제98번',
    ];

    for (let b = 0; b < barsCount; b++) {
      const ch = prog[b % prog.length];
      // Piano
      const notes = [];
      for (let st = 0; st < 16; st += 2) {
        if (Math.random() < 0.62) {
          const deg = scale[Math.floor(Math.random() * scale.length)];
          notes.push({ step: st, midi: 60 + deg, len: Math.random() < 0.5 ? 2 : 4 });
        }
      }
      tracks[0].bars[b] = { notes };

      // Drum
      tracks[1].bars[b] = makeDrumBar({
        kick: Math.random() < 0.5 ? [0, 4, 8, 12] : [0, 6, 8, 10],
        snare: [4, 12],
        hihatC: [0, 2, 4, 6, 8, 10, 12, 14],
        clap: Math.random() < 0.5 ? [4, 12] : [],
        cowbell: Math.random() < 0.6 ? [0, 6, 12] : [],
        crash: b % 4 === 0 ? [0] : [],
      });

      // Chord
      const patterns = ['sustain', 'pulse', 'offbeat', 'arp'];
      tracks[2].bars[b] = {
        chords: [
          {
            step: 0,
            root: ch.root,
            type: ch.type,
            len: 16,
            pattern: patterns[Math.floor(Math.random() * patterns.length)],
          },
        ],
      };

      // Guitar
      tracks[3].bars[b] = {
        strums: [
          { step: 0, chord: ch.g, dir: 'down' },
          { step: 4, chord: ch.g, dir: 'up' },
          { step: 8, chord: ch.g, dir: 'down' },
          { step: 10, chord: ch.g, dir: 'mute' },
          { step: 12, chord: ch.g, dir: 'up' },
        ],
        tabs: [],
      };
    }

    return {
      title: funnyTitles[Math.floor(Math.random() * funnyTitles.length)],
      bpm: 100 + Math.floor(Math.random() * 42),
      totalBars: barsCount,
      loopEnabled: true,
      loopStartBar: 1,
      loopEndBar: barsCount,
      tracks,
    };
  }

  // Quick drum grooves for Drum Editor buttons
  const DRUM_PRESETS = {
    ppong: () => makeDrumBar({ kick: [0, 4, 8, 12], snare: [4, 12], clap: [4, 12], hihatC: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [0, 6, 12] }),
    hiphop: () => makeDrumBar({ kick: [0, 7, 10], snare: [4, 12], hihatC: [0, 2, 4, 6, 8, 10, 12, 14], hihatO: [14], clap: [12] }),
    rock: () => makeDrumBar({ kick: [0, 6, 8], snare: [4, 12], hihatC: [0, 2, 4, 6, 8, 10, 12, 14], crash: [0] }),
    random: () => {
      const s = createEmptyDrumSteps();
      for (let i = 0; i < 16; i++) {
        if (i % 4 === 0 || Math.random() < 0.18) s.kick[i] = 1;
        if (i === 4 || i === 12 || Math.random() < 0.08) s.snare[i] = 1;
        if (i % 2 === 0 || Math.random() < 0.2) s.hihatC[i] = 1;
        if (Math.random() < 0.14) s.cowbell[i] = 1;
        if (Math.random() < 0.1) s.clap[i] = 1;
      }
      return { steps: s };
    },
  };

  // Quick 4-bar Chord Progressions
  const CHORD_PRESETS = {
    canon: [
      { root: 0, type: 'Maj' },
      { root: 7, type: 'Maj' },
      { root: 9, type: 'Min' },
      { root: 4, type: 'Min' },
    ],
    kpop: [
      { root: 5, type: 'Maj7' },
      { root: 7, type: '7' },
      { root: 4, type: 'm7' },
      { root: 9, type: 'm7' },
    ],
    ppong: [
      { root: 9, type: 'Min' },
      { root: 2, type: 'Min' },
      { root: 4, type: '7' },
      { root: 9, type: 'Min' },
    ],
    jazz: [
      { root: 2, type: 'm7' },
      { root: 7, type: '7' },
      { root: 0, type: 'Maj7' },
      { root: 9, type: '7' },
    ],
  };

  global.DAWPresets = {
    DRUM_ROWS,
    createEmptyDrumSteps,
    createDefaultTracks,
    buildPpongDisco,
    buildDawnRock,
    buildArcadeRun,
    buildBlankProject,
    generateAutoSong,
    DRUM_PRESETS,
    CHORD_PRESETS,
  };
})(window);
