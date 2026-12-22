import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusic,createKuraiInstrument,TUNES,MUSIC_BEAT,MUSIC_VOLUME} from '../src/music.mjs';

function audioFixture({deferResume=false}={}) {
  const counters={resumed:0,suspended:0,started:0,stopped:0,closed:0,disconnected:0};
  const sources=[],nodes=[],resumes=[];
  const parameter=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  function node() {
    const n = { disconnected: 0, connect() {}, disconnect() { n.disconnected++; counters.disconnected++; } };
    nodes.push(n);
    return n;
  }
  function source() {
    const s = {
      ...node(), frequency: parameter(), detune: parameter(), setPeriodicWave() {},
      start(time) { this.startAt = time; counters.started++; },
      stop(time = 0) { this.stopAt = time; counters.stopped++; },
    };
    sources.push(s);
    return s;
  }
  class Context {
    currentTime=0;sampleRate=100;destination={};
    createGain(){return {...node(),gain:parameter()};}
    createOscillator(){return source();}
    createBufferSource(){return source();}
    createPeriodicWave(){return {};}
    createBuffer(count,size){const data=Array.from({length:count},()=>new Float32Array(size));return {getChannelData:i=>data[i]};}
    createBiquadFilter(){return {...node(),frequency:parameter(),Q:parameter()};}
    createConvolver(){return node();}
    resume(){counters.resumed++;return deferResume?new Promise(resolve=>resumes.push(resolve)):Promise.resolve();}
    async suspend(){counters.suspended++;}async close(){counters.closed++;}
  }
  return {Context,counters,sources,nodes,finish:()=>resumes.shift()()};
}

test('music unlocks once, stops when muted or backgrounded and resumes independently of effects',async()=>{
  const win=new EventTarget(),doc=new EventTarget();doc.hidden=false;
  const {Context,counters:c,sources}=audioFixture();const music=createMusic({win,doc,AudioContext:Context});
  try{
    assert.equal(c.started,0);win.dispatchEvent(new Event('pointerdown'));win.dispatchEvent(new Event('keydown'));await Promise.resolve();assert.equal(c.resumed,1);assert(c.started>0);
    music.setEnabled(false);assert(c.stopped>=c.started);const paused=c.started;win.dispatchEvent(new Event('pointerdown'));await Promise.resolve();assert.equal(c.started,paused);
    music.setEnabled(true);await Promise.resolve();assert(c.started>paused);music.setActive(false);const background=c.started;
    win.dispatchEvent(new Event('pointerdown'));await Promise.resolve();assert.equal(c.started,background);
    music.setActive(true);await Promise.resolve();assert(c.started>background);
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));const hidden=c.started;await Promise.resolve();assert.equal(c.started,hidden);
    assert.ok(sources.every(source => source.stopAt === 0));
    assert.equal(c.suspended,3);
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();assert(c.started>hidden);
  }finally{music.dispose();}assert.equal(c.closed,1);
});

test('disposing while audio resumes cannot start voices or restart playback',async()=>{
  const win=new EventTarget(),doc=new EventTarget();doc.hidden=false;
  const {Context,counters:c,finish}=audioFixture({deferResume:true});const music=createMusic({win,doc,AudioContext:Context});
  win.dispatchEvent(new Event('pointerdown'));music.dispose();finish();await Promise.resolve();
  assert.equal(c.started,0);music.setEnabled(true);music.setActive(true);win.dispatchEvent(new Event('keydown'));await Promise.resolve();
  assert.equal(c.resumed,1);assert.equal(c.closed,1);
});

test('a late resume after a quick pause does not schedule a second phrase', async () => {
  const win = new EventTarget(), doc = new EventTarget();
  const { Context, sources, finish } = audioFixture({ deferResume: true });
  const music = createMusic({ win, doc, AudioContext: Context, firstTune: 0 });
  try {
    win.dispatchEvent(new Event('pointerdown'));
    music.setActive(false);
    music.setActive(true);
    finish();
    await Promise.resolve();
    assert.equal(sources.length, 0);
    finish();
    await Promise.resolve();
    assert.equal(sources.length, 3 + 1 + TUNES[0][0].strings.length);
  } finally {
    music.dispose();
  }
});

test('one continuous wind voice per phrase, releasing every node on completion and stop', () => {
  const { Context, sources, nodes } = audioFixture();
  const context = new Context(), instrument = createKuraiInstrument(context, context.destination);
  let time = .1;
  const phrases = TUNES.flat();
  for (const phrase of phrases) {
    const before = sources.length;
    const end = instrument.playPhrase(phrase, time);
    assert.ok(end > time);
    assert.equal(phrase.notes.at(-1)[0], 0);
    assert.ok(phrase.notes.slice(0, -1).every(([pitch, beats]) => pitch > 0 && beats > .2));
    const played = sources.slice(before);
    assert.equal(played.length, 3 + Number(!!phrase.pedal) + phrase.strings.length);
    assert.ok(played.every(s => s.startAt >= time && s.startAt < end && s.stopAt > s.startAt));
    played.forEach(s => s.onended?.());
    time = end;
  }
  assert.ok(time > 390);
  const beats = phrases.flatMap(p => p.notes).reduce((sum, [, count]) => sum + count, 0);
  assert.ok(Math.abs((time - .1) - beats * MUSIC_BEAT) < .001);
  instrument.playPhrase(phrases[0], time);
  instrument.stop();
  sources.forEach(s => s.onended?.());
  assert.ok(nodes.every(n => n.disconnected === 1));
});

test('all three melodies share one clock, with a ringing string across each transition', async t => {
  assert.equal(TUNES.length, 3);
  assert.ok(MUSIC_VOLUME > 0 && MUSIC_VOLUME < .176);
  const { Context, sources, counters } = audioFixture();
  const win = new EventTarget();
  let context, tick;
  class Clock extends Context { constructor() { super(); context = this; } }
  t.mock.method(globalThis, 'setTimeout', (callback, ms) => {
    tick = () => { context.currentTime += ms / 1000; callback(); };
  });
  const music = createMusic({ win, AudioContext: Clock, firstTune: 2 });
  try {
    win.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    let start = .1, index = 0;
    for (const tune of [TUNES[2], TUNES[0], TUNES[1]]) {
      for (const phrase of tune) {
        const flute = sources[index];
        assert.ok(Math.abs(flute.startAt - start) < .001);
        start += phrase.notes.reduce((sum, [, beats]) => sum + beats * MUSIC_BEAT, 0);
        if (phrase === tune.at(-1)) {
          assert.ok(flute.stopAt < start && start - flute.stopAt < 2);
          const string = sources[index + 3];
          assert.ok(string.startAt < flute.stopAt && string.stopAt > start + 1);
        }
        index = sources.length;
        tick();
      }
    }
    assert.ok(Math.abs(sources[index].startAt - start) < .001);
    assert.equal(counters.resumed, 1);
    assert.equal(counters.suspended, 0);
  } finally { music.dispose(); }
});
