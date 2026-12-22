import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createClassicPoolSelector, createLevelProvider} from '../src/level-generator.mjs';
import {createLexicon} from '../src/dictionary-service.mjs';
import {validateLevels} from '../src/levels.mjs';

const load = async name => JSON.parse(await readFile(new URL('../public/data/' + name + '.json', import.meta.url)));
const [pools, raw, full, archive] = await Promise.all(
  ['level-pools', 'game-lexicon.nouns', 'nouns.full', 'migrations/2.10.5'].map(load));
const signature = list => list.map(item => item.word).sort().join('|');

test('ten spaced reviews in each hundred levels, including after difficulty changes', () => {
  for (const seed of ['bashkir-words', '1794600000000-1', 'classic-seed-3', 'classic-seed-4']) {
    const select = createClassicPoolSelector(pools, {seed});
    const seen = new Map();
    for (let start = 1; start <= 1000; start += 100) {
      const sets = new Set();
      for (let id = start; id < start + 100; id++) {
        const words = signature(select(id).words);
        if (seen.has(words)) assert.ok(id - seen.get(words) >= 29);
        seen.set(words, id);
        sets.add(words);
      }
      assert.equal(sets.size, 90);
    }
    const distant = select(1_000_000);
    assert.deepEqual(createClassicPoolSelector(pools, {seed})(1_000_000), distant);
  }
});

test('the campaign validator accepts reviews but rejects adjacent repetitions', () => {
  const lexicon = createLexicon(raw, full);
  const provider = createLevelProvider(pools, lexicon);
  const levels = Array.from({length: 100}, (_, i) => provider.getLevel(i + 1));
  assert.equal(new Set(levels.map(level => signature(level.words))).size, 90);
  assert.deepEqual(validateLevels(levels, lexicon).errors, []);
  levels[1] = {...levels[0], id: 2};
  assert.equal(validateLevels(levels, lexicon).valid, false);
});

test('upgrading preserves surviving old racks and avoids consecutive repeats at the boundary', () => {
  const seed = '1794600000000-1';
  const previous = createClassicPoolSelector(archive.pools, {seed});
  const available = new Set(pools.pools.map(pool => pool.letters.join('')));
  for (const limit of [1, 21, 40, 100, 170, 450, 500, 1010]) {
    const select = createClassicPoolSelector(pools, {seed, legacyOrderThroughLevel: limit});
    const key = pool => pool.letters.join('');
    for (let i = 1; i <= limit; i++) {
      const rack = key(previous(i));
      if (available.has(rack)) assert.equal(key(select(i)), rack);
    }
    assert.notEqual(key(select(limit)), key(select(limit + 1)));
    const next = Array.from({length: 100}, (_, i) => key(select(limit + i + 1)));
    assert.ok(new Set(next).size >= 85);
  }
});
