import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createLexicon} from '../src/dictionary-service.mjs';
import {createLevelProvider} from '../src/level-generator.mjs';
import {createGame,classicBonusWords} from '../src/game.mjs';
import {restoreRelease,needsReleaseHistory,releaseHistoryFiles} from '../src/release-migration.mjs';
import {createStorage,STORAGE_KEY} from '../src/storage.mjs';
import {layoutOptionsForSave} from '../src/layout-migration.mjs';
const load=async name=>JSON.parse(await readFile(new URL('../public/data/'+name,import.meta.url),'utf8'));
const [raw,full,pools,history,reviewHistory,latestHistory,history2100,classicUiHistory,chronologyHistory]=await Promise.all(['game-lexicon.nouns.json','nouns.full.json','level-pools.json','migrations/2.9.0.json','migrations/2.9.4.json','migrations/2.9.5.json','migrations/2.10.0.json','migrations/2.10.2.json','migrations/2.10.3.json'].map(load));
history.currentPools=pools;
const lexicon=createLexicon(raw,full),oldLexicon=createLexicon(history.raw,{entries:[...full.entries,...history.removedEntries]});
const rollback = await load('migrations/2.10.5.json');
const historicalLexicon = archive => createLexicon(archive.raw, {entries: [...full.entries, ...archive.removedEntries]});
const rollbackLexicon = historicalLexicon(rollback);

test('2.9.1–2.9.4 saves retain paid hints, economy and bonus ledgers, including a prior 2.9.0 migration',()=>{
 const middleLexicon=createLexicon(reviewHistory.raw,{entries:[...full.entries,...reviewHistory.removedEntries]});
 for(const upgraded of [false,true]){
  const seed='dictionary-cleanup-'+upgraded;
  const middle=createLevelProvider(reviewHistory.pools,middleLexicon,{seed});
  const middleHard=createLevelProvider(reviewHistory.pools,middleLexicon,{seed:seed+':hardcore',hardcore:true});
  let middleProvider=middle;
  if(upgraded){
   const original=createLevelProvider(history.pools,oldLexicon,{seed});
   middleProvider={...middle,bonusLayoutThroughLevel:100,
    legacyBonusWords:id=>id<=100?classicBonusWords(original.getLevel(id),oldLexicon):null};
  }
  let game=createGame(middleProvider,middleLexicon,null,{hardcoreSource:middleHard});
  game=createGame(middleProvider,middleLexicon,{...game.snapshot(),currentLevel:120,maxUnlocked:120,
   completedRanges:[[1,119]],coins:4000},{hardcoreSource:middleHard});
  // Claim rewards both below and above the old migration boundary.
  for(const id of [100,120]){
   game.replay(id);
   for(const word of classicBonusWords(game.getCurrentLevel(),middleLexicon).filter(Boolean))game.submit(word);
  }
  game.hint();game.hint();game.setMode('hardcore');game.submit(game.getCurrentLevel().words[0].word);
  const saved=game.snapshot(),original=JSON.stringify(saved);
  const current=createLevelProvider(pools,lexicon,{seed}),hard=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
  const resources={histories:[history,reviewHistory],currentPools:pools};
  let migration=restoreRelease(saved,current,lexicon,resources);
  assert(migration.changed);assert.equal(JSON.stringify(saved),original);
  assert.equal(migration.saved.bonusLayouts.length,upgraded?2:1);
  for(let reload=0;reload<3;reload++){
   const restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
   assert.equal(restored.state.coins,saved.coins);assert.equal(restored.state.hintCount,saved.hintCount);
   assert.deepEqual(restored.state.bonusRanges,saved.bonusRanges);
   assert(restored.state.hardcore.progress.revealed.length>=Math.min(saved.hardcore.progress.revealed.length,restored.getBoard().length));
   restored.setMode('classic');
   if(reload===0)assert(restored.getLevelState().revealed.length>=Math.min(saved.levels[120].revealed.length,restored.getBoard().length));
   for(const id of [100,120]){
    restored.replay(id);
    const paid=restored.state.bonusRewards;
    for(const word of saved.levels[id].bonus){
     if(classicBonusWords(restored.getCurrentLevel(),lexicon).includes(word)){
      assert(paid.includes(id+':'+word),id+':'+word);
      assert.equal(restored.submit(word).reward,0);
     }
    }
   }
   restored.setMode('hardcore');
   migration=restoreRelease(restored.snapshot(),current,lexicon,resources);
   assert.equal(migration.changed,false);
  }
 }
});

test('real 2.9.0 campaigns retain economy, purchases, hints, bonus identities and both modes after two reloads',()=>{
  for(const seed of ['review-a','review-b','review-c']){
    const old=createLevelProvider(history.pools,oldLexicon,{seed});
    const oldHard=createLevelProvider(history.pools,oldLexicon,{seed:seed+':hardcore',hardcore:true});
    const initial=createGame(old,oldLexicon,null,{hardcoreSource:oldHard}).snapshot();
    const game=createGame(old,oldLexicon,{...initial,currentLevel:120,maxUnlocked:120,completedRanges:[[1,119]],coins:4000},{hardcoreSource:oldHard});
    game.purchaseBackground('salavat');game.claimDailyGift();game.setSettings({music:false,sound:false});
    for(const word of classicBonusWords(game.getCurrentLevel(),oldLexicon).filter(Boolean).slice(0,4))game.submit(word);
    game.submit(game.getCurrentLevel().words[0].word);game.hint();
    game.setMode('hardcore');game.submit(game.getCurrentLevel().words[0].word);
    const saved=game.snapshot(),original=JSON.stringify(saved);
    const next=createLevelProvider(pools,lexicon,{seed}),hardcore=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
    const migration=restoreRelease(saved,next,lexicon,history);
    assert(migration.changed);assert.equal(JSON.stringify(saved),original);
    let restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hardcore});
    assert.equal(restored.state.currentLevel,120);assert.equal(restored.state.maxUnlocked,120);
    assert.equal(restored.state.coins,saved.coins);assert.deepEqual(restored.state.dailyGift,saved.dailyGift);
    assert.equal(restored.state.hintCount,saved.hintCount);assert.deepEqual(restored.state.backgrounds,saved.backgrounds);
    assert.deepEqual(restored.state.settings,saved.settings);assert.equal(restored.state.mode,'hardcore');
    assert(restored.state.hardcore.progress.revealed.length>=Math.min(saved.hardcore.progress.revealed.length,restored.getBoard().length));
    restored.setMode('classic');
    assert(restored.getLevelState().revealed.length>=Math.min(saved.levels[120].revealed.length,restored.getBoard().length));
    for(const word of saved.levels[120].bonus){const coins=restored.state.coins;restored.submit(word);assert.equal(restored.state.coins,coins);}
    restored.replay(120);
    for(const word of saved.levels[120].bonus){const coins=restored.state.coins;restored.submit(word);assert.equal(restored.state.coins,coins);}
    for(let i=0;i<2;i++){
      const snapshot=restored.snapshot(),reload=restoreRelease(snapshot,next,lexicon,history);
      assert.equal(reload.changed,false);assert(needsReleaseHistory(snapshot));
      restored=createGame(reload.provider,lexicon,reload.saved,{hardcoreSource:hardcore});
      assert.equal(restored.state.coins,snapshot.coins);
      for(const word of saved.levels[120].bonus){const coins=restored.state.coins;restored.submit(word);assert.equal(restored.state.coins,coins);}
    }
  }
});

test('queued saves use immutable revision metadata and read the primary save once per write',async()=>{
  const values=new Map([[STORAGE_KEY,JSON.stringify({version:2,levels:{},datasetRevision:'old'})]]);
  let reads=0;
  const storage=createStorage({get:async key=>{if(key===STORAGE_KEY)reads++;return values.get(key)??null;},set:async(k,v)=>values.set(k,v),remove:async k=>values.delete(k)});
  const state={version:2,levels:{},datasetRevision:'new',generatorVersion:6,layoutVersion:2,wordRevision:1};
  const operation=storage.save(state);state.datasetRevision='mutated';
  assert(await operation);assert.equal(reads,1);
  assert(values.has(`${STORAGE_KEY}:before-dataset-new`));assert(!values.has(`${STORAGE_KEY}:before-dataset-mutated`));
  assert.equal(JSON.parse(values.get(STORAGE_KEY)).datasetRevision,'new');
});


test('2.9.5 update preserves purchases, paid hints and bonus identity across direct and chained upgrades',()=>{
 const resources={histories:[history,reviewHistory,latestHistory],currentPools:pools};
 const previousLexicon=createLexicon(latestHistory.raw,{entries:[...full.entries,...latestHistory.removedEntries]});
 for(const chainLength of [0,1,2]){
  const seed='release-2.10-'+chainLength;
  const current=createLevelProvider(pools,lexicon,{seed});
  const hardcore=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
  const previous=createLevelProvider(latestHistory.pools,previousLexicon,{seed});
  const previousHard=createLevelProvider(latestHistory.pools,previousLexicon,{seed:seed+':hardcore',hardcore:true});
  let priorProvider=previous, initial=null;
  if(chainLength){
   const origin=createLevelProvider(history.pools,oldLexicon,{seed});
   const oldGame=createGame(origin,oldLexicon);
   initial={...oldGame.snapshot(),currentLevel:120,maxUnlocked:120,completedRanges:[[1,119]],coins:5000};
   if(chainLength===2){
    const middleLexicon=createLexicon(reviewHistory.raw,{entries:[...full.entries,...reviewHistory.removedEntries]});
    const middle=createLevelProvider(reviewHistory.pools,middleLexicon,{seed});
    const step=restoreRelease(initial,middle,middleLexicon,{...resources,currentPools:reviewHistory.pools});
    initial=createGame(step.provider,middleLexicon,step.saved).snapshot();
   }
   const migrated=restoreRelease(initial,previous,previousLexicon,{...resources,currentPools:latestHistory.pools});
   priorProvider=migrated.provider;initial=migrated.saved;
  }else initial={...createGame(previous,previousLexicon).snapshot(),currentLevel:120,maxUnlocked:120,completedRanges:[[1,119]],coins:5000};
  const game=createGame(priorProvider,previousLexicon,initial,{hardcoreSource:previousHard});
  game.purchaseBackground('salavat');game.claimDailyGift();game.setSettings({music:false,sound:false});
  for(const word of classicBonusWords(game.getCurrentLevel(),previousLexicon).filter(Boolean))game.submit(word);
  game.hint();game.hint();game.setMode('hardcore');game.submit(game.getCurrentLevel().words[0].word);
  const saved=game.snapshot();assert(releaseHistoryFiles(saved).includes('2.9.5.json'));
  let migration=restoreRelease(saved,current,lexicon,resources);
  assert(migration.changed);assert.equal(migration.saved.bonusLayouts.length,chainLength+1);
  for(let reload=0;reload<3;reload++){
   const restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hardcore});
   assert.equal(restored.state.coins,saved.coins);assert.equal(restored.state.currentLevel,120);
   assert.equal(restored.state.maxUnlocked,120);assert.equal(restored.state.hintCount,saved.hintCount);
   assert.deepEqual(restored.state.dailyGift,saved.dailyGift);assert.deepEqual(restored.state.backgrounds,saved.backgrounds);
   assert.deepEqual(restored.state.settings,saved.settings);assert.deepEqual(restored.state.bonusRanges,saved.bonusRanges);
   assert(restored.state.hardcore.progress.revealed.length>=Math.min(saved.hardcore.progress.revealed.length,restored.getBoard().length));
   restored.setMode('classic');
   if(!reload)assert(restored.getLevelState().revealed.length>=Math.min(saved.levels[120].revealed.length,restored.getBoard().length));
   restored.replay(120);
   for(const word of saved.levels[120].bonus){
    if(classicBonusWords(restored.getCurrentLevel(),lexicon).includes(word))assert(restored.state.bonusRewards.includes('120:'+word),word);
    const before=restored.state.coins;restored.submit(word);assert.equal(restored.state.coins,before);
   }
   for(const entry of latestHistory.removedEntries)assert(!lexicon.hasWord(entry.display),entry.display);
   restored.setMode('hardcore');migration=restoreRelease(restored.snapshot(),current,lexicon,resources);
   assert.equal(migration.changed,false);
  }
 }
});

test('each release archive retains every formerly translated target after later removals',()=>{
 for(const archive of [history,reviewHistory,latestHistory,history2100,classicUiHistory,chronologyHistory,rollback]){
  const historical=createLexicon(archive.raw,{entries:[...full.entries,...archive.removedEntries]});
  assert.equal(historical.targetWords.length,archive.raw.targetWords.length,archive.raw.datasetRevision);
  for(const word of archive.raw.words)assert(historical.getEntry(word),'Missing historical entry: '+word);
 }
});

test('2.10.3 plural cleanup preserves chronology, economy and six historical bonus layouts',()=>{
 const pools = rollback.pools, lexicon = rollbackLexicon;
 const archives=[history,reviewHistory,latestHistory,history2100,classicUiHistory,chronologyHistory];
 const resources={histories:archives,currentPools:pools},seed='release-plural-order',id=902;
 const historicalLexicon=archive=>createLexicon(archive.raw,{entries:[...full.entries,...archive.removedEntries]});
 const previousLexicon=historicalLexicon(chronologyHistory);
 const previous=createLevelProvider(chronologyHistory.pools,previousLexicon,{seed});
 const previousHard=createLevelProvider(chronologyHistory.pools,previousLexicon,{seed:seed+':hardcore',hardcore:true});
 const current=createLevelProvider(pools,lexicon,{seed}),hard=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
 const before=previous.getLevel(id),after=current.getLevel(id);
 const removed=new Set(chronologyHistory.raw.words.filter(word => !lexicon.hasWord(word)));
 const removedTarget=before.words.find(item=>removed.has(item.word))?.word;
 const common=before.words.filter(item=>after.words.some(next=>next.word===item.word)).map(item=>item.word);
 const commonBonus=classicBonusWords(before,previousLexicon).find(word=>word&&classicBonusWords(after,lexicon).includes(word));
 assert.equal(chronologyHistory.raw.datasetRevision,'dd0523ec354e3366');
 assert.equal(removed.size,38);assert(removedTarget&&common.length>=2&&commonBonus);
 assert.notDeepEqual(before.words,after.words,'Exercise a real changed field after plural removal');
 for(const chained of [false,true]){
  let priorProvider=previous,initial;
  if(chained){
   const originalLexicon=historicalLexicon(history),original=createLevelProvider(history.pools,originalLexicon,{seed});
   initial={...createGame(original,originalLexicon).snapshot(),currentLevel:id,maxUnlocked:id,completedRanges:[[1,id-1]],coins:5000};
   for(const archive of archives.slice(1)){
    const nextLexicon=historicalLexicon(archive),next=createLevelProvider(archive.pools,nextLexicon,{seed});
    const step=restoreRelease(initial,next,nextLexicon,{...resources,currentPools:archive.pools});
    assert(step.changed);priorProvider=step.provider;
    initial=createGame(priorProvider,nextLexicon,step.saved).snapshot();
   }
  }else initial={...createGame(previous,previousLexicon).snapshot(),currentLevel:id,maxUnlocked:id,completedRanges:[[1,id-1]],coins:5000};
  const game=createGame(priorProvider,previousLexicon,initial,{hardcoreSource:previousHard});
  game.purchaseBackground('salavat');game.claimDailyGift();game.setSettings({sound:false,music:false,backgroundMotion:false});
  game.submit(common[1]);game.submit(commonBonus);game.submit(removedTarget);game.submit(common[0]);game.hint();game.hint();
  game.setMode('hardcore');
  for(const word of game.getCurrentLevel().words.slice(0,3).reverse())game.submit(word.word);
  const hardBonus=game.getCurrentLevel().bonusWords[0];if(hardBonus)game.submit(hardBonus);
  const saved=game.snapshot(),original=JSON.stringify(saved);
  assert.equal(saved.datasetRevision,'dd0523ec354e3366');
  assert(releaseHistoryFiles(saved).includes('2.10.3.json'));
  let migration=restoreRelease(saved,current,lexicon,resources);
  assert(migration.changed);assert.equal(JSON.stringify(saved),original,'Original backup source stays immutable');
  assert.deepEqual(migration.saved.levels[id].foundOrder,saved.levels[id].foundOrder,'Remap preserves chronology before game sanitization');
  let restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
  for(const key of ['coins','hintCount','currentLevel','maxUnlocked'])assert.equal(restored.state[key],saved[key],key);
  for(const key of ['bonusRanges','completedRanges','settings','backgrounds','dailyGift','economy'])assert.deepEqual(restored.state[key],saved[key],key);
  assert.equal(restored.state.mode,'hardcore');
  const verifyOrder=(progress,prior)=>{
   const available=new Set([...progress.solved,...progress.bonus]);
   const kept=prior.foundOrder.filter(word=>available.has(word));
   assert(kept.length>=2,'Surviving discoveries exercise chronology');
   assert.deepEqual(progress.foundOrder.slice(0,kept.length),kept);
   assert.equal(progress.foundOrder.length,available.size);
   assert.equal(new Set(progress.foundOrder).size,progress.foundOrder.length);
   assert(progress.foundOrder.every(word=>available.has(word)&&!removed.has(word)));
  };
  verifyOrder(restored.getLevelState(),saved.hardcore.progress);
  assert(restored.getLevelState().revealed.length>=Math.min(saved.hardcore.progress.revealed.length,restored.getBoard().length));
  restored.setMode('classic');verifyOrder(restored.getLevelState(),saved.levels[id]);
  assert(restored.getLevelState().foundOrder.includes(commonBonus));
  assert(restored.getLevelState().revealed.length>=Math.min(saved.levels[id].revealed.length,restored.getBoard().length));
  assert.equal(restored.state.bonusLayouts.length,chained?6:1,'All six layouts fit the eight-layout cap');
  if(chained)assert.deepEqual(restored.state.bonusLayouts.map(layout=>layout.datasetRevision),archives.map(archive=>archive.raw.datasetRevision));
  for(const word of removed)assert(!lexicon.hasWord(word),word);
  for(let reload=0;reload<2;reload++){
   const snapshot=restored.snapshot();migration=restoreRelease(snapshot,current,lexicon,resources);assert.equal(migration.changed,false);
   restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
   assert.deepEqual(restored.snapshot(),snapshot,'Reload keeps chronology, all layouts and economy exactly');
  }
  restored.replay(id);let coins=restored.state.coins,result=restored.submit(commonBonus);
  assert.equal(result.type,'bonus');assert.equal(result.reward,0);assert.equal(restored.state.coins,coins);
  assert.deepEqual(restored.getFoundWords(),[commonBonus]);
  result=restored.submit(commonBonus);assert.equal(result.type,'repeat');assert.equal(restored.state.coins,coins);
  migration=restoreRelease(restored.snapshot(),current,lexicon,resources);
  restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
  assert.deepEqual(restored.getFoundWords(),[commonBonus]);
  restored.replay(id);coins=restored.state.coins;assert.equal(restored.submit(commonBonus).reward,0);assert.equal(restored.state.coins,coins);
 }
});

test('2.10.1 preserves changed boards and reward identities after direct and full-chain upgrades',()=>{
 const pools = rollback.pools, lexicon = rollbackLexicon;
 const archives=[history,reviewHistory,latestHistory,history2100];
 const resources={histories:archives,currentPools:pools};
 const historicalLexicon=archive=>createLexicon(archive.raw,{entries:[...full.entries,...archive.removedEntries]});
 const removed=new Set(history2100.raw.words.filter(word => !lexicon.hasWord(word)));
 let replayedBonuses=0,freshBonuses=0;
 for(const chain of [[history2100],[latestHistory,history2100],archives]){
  const seed='release-2.10.1-chain-1';
  const current=createLevelProvider(pools,lexicon,{seed});
  const hard=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
  const previousLexicon=historicalLexicon(history2100);
  const previous=createLevelProvider(history2100.pools,previousLexicon,{seed});
  let id;
  for(let candidate=120;candidate<320;candidate++){
   const before=previous.getLevel(candidate),after=current.getLevel(candidate);
   const finalBonuses=classicBonusWords(after,lexicon).filter(Boolean);
   const common=classicBonusWords(before,previousLexicon).filter(word=>word&&finalBonuses.includes(word));
   if(before.words.some(word=>removed.has(word.word))&&common.length>=2&&finalBonuses.length>=3){id=candidate;break;}
  }
  assert(id,'Need a changed board with surviving bonus words for chain '+chain.length);
  const firstLexicon=historicalLexicon(chain[0]);
  const first=createLevelProvider(chain[0].pools,firstLexicon,{seed});
  const firstHard=createLevelProvider(chain[0].pools,firstLexicon,{seed:seed+':hardcore',hardcore:true});
  const initial={...createGame(first,firstLexicon).snapshot(),currentLevel:id,maxUnlocked:id,
   completedRanges:[[1,id-1]],coins:5000};
  let game=createGame(first,firstLexicon,initial,{hardcoreSource:firstHard});
  game.purchaseBackground('salavat');game.claimDailyGift();game.setSettings({music:false,sound:false,backgroundMotion:false});
  for(let index=0;index<chain.length;index++){
   const archive=chain[index],stageLexicon=historicalLexicon(archive);
   const stageBonuses=classicBonusWords(game.getCurrentLevel(),stageLexicon).filter(Boolean);
   const finalBonuses=classicBonusWords(current.getLevel(id),lexicon).filter(Boolean);
   const bonus=stageBonuses.find(word=>finalBonuses.includes(word))||stageBonuses[0];
   assert(bonus);game.submit(bonus);game.hint();
   game.setMode('hardcore');game.submit(game.getCurrentLevel().words[0].word);
   const saved=game.snapshot(),serialized=JSON.stringify(saved);
   const nextArchive=chain[index+1],nextLexicon=nextArchive?historicalLexicon(nextArchive):lexicon;
   const nextPools=nextArchive?.pools||pools;
   const next=createLevelProvider(nextPools,nextLexicon,{seed});
   const nextHard=createLevelProvider(nextPools,nextLexicon,{seed:seed+':hardcore',hardcore:true});
   const migration=restoreRelease(saved,next,nextLexicon,{...resources,currentPools:nextPools});
   assert(migration.changed);assert.equal(JSON.stringify(saved),serialized,'Migration must not mutate backup source');
   game=createGame(migration.provider,nextLexicon,migration.saved,{hardcoreSource:nextHard});
   assert.equal(game.state.coins,saved.coins);assert.equal(game.state.hintCount,saved.hintCount);
   assert.deepEqual(game.state.bonusRanges,saved.bonusRanges);
   assert.deepEqual(game.state.dailyGift,saved.dailyGift);assert.deepEqual(game.state.backgrounds,saved.backgrounds);
   assert.deepEqual(game.state.settings,saved.settings);assert.equal(game.state.currentLevel,id);
   assert.equal(game.state.maxUnlocked,id);assert.equal(game.state.mode,'hardcore');
   assert(game.getLevelState().revealed.length>=Math.min(saved.hardcore.progress.revealed.length,game.getBoard().length));
   game.setMode('classic');
   assert(game.getLevelState().revealed.length>=Math.min(saved.levels[id].revealed.length,game.getBoard().length));
  }
  assert.equal(game.state.bonusLayouts.length,chain.length);
  assert(releaseHistoryFiles(game.snapshot()).includes('2.10.0.json'));
  for(const word of removed)assert(!lexicon.hasWord(word),'Removed headword '+word);
  const paid=game.state.bonusRewards.filter(key=>key.startsWith(id+':')).map(key=>key.slice(String(id).length+1));
  assert(paid.length,'At least one previously paid bonus must survive');
  for(let reload=0;reload<3;reload++){
   const snapshot=game.snapshot();
   const migration=restoreRelease(snapshot,current,lexicon,resources);
   assert.equal(migration.changed,false);
   game=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
   assert.equal(game.state.coins,snapshot.coins);assert.deepEqual(game.state.bonusRanges,snapshot.bonusRanges);
   game.replay(id);
   for(const word of paid){
    const coins=game.state.coins,result=game.submit(word);
    assert(['bonus','repeat'].includes(result.type),word+' remains a bonus');
    assert.equal(game.state.coins,coins);assert.equal(result.reward||0,0);replayedBonuses++;
   }
   if(!reload){
    const fresh=classicBonusWords(game.getCurrentLevel(),lexicon).find(word=>word&&!game.state.bonusRewards.includes(id+':'+word));
    if(fresh){const coins=game.state.coins,result=game.submit(fresh);assert.equal(result.type,'bonus');assert.equal(result.reward,5);assert.equal(game.state.coins,coins+5);freshBonuses++;paid.push(fresh);}
   }
  }
 }
 assert(replayedBonuses>=9,'Every chain checks paid bonuses after reload and replay');
 assert(freshBonuses>0,'New bonus slots remain payable after preserving old slots');
});

test('shared 2.10.1/2.10.2 revision migrates removed words without losing legacy or explicit found order',()=>{
 // Keep this historical regression tied to its actual 2.10.3 destination;
 // the following release has separate direct and full-chain coverage above.
 const lexicon=createLexicon(chronologyHistory.raw,{entries:[...full.entries,...chronologyHistory.removedEntries]});
 const pools=chronologyHistory.pools;
 const archives=[history,reviewHistory,latestHistory,history2100,classicUiHistory];
 const resources={histories:archives,currentPools:pools},seed='release-qyzy-order',id=374;
 const historicalLexicon=archive=>createLexicon(archive.raw,{entries:[...full.entries,...archive.removedEntries]});
 const previousLexicon=historicalLexicon(classicUiHistory);
 const previous=createLevelProvider(classicUiHistory.pools,previousLexicon,{seed});
 const previousHard=createLevelProvider(classicUiHistory.pools,previousLexicon,{seed:seed+':hardcore',hardcore:true});
 const current=createLevelProvider(pools,lexicon,{seed}),hard=createLevelProvider(pools,lexicon,{seed:seed+':hardcore',hardcore:true});
 const before=previous.getLevel(id),after=current.getLevel(id);
 assert(before.words.some(item=>item.word==='ҠЫҘЫ'));assert(!lexicon.hasWord('ҠЫҘЫ'));
 const common=before.words.filter(item=>after.words.some(next=>next.word===item.word)).map(item=>item.word);
 const commonBonus=classicBonusWords(before,previousLexicon).find(word=>word&&classicBonusWords(after,lexicon).includes(word));
 assert(common.length>=2&&commonBonus,'Real changed board must retain targets and a bonus');
 const dropOrder=saved=>{
  for(const progress of Object.values(saved.levels))delete progress.foundOrder;
  if(saved.hardcore)delete saved.hardcore.progress.foundOrder;
  return saved;
 };
 for(const scenario of ['direct-legacy','direct-explicit','full-chain-legacy']){
  const chained=scenario.startsWith('full'),explicit=scenario.endsWith('explicit');
  let priorProvider=previous,initial;
  if(chained){
   const originalLexicon=historicalLexicon(history),original=createLevelProvider(history.pools,originalLexicon,{seed});
   initial={...createGame(original,originalLexicon).snapshot(),currentLevel:id,maxUnlocked:id,completedRanges:[[1,id-1]],coins:5000};
   for(const archive of archives.slice(1)){
    const nextLexicon=historicalLexicon(archive),next=createLevelProvider(archive.pools,nextLexicon,{seed});
    const migration=restoreRelease(dropOrder(initial),next,nextLexicon,{...resources,currentPools:archive.pools});
    assert(migration.changed);priorProvider=migration.provider;
    initial=createGame(priorProvider,nextLexicon,migration.saved).snapshot();
   }
  }else initial={...createGame(previous,previousLexicon).snapshot(),currentLevel:id,maxUnlocked:id,completedRanges:[[1,id-1]],coins:5000};
  const game=createGame(priorProvider,previousLexicon,initial,{hardcoreSource:previousHard});
  game.purchaseBackground('salavat');game.claimDailyGift();game.setSettings({sound:false,music:false});
  // Interleave a bonus and targets so an explicit history differs from board order.
  game.submit(commonBonus);game.submit(common[1]);game.submit('ҠЫҘЫ');game.submit(common[0]);game.hint();game.hint();
  game.setMode('hardcore');
  const hardWords=game.getCurrentLevel().words;
  game.submit(hardWords[1].word);game.submit(hardWords[0].word);
  const saved=game.snapshot();if(!explicit)dropOrder(saved);
  const priorOrder=explicit?saved.levels[id].foundOrder:[...saved.levels[id].solved,...saved.levels[id].bonus];
  const priorHardOrder=explicit?saved.hardcore.progress.foundOrder:[...saved.hardcore.progress.solved,...saved.hardcore.progress.bonus];
  const original=JSON.stringify(saved);
  assert.equal(saved.datasetRevision,'6987d31ccbc93291');
  assert(releaseHistoryFiles(saved).includes('2.10.2.json'));
  let migration=restoreRelease(saved,current,lexicon,resources);
  assert(migration.changed);assert.equal(JSON.stringify(saved),original);
  assert.deepEqual(migration.saved.levels[id].foundOrder,priorOrder,'Remap preserves available order before deriving new solved words');
  let restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
  assert.equal(restored.state.coins,saved.coins);assert.equal(restored.state.hintCount,saved.hintCount);
  assert.deepEqual(restored.state.bonusRanges,saved.bonusRanges);
  assert.deepEqual(restored.state.settings,saved.settings);assert.deepEqual(restored.state.backgrounds,saved.backgrounds);
  assert.deepEqual(restored.state.dailyGift,saved.dailyGift);assert.equal(restored.state.currentLevel,id);assert.equal(restored.state.maxUnlocked,id);
  assert.equal(restored.state.bonusLayouts.length,chained?5:1,'All five historical layouts fit the eight-layout cap');
  const hardProgress=restored.getLevelState(),hardAvailable=new Set([...hardProgress.solved,...hardProgress.bonus]);
  const expectedHard=[...new Set(priorHardOrder)].filter(word=>hardAvailable.has(word));
  assert.deepEqual(hardProgress.foundOrder.slice(0,expectedHard.length),expectedHard);
  assert(hardProgress.revealed.length>=Math.min(saved.hardcore.progress.revealed.length,restored.getBoard().length));
  restored.setMode('classic');
  const progress=restored.getLevelState(),available=new Set([...progress.solved,...progress.bonus]);
  const expected=[...new Set(priorOrder)].filter(word=>available.has(word));
  assert(expected.includes(common[0])&&expected.includes(common[1])&&expected.includes(commonBonus));
  assert.deepEqual(progress.foundOrder.slice(0,expected.length),expected);
  assert(!progress.foundOrder.includes('ҠЫҘЫ'));
  assert(progress.revealed.length>=Math.min(saved.levels[id].revealed.length,restored.getBoard().length));
  for(let reload=0;reload<2;reload++){
   const snapshot=restored.snapshot();migration=restoreRelease(snapshot,current,lexicon,resources);assert.equal(migration.changed,false);
   restored=createGame(migration.provider,lexicon,migration.saved,{hardcoreSource:hard});
   assert.deepEqual(restored.getLevelState().foundOrder,snapshot.levels[id].foundOrder);
   assert.equal(restored.state.coins,snapshot.coins);assert.deepEqual(restored.state.bonusRanges,snapshot.bonusRanges);
   assert.equal(restored.state.bonusLayouts.length,chained?5:1);
  }
  restored.replay(id);const coins=restored.state.coins,result=restored.submit(commonBonus);
  assert.equal(result.type,'bonus');assert.equal(result.reward,0);assert.equal(restored.state.coins,coins);
  assert.deepEqual(restored.getLevelState().foundOrder,[commonBonus]);
 }
});

function upgrade(saved, targetPools, targetLexicon, histories) {
  const seed = saved.campaignSeed;
  const current = createLevelProvider(targetPools, targetLexicon, {seed, ...layoutOptionsForSave(saved)});
  const step = restoreRelease(saved, current, targetLexicon, {histories, currentPools: targetPools});
  const hardcoreSource = createLevelProvider(targetPools, targetLexicon, {
    seed: seed + ':hardcore', hardcore: true, hardcoreRack: step.saved.hardcore?.rackOverride,
  });
  return createGame(step.provider, targetLexicon, step.saved, {hardcoreSource});
}

test('historical bonus slots match old full board generation without rebuilding grids', () => {
  const seed = 'historical-bonus-parity';
  const current = createLevelProvider(pools, lexicon, {seed});
  const saved = createGame(current, lexicon).snapshot();
  for (const archive of [history, reviewHistory, latestHistory, history2100, classicUiHistory, chronologyHistory, rollback]) {
    const old = historicalLexicon(archive);
    const reference = createLevelProvider(archive.pools, old, {seed});
    const bonusLayouts = [{throughLevel:1000, datasetRevision:archive.raw.datasetRevision}];
    const step = restoreRelease({...saved, bonusLayouts}, current, lexicon, {histories:[archive], currentPools:pools});
    assert.equal(step.changed, false);
    for (const id of [1, 5, 19, 20, 64, 101, 374, 902, 1000]) {
      const expected = classicBonusWords(reference.getLevel(id), old);
      assert.deepEqual(step.provider.legacyBonusWords(id), expected, archive.raw.datasetRevision + '/' + id);
    }
    assert.equal(step.provider.legacyBonusWords(1001), null);
  }
});

test('a smaller replacement board leaves a move or unlocks the following level', () => {
  const seed = '1794600000000-1';
  const originalLexicon = historicalLexicon(chronologyHistory);
  const original = createGame(createLevelProvider(chronologyHistory.pools, originalLexicon, {seed}), originalLexicon);
  for (const word of 'ҠУЯҒА АУ АЯ ЯҠ ҠАУ УҠ ЯУ УҠА ЯҒА АЯҠ'.split(' ')) {
    assert.equal(original.submit(word).type, 'target', word);
  }
  assert.equal(original.getLevelState().revealed.length, 18);
  assert.equal(original.getBoard().length, 22);
  const updated = upgrade(original.snapshot(), rollback.pools, rollbackLexicon, [chronologyHistory]);
  assert.equal(updated.getBoard().length, 17);
  assert.equal(updated.getHiddenCells().length, 1);
  const after = upgrade(updated.snapshot(), pools, lexicon, [chronologyHistory, rollback]);
  assert.ok(after.getHiddenCells().length > 0);
  for (const {word} of after.getCurrentLevel().words) after.submit(word);
  assert.ok(after.startLevel(2));
  assert.deepEqual(after.state.completedRanges, [[1,1]]);
});

test('a bonus dropped and later restored does not pay twice, including after reload', () => {
  const priorLexicon = historicalLexicon(history2100);
  const midLexicon = historicalLexicon(classicUiHistory);
  for (const [seed, id, word, slots] of [
    ['1793913000000-1203648764', 10, 'ТАЛ', [3,29]],
    ['1793913000000-1203648852', 5, 'ҠАР', [3,15]],
  ]) {
    const initial = createGame(createLevelProvider(history2100.pools, priorLexicon, {seed}), priorLexicon);
    for (let i=1; i<id; i++) {
      for (const target of initial.getCurrentLevel().words) initial.submit(target.word);
      assert.ok(initial.startLevel(i + 1));
    }
    assert.equal(initial.submit(word).reward, 5);
    const middle = upgrade(initial.snapshot(), classicUiHistory.pools, midLexicon, [history2100]);
    assert.ok(!middle.getLevelState().bonus.includes(word));
    const histories = [history2100, classicUiHistory];
    const restored = upgrade(middle.snapshot(), rollback.pools, rollbackLexicon, histories);
    const balance = restored.state.coins;
    const result = restored.submit(word);
    assert.equal(result.type, 'bonus');
    assert.equal(result.reward, 0);
    assert.equal(restored.state.coins, balance);
    // Historical clients could have paid either slot, depending on when the bonus was found.
    for (const slot of slots) {
      const saved = restored.snapshot();
      saved.bonusRanges = Array.from({length: slot + 1}, (_, i) => i === slot ? [[id,id]] : []);
      const current = upgrade(saved, pools, lexicon, [...histories, rollback]);
      const key = id + ':' + word;
      assert.deepEqual(current.state.bonusRewards.filter(value => value === key), [key]);
      current.replay(id);
      assert.equal(current.submit(word).reward, 0);
      assert.equal(current.state.coins, balance);
    }
  }
});

test('3.1.2 saves keep economy, old order and history after upgrade and restart', () => {
  const seed = 'upgrade-from-3.1.2';
  const previous = createLevelProvider(rollback.pools, rollbackLexicon, {seed});
  const hard = createLevelProvider(rollback.pools, rollbackLexicon, {seed: seed + ':hardcore', hardcore: true});
  const original = createGame(previous, rollbackLexicon, null, {hardcoreSource: hard});
  for (let id=1; id<25; id++) {
    for (const {word} of original.getCurrentLevel().words) original.submit(word);
    assert.ok(original.startLevel(id + 1));
  }
  original.hint();
  original.claimDailyGift();
  original.purchaseBackground('salavat');
  original.submit(original.getCurrentLevel().words[0].word);
  original.setMode('hardcore');
  original.submit(original.getCurrentLevel().words[0].word);
  const saved = original.snapshot();
  assert.deepEqual(releaseHistoryFiles(saved), ['2.10.5.json']);
  const current = upgrade(saved, pools, lexicon, [rollback]);
  assert.equal(current.state.orderRevision, 2);
  assert.equal(current.state.legacyOrderThroughLevel, 25);
  assert.equal(current.state.currentLevel, 25);
  assert.equal(current.isHardcore, true);
  assert.deepEqual(current.getCurrentLevel().letters, original.getCurrentLevel().letters);
  assert.deepEqual(current.getLevelState(), original.getLevelState());
  assert.equal(current.state.hardcore.rackOverride.id, 1);
  for (const key of ['coins', 'hintCount', 'backgrounds', 'dailyGift', 'completedRanges', 'bonusRanges']) {
    assert.deepEqual(current.state[key], saved[key], key);
  }
  const snapshot = current.snapshot();
  const restart = upgrade(snapshot, pools, lexicon, [rollback]);
  assert.deepEqual(restart.snapshot(), snapshot);
  assert.deepEqual(restart.getCurrentLevel().letters, original.getCurrentLevel().letters);
  assert.equal(restart.state.legacyOrderThroughLevel, 25);
  restart.setMode('classic');
  assert.deepEqual(restart.getLevelState(), current.getLevelState(25));
  const normal = createLevelProvider(pools, lexicon, {seed: seed + ':hardcore', hardcore:true});
  assert.notDeepEqual(normal.getLevel(1).letters, original.getCurrentLevel().letters);
  const tooLong = pools.pools.find(pool => pool.letters.length > 8 && pool.hardcoreWordCount >= 30);
  for (const rackOverride of [
    {id: 1, letters: 'НЕТ'},
    {id: 1, letters: tooLong.letters.join('')},
    {id: 2, letters: original.getCurrentLevel().letters.join('')},
  ]) {
    const invalid = structuredClone(snapshot);
    invalid.hardcore.rackOverride = rackOverride;
    const fallback = upgrade(invalid, pools, lexicon, [rollback]);
    assert.equal(fallback.state.hardcore.rackOverride, undefined);
    assert.deepEqual(fallback.getCurrentLevel(), normal.getLevel(1));
    const solved = invalid.hardcore.progress.solved.filter(word =>
      fallback.getCurrentLevel().words.some(item => item.word === word));
    assert.deepEqual(fallback.getSolvedWords(), solved);
    fallback.regenerateHardcore();
    assert.deepEqual(fallback.getCurrentLevel(), normal.getLevel(fallback.state.hardcore.currentLevel));
  }
  assert.ok(current.regenerateHardcore());
  assert.equal(current.state.hardcore.rackOverride, undefined);
  assert.deepEqual(current.getCurrentLevel(), normal.getLevel(current.state.hardcore.currentLevel));
  const regenerated = upgrade(current.snapshot(), pools, lexicon, [rollback]);
  assert.deepEqual(regenerated.getCurrentLevel(), current.getCurrentLevel());
  restart.reset();
  assert.equal(restart.state.legacyOrderThroughLevel, 0);
  assert.equal(restart.state.bonusLayouts, undefined);
  restart.setMode('hardcore');
  assert.equal(restart.state.hardcore.rackOverride, undefined);
  assert.deepEqual(restart.getCurrentLevel(), normal.getLevel(1));
});

test('a removed hardcore rack falls back to a valid field without changing the level or balance', () => {
  const seed = 'old-rack';
  const previous = createLevelProvider(rollback.pools, rollbackLexicon, {seed});
  const hard = createLevelProvider(rollback.pools, rollbackLexicon, {seed: seed + ':hardcore', hardcore:true});
  const original = createGame(previous, rollbackLexicon, null, {hardcoreSource:hard});
  original.setMode('hardcore');
  const initial = original.snapshot();
  initial.hardcore.currentLevel = 71;
  const game = createGame(previous, rollbackLexicon, initial, {hardcoreSource:hard});
  assert.equal(game.getCurrentLevel().letters.join(''), 'ЫУАРШОС');
  game.submit(game.getCurrentLevel().words[0].word);
  game.claimDailyGift();
  const current = upgrade(game.snapshot(), pools, lexicon, [rollback]);
  const normal = createLevelProvider(pools, lexicon, {seed: seed + ':hardcore', hardcore:true});
  assert.equal(current.state.hardcore.currentLevel, 71);
  assert.equal(current.state.coins, game.state.coins);
  assert.equal(current.state.hardcore.rackOverride, undefined);
  assert.deepEqual(current.getCurrentLevel(), normal.getLevel(71));
  assert.ok(current.getCurrentLevel().words.every(item => lexicon.isTargetCandidate(item.word)));
  assert.ok(current.getHiddenCells().length);
  const restart = upgrade(current.snapshot(), pools, lexicon, [rollback]);
  assert.deepEqual(restart.snapshot(), current.snapshot());
});
