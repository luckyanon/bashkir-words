const positive = value => Number.isSafeInteger(value) && value > 0 && value < Number.MAX_SAFE_INTEGER;
const boundary = value => positive(value) ? value : 0;

// Preserve both coordinates and rack selection for levels the player has seen.
export function layoutOptionsForSave(saved, generatorVersion = 6) {
  if (!saved || saved.generatorVersion !== generatorVersion) {
    return {layoutVersion: 2, legacyLayoutThroughLevel: 0};
  }
  let unlocked = Math.max(1, boundary(saved.currentLevel), boundary(saved.maxUnlocked));
  for (const range of Array.isArray(saved.completedRanges) ? saved.completedRanges : []) {
    if (positive(range?.[1])) unlocked = Math.max(unlocked, range[1] + 1);
  }
  return {
    layoutVersion: 2,
    legacyLayoutThroughLevel: saved.layoutVersion === 2 ? boundary(saved.legacyLayoutThroughLevel) : unlocked,
    legacyOrderThroughLevel: saved.orderRevision === 2 ? boundary(saved.legacyOrderThroughLevel) : unlocked,
  };
}
