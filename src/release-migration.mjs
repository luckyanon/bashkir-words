import {createLexicon} from './dictionary-service.mjs';
import {classicTargets, createClassicPoolSelector, createLevelProvider} from './level-generator.mjs';
import {canBuildWord} from './lib/dictionary.mjs';
import {alignBonusWords} from './game.mjs';
import {getWordCells} from './levels.mjs';
import {layoutOptionsForSave} from './layout-migration.mjs';

export const PREVIOUS_DATASET = 'nouns-2026-10-19-rules-2';
const ROLLBACK_DATASET = 'd27580521c9b9ef8';
const HISTORY_FILES = {
  [PREVIOUS_DATASET]: '2.9.0.json',
  'nouns-2026-11-01-review-1': '2.9.4.json',
  '3e289d7b8e8e501e': '2.9.5.json',
  '0f4edc6e8c823fa9': '2.10.0.json',
  '6987d31ccbc93291': '2.10.2.json',
  'dd0523ec354e3366': '2.10.3.json',
  [ROLLBACK_DATASET]: '2.10.5.json',
};
const validThrough = value => Number.isSafeInteger(value) && value > 0;
function savedLayouts(saved) {
  if (Array.isArray(saved?.bonusLayouts)) return saved.bonusLayouts.filter(item =>
    item && HISTORY_FILES[item.datasetRevision] && validThrough(item.throughLevel)).slice(0, 8);
  return validThrough(saved?.bonusLayoutThroughLevel)
    ? [{datasetRevision: PREVIOUS_DATASET, throughLevel: saved.bonusLayoutThroughLevel}] : [];
}
export function releaseHistoryFiles(saved) {
  if (saved?.generatorVersion !== 6) return [];
  return [...new Set([saved.datasetRevision, ...savedLayouts(saved).map(item => item.datasetRevision)]
    .map(revision => HISTORY_FILES[revision]).filter(Boolean))];
}
export const needsReleaseHistory = saved => releaseHistoryFiles(saved).length > 0;

// Archives only interpret old coordinates and reward slots. They never become
// the playable dictionary. Multiple updates compose their slot layouts in order.
export function restoreRelease(saved, provider, lexicon, history) {
  if (!needsReleaseHistory(saved)) return {saved, provider, changed:false};
  const histories = new Map((history.histories || [history]).map(item => [item.raw.datasetRevision, item]));
  const selectors = new Map();
  function archive(revision) {
    const data = histories.get(revision);
    if (!data) throw new Error('Missing dictionary migration history: ' + revision);
    return data;
  }
  function archivedBonuses(revision, id) {
    const {raw, pools, removedEntries} = archive(revision);
    if (!selectors.has(revision)) {
      selectors.set(revision, createClassicPoolSelector(pools, {
        seed: provider.seed, legacyOrderThroughLevel: Number.MAX_SAFE_INTEGER,
      }));
    }
    const pool = selectors.get(revision)(id);
    const {letters, minWordLength, bonusWords} = pool;
    // Reuse the live word index. Rebuilding seven historical indexes on the
    // first bonus is expensive; only removed entries are absent from this one.
    const candidates = new Set(lexicon.findWords(letters, {minLength:minWordLength}));
    for (const {display} of removedEntries) {
      if (display.length >= minWordLength && display.length <= letters.length && canBuildWord(display, letters)) {
        candidates.add(display);
      }
    }
    for (const {word} of classicTargets(pool, lexicon)) candidates.delete(word);
    // v2 slots 0..2 are reserved. Extras follow dictionary order within each length.
    const extras = raw.targetWords.filter(word => candidates.has(word)).sort((a,b) => a.length - b.length);
    return [...bonusWords, ...Array(3 - bonusWords.length).fill(null), ...extras];
  }
  const layouts = savedLayouts(saved).map(item => ({...item}));
  const migrating = !!HISTORY_FILES[saved.datasetRevision] && saved.datasetRevision !== provider.datasetRevision;
  if (migrating) {
    const throughLevel = Math.max(saved.currentLevel||1, saved.maxUnlocked||1);
    const last = layouts[layouts.length - 1];
    if (last?.datasetRevision === saved.datasetRevision) last.throughLevel = Math.max(last.throughLevel, throughLevel);
    else layouts.push({datasetRevision:saved.datasetRevision, throughLevel});
  }
  const wrapped = {...provider, bonusLayouts:layouts, legacyBonusWords(id) {
    let active = null;
    const identities = [];
    for (const layout of layouts) if (id <= layout.throughLevel) {
      const words = archivedBonuses(layout.datasetRevision, id);
      // Reconstruct the original slot numbers, including duplicates allocated
      // by older releases. Keep each slot's identity even while it is hidden.
      active = active ? alignBonusWords(active, words) : words;
      identities.push(...active.slice(identities.length));
    }
    return active ? identities : null;
  }};
  if (!migrating) return {saved, provider:wrapped, changed:false};
  const old = archive(saved.datasetRevision), result = JSON.parse(JSON.stringify(saved));
  const oldLexicon = createLexicon(old.raw, {entries:[...lexicon.entriesById.values(), ...old.removedEntries]});
  const oldProvider = createLevelProvider(old.pools, oldLexicon, {seed:provider.seed, ...layoutOptionsForSave(saved,6)});
  function remap(progress, before, after) {
    if (!progress || JSON.stringify(before.words) === JSON.stringify(after.words)) return;
    // Old releases did not record chronology. Retain their available order
    // before clearing solved coordinates; the game filters it after remapping.
    if (!Array.isArray(progress.foundOrder)) progress.foundOrder = [...(progress.solved || []), ...(progress.bonus || [])];
    const shown = new Set(progress.revealed||[]), positions = new Map();
    for (const word of before.words) positions.set(word.word, getWordCells(word).map(cell => shown.has(cell.key)));
    const revealed = new Set();
    for (const word of after.words) getWordCells(word).forEach((cell,i) => {
      if (positions.get(word.word)?.[i]) revealed.add(cell.key);
    });
    // Compensate paid letters on removed/replaced words without losing hints.
    const keys = new Set(after.words.flatMap(word => getWordCells(word).map(cell => cell.key)));
    const completed = progress.completed && (progress.rewarded ||
      before.words.every(word => getWordCells(word).every(cell => shown.has(cell.key))));
    // An unfinished board must retain a move, even if the new grid is smaller.
    const desired = completed ? keys.size : Math.min(shown.size, keys.size - 1);
    if (!completed && revealed.size === keys.size) revealed.delete([...revealed].pop());
    for (const word of after.words) for (const cell of getWordCells(word)) if (revealed.size < desired) revealed.add(cell.key);
    progress.revealed = [...revealed]; progress.solved = [];
  }
  for (const [id, progress] of Object.entries(result.levels||{})) {
    if (provider.hasLevel(Number(id))) remap(progress, oldProvider.getLevel(Number(id)), provider.getLevel(Number(id)));
  }
  if (result.hardcore) {
    const before = createLevelProvider(old.pools, oldLexicon, {seed:provider.seed+':hardcore',hardcore:true});
    const id = result.hardcore.currentLevel;
    const oldBoard = before.getLevel(id);
    // Removing a single pool reshuffles the whole hardcore deck. Carry only the
    // active rack across the update, subject to the live provider's validation.
    const hardcoreRack = saved.datasetRevision === ROLLBACK_DATASET
      ? {id, letters: oldBoard.letters.join('')} : undefined;
    const after = createLevelProvider(history.currentPools, lexicon, {
      seed: provider.seed + ':hardcore', hardcore: true, hardcoreRack,
    });
    if (after.hardcoreRack) result.hardcore.rackOverride = {...after.hardcoreRack};
    else delete result.hardcore.rackOverride;
    remap(result.hardcore.progress, oldBoard, after.getLevel(id));
    result.hardcore.datasetRevision = provider.datasetRevision;
  }
  result.datasetRevision = provider.datasetRevision;
  result.bonusLayouts = layouts;
  delete result.bonusLayoutThroughLevel;
  return {saved:result, provider:wrapped, changed:true};
}
