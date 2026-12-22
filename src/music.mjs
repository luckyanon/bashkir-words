/** Three connected instrumental melodies for kurai and strings. */
export const MUSIC_BEAT = 60 / 62;
export const MUSIC_VOLUME = .112;

// Each line takes one breath. Melody: [MIDI pitch, beats, grace note]; 0 is a rest.
// A sustained string follows the phrase. Plucks use [beat, MIDI pitch].
function line(pedal, level, notes, strings = [], release = 1.26) {
  return { pedal, level, notes, strings, release };
}

// G minor pentatonic
const dusk = [
  line(43, .95, [
    [62,.38], [65,.43], [67,2.7], [70,.43,67], [67,.52], [65,.78], [62,2.5,60], [0,1.9],
  ], [[.6,55], [6.9,50], [7.6,55]]),
  line(0, .85, [
    [60,.6], [62,1.7], [67,1.1,65], [65,.4], [62,.3], [60,1.8], [58,.74,60], [55,2.6], [0,2.5],
  ], [[1.8,46], [4.1,53], [7,43]]),
  line(46, 1, [
    [62,.4], [67,.6], [70,2.25,67], [72,.5], [74,1.46,72], [70,.67], [67,2.4,65], [0,1.45],
  ], [[.3,53], [7.9,58]]),
  line(43, .85, [
    [70,.8], [67,1.4], [65,.49,67], [62,1.7], [60,.6], [58,.32], [60,.33], [55,3.8,58], [0,3.9],
  ], [[4,48], [8,50], [9.5,55]]),

  line(0, .78, [
    [58,.5], [60,1.9], [62,.55], [65,1.4,62], [62,.32], [60,.36], [58,2], [55,1.4], [0,2],
  ], [[.4,48], [3,53], [5.1,46], [7.7,43]]),
  line(41, .83, [
    [60,.44], [65,2.8,62], [67,.31], [65,.47], [62,.86], [60,.42], [58,.6], [60,2.55,58], [0,1.43],
  ], [[.7,48], [5.9,53]]),
  line(46, .95, [
    [62,.5], [65,.29], [70,2.5], [67,.82,65], [70,.55], [72,1.2], [70,.34], [67,.32], [65,2.6,67], [0,2.4],
  ], [[3.4,53], [7,48], [8.6,53]]),
  line(43, .8, [
    [62,1.1,60], [67,2.1], [65,.52], [62,.44], [60,1.4,62], [58,.67], [55,3.05], [0,4.55],
  ], [[1,50], [4.6,48], [8.4,55], [10,62], [11.3,58]]),

  line(0, .78, [
    [67,.6], [70,1.3,67], [67,.44], [65,1.8], [62,.58], [60,.49], [62,2.8,60], [0,2.1],
  ], [[.2,46], [2,53], [5.7,50], [7.4,55]]),
  line(48, .9, [
    [60,.4], [62,.35], [67,2.4], [65,.36], [67,.58], [72,1.77,70], [70,.5], [67,2.25], [0,1.6],
  ], [[.8,55], [4.2,60], [7.7,55]]),
  line(46, 1, [
    [70,.56], [72,.4], [74,2.35], [77,.67,74], [74,.42], [72,.47], [70,1.85,72], [65,2.05], [0,2.5],
  ], [[.5,53], [3.2,58], [7.4,53], [8,58]]),
  line(43, .78, [
    [67,.6,65], [70,.49], [67,1.98], [62,.8], [60,.37], [58,.46], [55,3.55,58], [0,4.6],
  ], [[1,50], [6.5,55], [8.5,50], [9.8,58], [10.5,55]]),

  line(43, .85, [
    [62,.41], [65,.42], [67,2.9], [70,.65,67], [72,.38], [70,.56], [67,2.7,65], [0,2.3],
  ], [[.8,55], [6.6,50], [7.4,55]]),
  line(0, .88, [
    [65,.4], [62,.65], [60,1.75,58], [62,.34], [65,.67], [67,1.55], [62,2.35,60], [0,1.38],
  ], [[1,48], [3.7,53], [5.4,43]]),
  line(46, .9, [
    [58,.36], [62,.46], [65,2.1], [70,1.5,67], [67,.45], [65,.34], [62,1.5], [60,.6], [58,2.5,60], [0,1.55],
  ], [[.65,53], [4,58], [6.4,50]]),
  line(43, .75, [
    [60,.59], [62,1.75], [67,1.65,65], [62,.72], [60,.56], [58,.34], [60,.38], [55,4.2,58], [0,1.32],
  ], [[1.5,50], [4.9,48], [7,43], [9.5,55], [10.62,50]], 3.6),
];

// D major pentatonic. The first phrase enters over the ringing open fifth.
const hills = [
  line(0, .84, [
    [62,2.1], [69,3.54,66], [71,.41], [69,.32], [66,.7], [64,.45], [62,2.98,64], [0,1.1],
  ], [[3.5,45], [8.6,50]]),
  line(45, .8, [
    [59,.72], [62,.44], [64,2.77], [66,.31,64], [64,.47], [62,1.26], [59,.45], [57,3.39,59], [0,1.87],
  ], [[1.3,52], [9.3,50]]),
  line(50, .94, [
    [62,.51], [66,.73], [69,2.39], [74,1.58,71], [71,.34], [69,1.91,66], [66,.52], [64,2.64], [0,1.29],
  ]),
  line(0, .8, [
    [66,1.52,64], [62,.41], [59,1.38], [57,.62], [59,.37], [62,4.3,64], [0,2.56],
  ], [[.4,50], [4.67,45], [8.3,50], [9.38,57]]),

  line(47, .83, [
    [59,2.75], [66,2.23,64], [69,.39], [66,.45], [64,.73], [62,2.25,59], [0,1.26],
  ], [[6.2,54]]),
  line(0, .88, [
    [64,.46], [66,.42], [69,3.15], [71,.68,69], [74,1.12], [71,.25], [69,.38], [66,2.85,64], [0,1.55],
  ], [[.25,50], [4.12,57], [8.3,54]]),
  line(45, .85, [
    [69,1.65], [66,.64], [64,1.92,62], [66,.34], [64,.34], [62,.9], [59,.37], [57,3.24], [0,1.3],
  ], [[3.6,52]]),
  line(50, .76, [
    [57,.5], [62,2.2,59], [66,.56], [64,.58], [62,1.6], [59,.48], [62,3.82,57], [0,2.76],
  ], [[6.5,45], [9.68,54], [10.53,57]]),

  line(0, .87, [
    [69,3.84,66], [71,.44], [69,.36], [66,1.44], [62,2.52,64], [0,1.19],
  ], [[1.28,50], [6.8,45]]),
  line(47, .84, [
    [59,.65], [62,.44], [66,2.1,64], [71,1.94], [69,.51], [66,.34], [64,2.33], [62,1.17], [0,1.76],
  ], [[5.3,54], [9.3,50]]),
  line(45, .86, [
    [64,.36], [69,2.57], [74,1.6,71], [71,.44], [69,.68], [66,.36], [64,2.13,66], [59,1.72], [0,1.32],
  ], [[2.74,52], [8.3,57]]),
  line(50, .78, [
    [62,.53], [66,1.48], [64,.46], [62,.57], [59,1.49,57], [57,.64], [62,3.88,59], [0,1.52],
  ], [[.7,57], [3.7,47], [7.6,50], [9.57,57]], 3.85),
];

// G major pentatonic. Short answers to the long opening calls.
const river = [
  line(0, .83, [
    [59,.53], [62,.5], [67,1.72,64], [64,.33], [62,1.21], [59,.52], [57,.48], [59,1.9], [0,1.22],
  ], [[1.08,43], [4.12,50], [7.04,55]]),
  line(43, .84, [
    [62,.48], [64,.53], [67,.95], [69,.47,67], [67,.47], [64,1.05], [62,.4], [59,.61], [55,2.06], [0,1.48],
  ], [[2.02,50], [6.08,55]]),
  line(0, .91, [
    [67,.61,64], [69,.43], [71,1.64], [69,.35], [67,.54], [64,.46], [67,.96,64], [62,2.13], [0,1.14],
  ], [[0,52], [2.12,59], [5.1,50]]),
  line(50, .78, [
    [64,.51], [62,.5], [59,.9], [57,.47], [59,.6], [62,1.2], [57,.86], [55,2.69,57], [0,2.1],
  ], [[1.03,43], [5.16,50], [7.65,55], [8.48,59]]),

  line(40, .82, [
    [59,.56], [64,1.5,62], [67,.68], [64,.36], [62,.61], [59,.41], [57,.96], [59,2.1,57], [0,1.12],
  ], [[3.09,47], [6.18,52]]),
  line(0, .86, [
    [62,.49], [64,.48], [67,1], [64,.48], [67,.52], [69,1.55,67], [64,.61], [62,2.1], [0,1.32],
  ], [[1.01,43], [3.03,50], [6.1,57]]),
  line(43, .91, [
    [71,.8,69], [67,.31], [69,.83], [71,.38], [74,1.37,71], [71,.54], [69,.44], [67,2.3], [0,1.48],
  ], [[2.39,50], [6.03,59]]),
  line(0, .78, [
    [64,.65], [67,.42], [64,1.06], [62,.34], [59,.77], [57,.47], [55,3.25,59], [0,2.5],
  ], [[.12,52], [2.47,50], [4.13,43], [7.05,50], [8.15,55]]),

  line(43, .84, [
    [59,.5], [62,.52], [67,1.52,64], [69,.48], [67,.53], [64,.55], [62,1.07], [59,2.13], [0,1.22],
  ], [[1.1,50], [5.2,55]]),
  line(0, .85, [
    [57,.52], [59,.46], [62,1.1], [64,.44,62], [67,1.42], [64,.4], [62,.77], [57,2.2], [0,1.48],
  ], [[.99,50], [3.04,55], [6.25,45]]),
  line(40, .84, [
    [64,.57], [67,.54], [71,1.66,69], [67,.52], [64,.7], [62,.41], [64,1.42,62], [59,2.3], [0,1.27],
  ], [[3.18,47], [6.18,52]]),
  line(50, .8, [
    [62,.59], [67,1.68,64], [64,.7], [62,.82], [57,1.26], [55,3.48,57], [0,1.56],
  ], [[1.12,43], [4.01,50], [6.42,43], [8.96,55]], 3.7),
];

export const TUNES = [dusk, hills, river];

const hz = note => 440 * 2 ** ((note - 69) / 12);

function breathBuffer(context) {
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 1.4), context.sampleRate);
  const samples = noise.getChannelData(0);
  let seed = 9173;
  for (let i = 0; i < samples.length; ++i) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  return noise;
}

function roomImpulse(context, noise) {
  const rate = context.sampleRate;
  const size = Math.round(rate * .325);
  const impulse = context.createBuffer(2, size, rate);
  const samples = noise.getChannelData(0);
  for (let channel = 0; channel < 2; ++channel) {
    const data = impulse.getChannelData(channel);
    let filtered = 0;
    let gain = 4.65 / Math.sqrt(rate);
    const decay = Math.exp(-9 / rate);
    for (let i = Math.floor(rate * .039); i < size; ++i) {
      filtered += .43 * (samples[channel * rate + i] - filtered);
      data[i] = filtered * gain;
      gain *= decay;
    }
  }
  return impulse;
}

export function createKuraiInstrument(context, destination) {
  const voices = new Set();
  const wave = partials => context.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
  const flute = wave([0,1,.136,.076,.029,.016,.009,.004,.002]);
  const resonance = wave([0,1,.22,.077,.025,.009]);
  const string = wave([0,1,.42,.23,.06,.085,.047,.012,.014,.005]);
  const breath = breathBuffer(context);
  const impulse = roomImpulse(context, breath);
  let room;

  function voice(sources, output, nodes, start, end) {
    output.connect(destination);
    output.connect(room);
    function release() {
      if (!voices.delete(stop)) return;
      for (const node of [...sources, output, ...nodes]) node.disconnect();
    }
    function stop() {
      for (const source of sources) source.stop();
      release();
    }
    voices.add(stop);
    sources[0].onended = release;
    for (const source of sources) {
      source.start(start);
      source.stop(end);
    }
  }

  function backing(note, start, duration, level, pluck) {
    const tone = context.createOscillator(), envelope = context.createGain();
    tone.setPeriodicWave(pluck ? string : resonance);
    tone.frequency.value = hz(note);
    tone.detune.setValueAtTime(pluck ? 7 : -4, start);
    tone.detune.linearRampToValueAtTime(1, start + (pluck ? .17 : duration * .45));
    tone.detune.linearRampToValueAtTime(-4, start + duration);
    const gain = envelope.gain;
    gain.setValueAtTime(0, start);
    gain.linearRampToValueAtTime(level, start + (pluck ? .042 : duration * .27));
    if (pluck) {
      gain.exponentialRampToValueAtTime(.0001, start + duration - .035);
    } else {
      gain.linearRampToValueAtTime(level * .76, start + duration * .7);
    }
    gain.linearRampToValueAtTime(0, start + duration);
    tone.connect(envelope);
    voice([tone], envelope, [], start, start + duration);
  }

  function playPhrase({ notes, pedal, strings, level, release }, start) {
    if (!room) {
      room = context.createConvolver();
      room.normalize = false;
      room.buffer = impulse;
      room.connect(destination);
    }
    const tone = context.createOscillator(), vibrato = context.createOscillator();
    const air = context.createBufferSource();
    const envelope = context.createGain(), depth = context.createGain();
    const airGain = context.createGain(), tremolo = context.createGain();
    const filter = context.createBiquadFilter();
    tone.setPeriodicWave(flute);
    air.buffer = breath;
    air.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = .92;
    airGain.gain.value = .16;
    air.connect(filter);
    filter.connect(airGain);
    airGain.connect(envelope);
    tremolo.gain.value = .00059 * level;
    depth.connect(tremolo);
    tremolo.connect(envelope.gain);
    vibrato.connect(depth);
    depth.connect(tone.detune);
    tone.connect(envelope);

    const gain = envelope.gain;
    gain.setValueAtTime(0, start);
    depth.gain.setValueAtTime(0, start);
    let time = start;
    // One oscillator per breath keeps pitch continuous through the ornaments.
    for (let i = 0; i < notes.length - 1; i++) {
      const [note, beats, grace] = notes[i];
      const duration = beats * MUSIC_BEAT;
      const end = time + duration;
      const first = i === 0, last = i === notes.length - 2;
      const register = Math.min(1.13, 1.05 - (note - 62) * .026);
      const peak = .118 * level * register * Math.min(1, .72 + .26 * duration);
      if (first) tone.frequency.setValueAtTime(hz(grace || note), time);
      else tone.frequency.exponentialRampToValueAtTime(hz(grace || note), time + .041);
      if (grace) {
        tone.frequency.setValueAtTime(hz(grace), time + .083);
        tone.frequency.exponentialRampToValueAtTime(hz(note), time + .131);
      }
      tone.frequency.setValueAtTime(hz(note), end);
      tone.detune.setValueAtTime(first ? -28 : -8, time);
      tone.detune.linearRampToValueAtTime(3, time + .135);
      tone.detune.linearRampToValueAtTime(last ? -21 : -4, end);
      filter.frequency.linearRampToValueAtTime(700 + 2.45 * hz(note), time + .08);
      vibrato.frequency.linearRampToValueAtTime(4.35 + (note % 4) * .17, time + .18);
      depth.gain.setValueAtTime(1, time + duration * .23);
      depth.gain.linearRampToValueAtTime(duration > 1 ? 9 : 2, time + duration * .68);
      depth.gain.linearRampToValueAtTime(last ? 0 : 1, end);
      gain.linearRampToValueAtTime(peak, time + Math.min(duration * .35, first ? .16 : .095));
      gain.linearRampToValueAtTime(peak * .81, time + duration * .445);
      gain.linearRampToValueAtTime(peak * .874, end - Math.min(last ? .735 : .11, duration * .31));
      gain.linearRampToValueAtTime(last ? 0 : peak * .61, end);
      time = end;
    }
    voice([tone, air, vibrato], envelope, [depth, airGain, filter, tremolo], start, time);
    // Let the last string die away beneath the next melody on the same audio clock.
    if (pedal) backing(pedal, start, time - start + release, .045 * level, false);
    for (const [beat, pitch] of strings) backing(pitch, start + beat * MUSIC_BEAT, 3.25, .063 * level, true);
    return time + notes[notes.length - 1][1] * MUSIC_BEAT;
  }

  function stop() {
    for (const cancel of voices) cancel();
    room?.disconnect();
    room = null;
  }
  return { playPhrase, stop };
}

export function createMusic({
  AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext,
  win = globalThis.window, doc = globalThis.document,
  firstTune = Math.floor(Math.random() * TUNES.length),
} = {}) {
  let context, instrument, timer, nextTime = 0, tune = firstTune, cursor = 0;
  let enabled = true, foreground = true, unlocked = false, disposed = false;
  let running = false, generation = 0;
  const canPlay = () => enabled && foreground && unlocked && !doc?.hidden && !disposed;

  function stop() {
    if (!running) return;
    generation++;
    running = false;
    clearTimeout(timer);
    instrument?.stop();
    context?.suspend().catch(() => {});
  }

  // Web Audio times all notes. Wake JavaScript once per phrase, ahead of the next breath.
  function schedule() {
    if (!running || !canPlay()) return;
    const ahead = 1.5;
    if (nextTime <= context.currentTime + ahead) {
      const start = Math.max(nextTime, context.currentTime + .06);
      nextTime = instrument.playPhrase(TUNES[tune][cursor++], start);
      if (cursor === TUNES[tune].length) {
        cursor = 0;
        tune = (tune + 1) % TUNES.length;
      }
    }
    const wait = (nextTime - context.currentTime - ahead) * 1000;
    timer = setTimeout(schedule, Math.max(50, wait));
  }

  async function start() {
    if (running || !canPlay() || !AudioContext) return;
    const request = ++generation;
    running = true;
    try {
      context ||= new AudioContext();
      await context.resume();
      if (request !== generation || !canPlay()) return;
      if (!instrument) {
        const master = context.createGain();
        master.gain.value = MUSIC_VOLUME;
        master.connect(context.destination);
        instrument = createKuraiInstrument(context, master);
      }
      nextTime = context.currentTime + .1;
      schedule();
    } catch {
      if (request === generation) stop();
    }
  }

  const unlock = () => { unlocked = true; start(); };
  const visibility = () => { if (doc.hidden) stop(); else start(); };
  win?.addEventListener('pointerdown', unlock);
  win?.addEventListener('keydown', unlock);
  doc?.addEventListener('visibilitychange', visibility);
  return {
    setEnabled(value) { enabled = !!value; if (enabled) start(); else stop(); },
    setActive(value) { foreground = !!value; if (foreground) start(); else stop(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      context?.close().catch(() => {});
      win?.removeEventListener('pointerdown', unlock);
      win?.removeEventListener('keydown', unlock);
      doc?.removeEventListener('visibilitychange', visibility);
    },
  };
}
