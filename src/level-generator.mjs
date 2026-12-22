import { createDictionary, normalizeWord, signature } from './lib/dictionary.mjs';
import { getWordCells } from './levels.mjs';
import {createHardcoreLayout} from './hardcore-layout.mjs';
import {createHardcoreLayoutWithWasm,hashSeed} from './hardcore-layout-wasm.mjs';

export const GENERATOR_VERSION = 6;
const MAX_SPAN = 24;

function randomSource(value) {
  let state = hashSeed(value);
  return () => {
    state += 0x6D2B79F5;
    let next = state;
    next = Math.imul(next ^ next >>> 15, next | 1);
    next ^= next + Math.imul(next ^ next >>> 7, next | 61);
    return ((next ^ next >>> 14) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function boardFor(placements) {
  const board = new Map();
  for (const placement of placements) {
    for (const cell of getWordCells(placement)) {
      const previous = board.get(cell.key);
      if (previous) previous.directions.add(placement.direction);
      else board.set(cell.key, { ...cell, directions: new Set([placement.direction]) });
    }
  }
  return board;
}

function bounds(cells) {
  const rows = cells.map(cell => cell.row);
  const cols = cells.map(cell => cell.col);
  const minRow = Math.min(...rows);
  const minCol = Math.min(...cols);
  return { minRow, minCol, rows: Math.max(...rows) - minRow + 1, cols: Math.max(...cols) - minCol + 1 };
}

function crossingFits(placement, board) {
  const cells = getWordCells(placement);
  const dr = placement.direction === 'down' ? 1 : 0;
  const dc = placement.direction === 'across' ? 1 : 0;
  const first = cells[0];
  const last = cells[cells.length - 1];
  if (board.has(`${first.row - dr},${first.col - dc}`) || board.has(`${last.row + dr},${last.col + dc}`)) return false;
  let intersections = 0;
  for (const cell of cells) {
    const previous = board.get(cell.key);
    if (previous) {
      if (previous.letter !== cell.letter || previous.directions.has(placement.direction)) return false;
      intersections++;
    } else if (board.has(`${cell.row - dc},${cell.col - dr}`) || board.has(`${cell.row + dc},${cell.col + dr}`)) return false;
  }
  const box = bounds([...board.values(), ...cells]);
  return intersections === 1 && box.rows <= 10 && box.cols <= 10;
}

/** Small, independently positioned clusters prevent the same dense rectangle on every level. */
function createClusters(source, random) {
  const pending = shuffle(source, random);
  const clusters = [];
  while (pending.length) {
    const first = pending.shift();
    const placements = [{ ...first, row: 0, col: 0, direction: random() < 0.5 ? 'across' : 'down' }];
    const limit = 2 + Math.floor(random() * 3);
    while (pending.length && placements.length < limit) {
      const board = boardFor(placements);
      const choices = [];
      for (const [pendingIndex, entry] of pending.entries()) {
        const seen = new Set();
        for (const cell of board.values()) {
          for (const [offset, letter] of [...entry.word].entries()) {
            if (letter !== cell.letter) continue;
            for (const direction of ['across', 'down']) {
              if (cell.directions.has(direction)) continue;
              const row = cell.row - (direction === 'down' ? offset : 0);
              const col = cell.col - (direction === 'across' ? offset : 0);
              const key = `${row},${col},${direction}`;
              if (seen.has(key)) continue;
              seen.add(key);
              const placement = { ...entry, row, col, direction };
              if (crossingFits(placement, board)) choices.push({ placement, pendingIndex });
            }
          }
        }
      }
      if (!choices.length) break;
      const choice = choices[Math.floor(random() * choices.length)];
      placements.push(choice.placement);
      pending.splice(choice.pendingIndex, 1);
    }
    const box = bounds([...boardFor(placements).values()]);
    clusters.push({
      rows: box.rows, cols: box.cols,
      words: placements.map(placement => ({ ...placement, row: placement.row - box.minRow, col: placement.col - box.minCol })),
    });
  }
  return shuffle(clusters, random);
}

function detachedFits(cells, board) {
  for (const cell of cells) {
    if (board.has(cell.key)) return false;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (board.has(`${cell.row + dr},${cell.col + dc}`)) return false;
    }
  }
  return true;
}

function packClusters(clusters, random) {
  let placements = clusters[0].words;
  for (const cluster of clusters.slice(1)) {
    const board = boardFor(placements);
    const current = bounds([...board.values()]);
    const cells = [...boardFor(cluster.words).values()];
    const candidates = [];
    // Every direction is considered, including a separate strip above or beside the field.
    const preferredEdge = Math.floor(random() * 4);
    for (let row = current.minRow - cluster.rows - 2; row <= current.minRow + current.rows + 1; row++) {
      for (let col = current.minCol - cluster.cols - 2; col <= current.minCol + current.cols + 1; col++) {
        const translated = cells.map(cell => ({ ...cell, row: cell.row + row, col: cell.col + col, key: `${cell.row + row},${cell.col + col}` }));
        if (!detachedFits(translated, board)) continue;
        const box = bounds([...board.values(), ...translated]);
        if (box.rows > MAX_SPAN || box.cols > MAX_SPAN) continue;
        const edge = row + cluster.rows <= current.minRow ? 0
          : col >= current.minCol + current.cols ? 1
            : row >= current.minRow + current.rows ? 2 : 3;
        const area = box.rows * box.cols;
        const aspectPenalty = Math.abs(box.rows - box.cols) * 3;
        // A random edge preference changes the outline; compactness keeps cells readable.
        const longestSide = Math.max(box.rows, box.cols);
        const score = area + longestSide * longestSide * 0.65 + aspectPenalty
          + (edge === preferredEdge ? -18 : 0) + random() * 22;
        candidates.push({ row, col, score });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    if (!candidates.length) throw new Error('Cannot place every sourced word within the free field');
    const choice = candidates[0];
    placements = placements.concat(cluster.words.map(word => ({ ...word, row: word.row + choice.row, col: word.col + choice.col })));
  }
  const box = bounds([...boardFor(placements).values()]);
  return {
    rows: box.rows, cols: box.cols,
    words: placements.map(placement => ({ ...placement, row: placement.row - box.minRow, col: placement.col - box.minCol })),
  };
}

function compactCrossing(placement, board) {
  const cells = getWordCells(placement);
  const dr = placement.direction === 'down' ? 1 : 0;
  const dc = placement.direction === 'across' ? 1 : 0;
  const first = cells[0];
  const last = cells[cells.length - 1];
  if (board.has(`${first.row - dr},${first.col - dc}`) || board.has(`${last.row + dr},${last.col + dc}`)) return null;
  let intersections = 0;
  for (const cell of cells) {
    const previous = board.get(cell.key);
    if (previous) {
      if (previous.letter !== cell.letter || previous.directions.has(placement.direction)) return null;
      intersections++;
    } else if (board.has(`${cell.row - dc},${cell.col - dr}`) || board.has(`${cell.row + dc},${cell.col + dr}`)) return null;
  }
  const box = bounds([...board.values(), ...cells]);
  if (!intersections || box.rows > MAX_SPAN || box.cols > MAX_SPAN) return null;
  return { box, intersections };
}

/** Grow each connected field until no remaining word fits; detached groups are a last resort. */
function createCompactClusters(source, random) {
  const pending = shuffle(source, random).sort((a, b) => [...b.word].length - [...a.word].length);
  const clusters = [];
  while (pending.length) {
    const first = pending.shift();
    const placements = [{ ...first, row: 0, col: 0, direction: random() < 0.5 ? 'across' : 'down' }];
    while (pending.length) {
      const board = boardFor(placements);
      const choices = [];
      for (const [pendingIndex, entry] of pending.entries()) {
        const seen = new Set();
        for (const cell of board.values()) {
          for (const [offset, letter] of [...entry.word].entries()) {
            if (letter !== cell.letter) continue;
            for (const direction of ['across', 'down']) {
              if (cell.directions.has(direction)) continue;
              const row = cell.row - (direction === 'down' ? offset : 0);
              const col = cell.col - (direction === 'across' ? offset : 0);
              const key = `${row},${col},${direction}`;
              if (seen.has(key)) continue;
              seen.add(key);
              const placement = { ...entry, row, col, direction };
              const crossing = compactCrossing(placement, board);
              if (!crossing) continue;
              const { box, intersections } = crossing;
              const score = box.rows * box.cols + Math.max(box.rows, box.cols) ** 2 * 0.3
                - intersections * 25 + random() * 3;
              choices.push({ placement, pendingIndex, score });
            }
          }
        }
      }
      if (!choices.length) break;
      choices.sort((a, b) => a.score - b.score);
      const choice = choices[0];
      placements.push(choice.placement);
      pending.splice(choice.pendingIndex, 1);
    }
    const box = bounds([...boardFor(placements).values()]);
    clusters.push({
      rows: box.rows, cols: box.cols,
      words: placements.map(placement => ({ ...placement, row: placement.row - box.minRow, col: placement.col - box.minCol })),
    });
  }
  return shuffle(clusters, random);
}

function createCompactLayout(source, seed, fallback, fallbackComponents) {
  // Connectivity takes priority; every area/shape penalty fits below one component's weight.
  const scoreFor = (layout, components) => components * 10000 + layout.rows * layout.cols
    + Math.max(layout.rows, layout.cols) ** 2 * 0.3;
  let best = fallback;
  let bestScore = scoreFor(fallback, fallbackComponents);
  for (let attempt = 0; attempt < 8; attempt++) {
    const random = randomSource(`${seed}:${attempt}`);
    const clusters = createCompactClusters(source, random);
    let candidate;
    try {
      candidate = packClusters(clusters, random);
    } catch {
      // Another starting direction/order can fit when this greedy candidate cannot be packed.
      continue;
    }
    const score = scoreFor(candidate, clusters.length);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

const validLevelId = id => Number.isSafeInteger(id) && id >= 1;
export const minWordLengthForRack = rackLength => rackLength <= 5 ? 2 : rackLength === 6 ? 3 : 4;
import {maxWordLengthForLevel,hardcoreMaxWordLengthForLevel,rackSizesForLevel} from './difficulty.mjs';
export {maxWordLengthForLevel} from './difficulty.mjs';
export function getRackCategory(id, seed='bashkir-words') {
  if(!validLevelId(id))throw new RangeError('Level number must be a positive safe integer');
  const sizes=rackSizesForLevel(id),block=Math.floor((id-1)/sizes.length);
  return shuffle(sizes,randomSource(`${seed}:sizes:2:${sizes.join(',')}:${block}`))[(id-1)%sizes.length];
}

/** The historical reward ledger needs the same target list without laying out a grid. */
export function classicTargets(pool, lexicon) {
  const additions = (lexicon.additionalWords || []).filter(word =>
    word.length >= pool.minWordLength && lexicon.canBuild(word, pool.letters) &&
    !pool.words.some(entry => entry.word === word));
  if (!additions.length) return pool.words;
  return [
    ...pool.words.filter(entry => entry.word.length === pool.letters.length),
    ...additions.map(word => ({word, entryId: lexicon.getEntry(word).id})),
    ...pool.words.filter(entry => entry.word.length !== pool.letters.length),
  ].slice(0, 12);
}

// Ten reviews in a hundred. Each revisits a different rack after 29 levels.
// The gap is not divisible by seven, so a review never points at another review.
function reviewSource(id) {
  const position = (id - 1) % 100 + 1;
  return position >= 34 && (position - 34) % 7 === 0 ? id - 29 : id;
}

export function createClassicPoolSelector(poolData, {
  seed = 'bashkir-words', applyLevelDifficulty = true, legacyOrderThroughLevel = 0,
} = {}) {
  const groups = new Map();
  for (const pool of poolData.pools) {
    const size = pool.letters.length;
    if (!groups.has(size)) groups.set(size, []);
    groups.get(size).push(pool);
  }
  const sizes = [...groups.keys()].sort((a,b) => a - b);
  const oldOrder = poolData.orderRevision !== 2 || !applyLevelDifficulty;
  const decks = new Map();

  function legacyPick(id) {
    const {category, block} = draw(id);
    const group = groups.get(category);
    const gaps = poolData.legacyRackGaps?.[category] || [];
    const count = group.length + gaps.length;
    const key = category + ':' + Math.floor(block / count);
    if (!decks.has(key)) {
      if (decks.size >= 24) decks.clear();
      // Retain the indices of other racks when a dictionary update removes a rack.
      const slots = [...group];
      for (const index of gaps) slots.splice(index, 0, group[index % group.length]);
      decks.set(key, shuffle(slots, randomSource(seed + ':pools:2:' + key)));
    }
    return decks.get(key)[block % count];
  }

  const freshDecks = new Map();
  function pick(category, index) {
    if (!freshDecks.has(category)) {
      const deck = shuffle(groups.get(category), randomSource(seed + ':pools:2:' + category + ':0'));
      // When upgrading an advanced campaign, avoid a second copy of the last rack.
      if (legacyOrderThroughLevel > 0) {
        const recent = new Set();
        for (let i = 0; i < Math.min(29, legacyOrderThroughLevel); i++) recent.add(legacyPick(legacyOrderThroughLevel - i));
        deck.sort((a, b) => Number(recent.has(a)) - Number(recent.has(b)));
      }
      freshDecks.set(category, deck);
    }
    const deck = freshDecks.get(category);
    return deck[index % deck.length];
  }

  function draw(id) {
    const allowed = applyLevelDifficulty
      ? rackSizesForLevel(id, poolData.maxWordLength).filter(size => groups.has(size))
      : sizes;
    if (!allowed.length) throw new TypeError('No racks satisfy the stage and minimum eight targets');
    const block = Math.floor((id - 1) / allowed.length);
    const order = shuffle(allowed, randomSource(seed + ':sizes:2:' + allowed.join(',') + ':' + block));
    return {category: order[(id - 1) % allowed.length], block};
  }

  // Count each size independently while the difficulty limits change. After
  // level 100 all sizes are available, so even a distant ID takes constant time.
  const next = new Map(sizes.map(size => [size, 0]));
  const prefix = [];
  function extendPrefix(through) {
    while (prefix.length < through) {
      const id = prefix.length + 1;
      if (id <= legacyOrderThroughLevel) {
        prefix.push(legacyPick(id));
        continue;
      }
      const source = reviewSource(id);
      if (source !== id && source > legacyOrderThroughLevel) {
        prefix.push(prefix[source - 1]);
        continue;
      }
      const {category} = draw(id);
      const index = next.get(category);
      prefix.push(pick(category, index));
      next.set(category, index + 1);
    }
  }

  return function select(id) {
    if (!validLevelId(id)) throw new RangeError('Level number must be a positive safe integer');
    if (oldOrder || id <= legacyOrderThroughLevel) return legacyPick(id);
    if (legacyOrderThroughLevel < 100) extendPrefix(Math.min(id, 100));
    if (id <= 100) return prefix[id - 1];

    const source = reviewSource(id - Math.max(100, legacyOrderThroughLevel));
    const position = (source - 1) % 100 + 1;
    const reviewsBefore = Math.max(0, Math.ceil((position - 34) / 7));
    const rank = Math.floor((source - 1) / 100) * 90 + position - 1 - reviewsBefore;
    const round = Math.floor(rank / sizes.length);
    const category = shuffle(sizes, randomSource(seed + ':sizes:3:' + round))[rank % sizes.length];
    return pick(category, next.get(category) + round);
  };
}

// A single parsed data set is shared by the two game modes. Keep the validation
// result only for that exact pair of data and dictionary objects.
const checkedPools = new WeakMap();
function validatePools(poolData, lexicon, dictionary) {
  if (lexicon && checkedPools.get(poolData) === lexicon) return;
  for (const pool of poolData.pools) {
    if (!Array.isArray(pool.letters) || pool.letters.length < 3 || pool.letters.length > poolData.maxWordLength
      || !Array.isArray(pool.words) || pool.words.length < 8 || pool.words.length > 12
      || !Array.isArray(pool.bonusWords) || pool.bonusWords.length > 3
      || pool.minWordLength !== minWordLengthForRack(pool.letters.length)
      || !pool.words.some(entry => [...entry.word].length === pool.letters.length && signature(entry.word) === pool.letters.join(''))) throw new TypeError('Invalid level pool limits or missing full-rack target');
    const excludedWordLengths = Array.from({ length: pool.minWordLength - 2 }, (_, index) => index + 2);
    if (!Array.isArray(pool.excludedWordLengths) || JSON.stringify(pool.excludedWordLengths) !== JSON.stringify(excludedWordLengths)) {
      throw new TypeError('Invalid excluded word lengths');
    }
    const declared = [...pool.words.map(entry => entry.word), ...pool.bonusWords];
    if (new Set(declared).size !== declared.length || signature(pool.letters.join('')) !== pool.letters.join('')
      || declared.some(word => normalizeWord(word) !== word || [...word].length < pool.minWordLength || !dictionary.canBuild(word, pool.letters))
      || pool.words.some(entry => !dictionary.isTargetCandidate(entry.word) || typeof entry.entryId !== 'string' || !entry.entryId)) {
      throw new TypeError('Level pool contains invalid or unsourced words');
    }
    if (typeof lexicon?.getEntry === 'function') {
      for (const target of pool.words) {
        const entry = lexicon.getEntry(target.word);
        if (!entry || !entry.partsOfSpeech?.includes('noun') || entry.id !== target.entryId || normalizeWord(entry.display || entry.word) !== target.word
          || !entry.definitions?.ru?.some(meaning => typeof meaning?.text === 'string' && meaning.text.trim())) {
          throw new TypeError('Level pool target must retain its original entry ID and Russian meaning');
        }
      }
    }
  }
  checkedPools.set(poolData, lexicon);
}

/** Only sourced nouns, with a deterministic probability deck and stage limits. */
export function createLevelProvider(poolData, lexicon, {
  seed = 'bashkir-words', generatorVersion = poolData?.generatorVersion,
  layoutVersion = 2, legacyLayoutThroughLevel = 0, legacyOrderThroughLevel = 0, includeLocalWords = true, applyLevelDifficulty = true, hardcore = false, hardcoreRack,
} = {}) {
  if (![1, 2].includes(layoutVersion)) throw new RangeError('Unsupported layout version');
  if (!Number.isSafeInteger(legacyOrderThroughLevel) || legacyOrderThroughLevel < 0) throw new RangeError('Invalid order boundary');
  if (!Number.isSafeInteger(legacyLayoutThroughLevel) || legacyLayoutThroughLevel < 0) throw new RangeError('Legacy layout boundary must be a nonnegative safe integer');
  if(generatorVersion!==6 || poolData?.schemaVersion!=='6.0.0' || poolData.partOfSpeech!=='noun' || !Number.isSafeInteger(poolData.maxWordLength) || poolData.maxWordLength<9 || poolData.maxWordLength>12 || !poolData.pools?.length)throw new TypeError('Expected noun level pools');
  const dictionary = lexicon?.dictionary || (typeof lexicon?.hasWord === 'function' ? lexicon : createDictionary(lexicon));
  const pools = poolData.pools;
  const order = poolData.orderRevision === 2 ? {orderRevision: 2, legacyOrderThroughLevel} : {};
  validatePools(poolData, lexicon, dictionary);

  const campaignSeed = String(seed);
  const select = hardcore ? null : createClassicPoolSelector(poolData, {seed: campaignSeed, applyLevelDifficulty, legacyOrderThroughLevel});
  const cache = new Map();
  const hardcoreIndexes=hardcore?pools.map((pool,index)=>({pool,index})).filter(({pool})=>Number.isSafeInteger(pool.hardcoreWordCount)&&pool.hardcoreWordCount>=30).map(({index})=>index):[];
  if(hardcore&&!hardcoreIndexes.length)throw new TypeError('Hardcore requires eligible racks with at least 30 targets');
  let pinned;
  if (hardcore && validLevelId(hardcoreRack?.id) && typeof hardcoreRack.letters === 'string') {
    const cap = hardcoreMaxWordLengthForLevel(hardcoreRack.id, poolData.maxWordLength);
    const letters = [...hardcoreRack.letters].sort().join('');
    pinned = hardcoreIndexes.map(i => pools[i]).find(pool =>
      pool.letters.length <= cap && [...pool.letters].sort().join('') === letters);
  }
  const hardcoreOrders=new Map();
  const hasLevel = validLevelId;
  function getLevel(id) {
    if (!hasLevel(id)) throw new RangeError('Level number must be a positive safe integer');
    if (cache.has(id)) return cache.get(id);
    if(hardcore){
      const cap=hardcoreMaxWordLengthForLevel(id,poolData.maxWordLength);
      const indexes=hardcoreIndexes.filter(index=>pools[index].letters.length<=cap);
      if(!indexes.length)throw new TypeError('No eligible hardcore racks within the length limit');
      const cycle=Math.floor((id-1)/indexes.length),key=`${cap}:${cycle}`;
      if(!hardcoreOrders.has(key)){hardcoreOrders.clear();hardcoreOrders.set(key,shuffle(indexes,randomSource(`${campaignSeed}:hardcore:2:pools:${key}`)));}
      const pool = pinned && hardcoreRack.id === id ? pinned
        : pools[hardcoreOrders.get(key)[(id-1)%indexes.length]];
      const words=lexicon.findWords(pool.letters,{minLength:2,targetsOnly:true});
      if(words.length<30||words.length!==pool.hardcoreWordCount)throw new TypeError('Outdated hardcore rack index');
      const entries=words.map(word=>({word,entryId:lexicon.getEntry(word).id}));
      const layoutSeed=`${campaignSeed}:hardcore:2:${id}`;
      const layout=createHardcoreLayoutWithWasm(entries,layoutSeed) ?? createHardcoreLayout(entries,randomSource(layoutSeed));
      const bonusWords=lexicon.findWords(pool.letters,{minLength:2}).filter(word=>!lexicon.isTargetCandidate(word)).slice(0,3);
      const level=Object.freeze({id,title:'Хардкор',mode:'hardcore',letters:Object.freeze(shuffle(pool.letters,randomSource(`${campaignSeed}:hardcore:rack:${id}`))),words:Object.freeze(layout.words.map(Object.freeze)),bonusWords:Object.freeze(bonusWords),rows:layout.rows,cols:layout.cols,layout:'free',difficultyRevision:applyLevelDifficulty?2:0,generatorVersion:GENERATOR_VERSION,layoutVersion:2,minWordLength:2,excludedWordLengths:Object.freeze([])});
      cache.set(id,level);if(cache.size>8)cache.delete(cache.keys().next().value);return level;
    }
    const pool = select(id);
    const random = randomSource(`${GENERATOR_VERSION}:${campaignSeed}:${id}`);
    // Keep the original random stream for rack order, independently of how cells are arranged.
    const clusters = createClusters(pool.words, random);
    const legacyLayout = packClusters(clusters, random);
    const letters = shuffle(pool.letters, random);
    const currentLayoutVersion = layoutVersion === 1 || id <= legacyLayoutThroughLevel ? 1 : 2;
    let layout = currentLayoutVersion === 1 ? legacyLayout
      : createCompactLayout(pool.words, `${GENERATOR_VERSION}:${campaignSeed}:${id}:layout:2`, legacyLayout, clusters.length);
    const words = includeLocalWords ? classicTargets(pool, lexicon) : pool.words;
    if (words !== pool.words) {
      const fallback = packClusters(createCompactClusters(words, randomSource(`${campaignSeed}:${id}:local-fallback`)),
        randomSource(`${campaignSeed}:${id}:local-pack`));
      layout = createCompactLayout(words, `${GENERATOR_VERSION}:${campaignSeed}:${id}:local-words:1`, fallback, words.length);
    }
    const level = Object.freeze({
      id, title: 'Башкирские слова', letters: Object.freeze(letters),
      words: Object.freeze(layout.words.map(word => Object.freeze(word))),
      bonusWords: Object.freeze([...pool.bonusWords]), rows: layout.rows, cols: layout.cols,
      layout: 'free', difficultyRevision:applyLevelDifficulty?2:0, generatorVersion: GENERATOR_VERSION, layoutVersion: currentLayoutVersion, minWordLength: pool.minWordLength,
      ...(poolData.orderRevision === 2 ? {orderRevision: 2} : {}),
      excludedWordLengths: Object.freeze([...pool.excludedWordLengths]),
    });
    cache.set(id, level);
    if (cache.size > 8) cache.delete(cache.keys().next().value);
    return level;
  }
  return Object.freeze({ getLevel, hasLevel, size: Infinity, poolCount: pools.length,
    freshCampaign: () => createLevelProvider(poolData, lexicon, {seed, includeLocalWords, applyLevelDifficulty}),
    ...(pinned ? {
      hardcoreRack: {id: hardcoreRack.id, letters: hardcoreRack.letters},
      withoutHardcoreRack: () => createLevelProvider(poolData, lexicon, {seed, hardcore: true}),
    } : {}),
    ...order, mode:hardcore?'hardcore':'classic',rulesRevision:hardcore?2:0,seed: campaignSeed, datasetRevision:poolData.datasetRevision, generatorVersion: GENERATOR_VERSION, layoutVersion, legacyLayoutThroughLevel,wordRevision:includeLocalWords?1:0,difficultyRevision:applyLevelDifficulty?2:0,
    legacyThroughLevel:0, legacyV3ThroughLevel:0, maxWordLength:poolData.maxWordLength,
    probabilityDeckSize: 10 });
}
