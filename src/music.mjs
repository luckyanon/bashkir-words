/** Kurai-inspired melody in G minor pentatonic. */
export const MUSIC_BEAT = 60 / 62;
export const MUSIC_VOLUME = .176;

// Each line takes one breath. Melody: [MIDI pitch, beats, grace note]; 0 is a rest.
// The drone follows the phrase; isolated string attacks use [beat, MIDI pitch].
function line(drone, level, notes, strings = []) {
  return { drone, level, notes, strings };
}

export const PHRASES = [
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
    [60,.59], [62,1.75], [67,1.65,65], [62,.72], [60,.56], [58,.34], [60,.38], [55,4.2,58], [0,5.8],
  ], [[1.5,50], [4.9,48], [7,43], [9.5,50], [10.4,55]]),
];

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
  const flute = wave([0,1,.148,.085,.036,.027,.014,.006,.003]);
  const throat = wave([0,1,.36,.33,.13,.09,.08,.05,.024,.016]);
  const string = wave([0,1,.49,.28,.07,.17,.08,.018,.026,.008]);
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
    tone.setPeriodicWave(pluck ? string : throat);
    tone.frequency.value = hz(note);
    tone.detune.setValueAtTime(pluck ? 7 : -4, start);
    tone.detune.linearRampToValueAtTime(1, start + (pluck ? .17 : duration * .45));
    tone.detune.linearRampToValueAtTime(-4, start + duration);
    const gain = envelope.gain;
    gain.setValueAtTime(0, start);
    gain.linearRampToValueAtTime(level, start + (pluck ? .019 : duration * .27));
    if (pluck) {
      gain.exponentialRampToValueAtTime(.0001, start + duration - .035);
    } else {
      gain.linearRampToValueAtTime(level * .76, start + duration * .7);
    }
    gain.linearRampToValueAtTime(0, start + duration);
    tone.connect(envelope);
    voice([tone], envelope, [], start, start + duration);
  }

  function playPhrase({ notes, drone, strings, level }, start) {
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
    airGain.gain.value = .18;
    air.connect(filter);
    filter.connect(airGain);
    airGain.connect(envelope);
    tremolo.gain.value = .00074 * level;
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
      const register = Math.min(1.13, 1.05 - (note - 62) * .022);
      const peak = .118 * level * register * Math.min(1, .72 + .26 * duration);
      if (first) tone.frequency.setValueAtTime(hz(grace || note), time);
      else tone.frequency.exponentialRampToValueAtTime(hz(grace || note), time + .029);
      if (grace) {
        tone.frequency.setValueAtTime(hz(grace), time + .075);
        tone.frequency.exponentialRampToValueAtTime(hz(note), time + .108);
      }
      tone.frequency.setValueAtTime(hz(note), end);
      tone.detune.setValueAtTime(first ? -28 : -8, time);
      tone.detune.linearRampToValueAtTime(3, time + .135);
      tone.detune.linearRampToValueAtTime(last ? -21 : -4, end);
      filter.frequency.linearRampToValueAtTime(700 + 2.45 * hz(note), time + .08);
      vibrato.frequency.linearRampToValueAtTime(4.35 + (note % 4) * .17, time + .18);
      depth.gain.setValueAtTime(1, time + duration * .23);
      depth.gain.linearRampToValueAtTime(duration > 1 ? 11 : 2, time + duration * .68);
      depth.gain.linearRampToValueAtTime(last ? 0 : 1, end);
      gain.linearRampToValueAtTime(peak, time + Math.min(duration * .35, first ? .16 : .095));
      gain.linearRampToValueAtTime(peak * .745, time + duration * .445);
      gain.linearRampToValueAtTime(peak * .874, end - Math.min(last ? .735 : .11, duration * .31));
      gain.linearRampToValueAtTime(last ? 0 : peak * .61, end);
      time = end;
    }
    voice([tone, air, vibrato], envelope, [depth, airGain, filter, tremolo], start, time);
    if (drone) backing(drone, start, time - start + 1.26, .055 * level, false);
    for (const [beat, pitch] of strings) backing(pitch, start + beat * MUSIC_BEAT, 2.85, .078 * level, true);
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
} = {}) {
  let context, instrument, timer, nextTime = 0, cursor = 0;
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
      nextTime = instrument.playPhrase(PHRASES[cursor], start);
      cursor = (cursor + 1) % PHRASES.length;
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
