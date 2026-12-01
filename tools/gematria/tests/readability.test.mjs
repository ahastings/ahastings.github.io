import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculateLookup,lookupParts,makeIndex,findMatches} from '../src/lookup/engine.mjs';
import {wordBreakdown,findPhraseMatches,normalizeSettings,FOUNDATION} from '../src/lookup/readability.mjs';
import {createHandoff,decodeHandoff,encodeHandoff,notebookFields} from '../src/lookup/handoff.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../../../gematria/workbench/lookup/data/starter.json',import.meta.url)));
const index=makeIndex(data.records);
// Literal independent charts, not derived from the implementation under test.
const tables={ordinal:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26],reduction:[1,2,3,4,5,6,7,8,9,1,2,3,4,5,6,7,8,9,1,2,3,4,5,6,7,8],reverse:[26,25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2,1],reverseReduction:[8,7,6,5,4,3,2,1,9,8,7,6,5,4,3,2,1,9,8,7,6,5,4,3,2,1],latin:[1,2,3,4,5,6,7,8,9,600,10,20,30,40,50,60,70,80,90,100,200,700,900,300,400,500]};
const independent=(text,cipher)=>(text.toUpperCase().match(/[A-Z]/g)||[]).reduce((n,c)=>n+tables[cipher][c.charCodeAt(0)-65],0);
const vectors=[
  {phrase:'contractile organ',words:['contractile','organ'],ordinal:[120,55],reduction:[48,28],reverse:[177,80],reverseReduction:[69,26],latin:[411,178]},
  {phrase:'drug abuse',words:['drug','abuse'],ordinal:[50,48],reduction:[23,12],reverse:[58,87],reverseReduction:[22,33],latin:[291,298]}
];
for(const v of vectors)test(v.phrase+': independent phrase, word and letter totals in every cipher',()=>{
  for(const cipher of Object.keys(tables)){
    const groups=wordBreakdown(v.phrase,cipher),expected=v[cipher];
    assert.deepEqual(groups.map(w=>w.word),v.words);
    assert.deepEqual(groups.map(w=>w.total),expected);
    assert.equal(calculateLookup(v.phrase)[cipher],expected[0]+expected[1]);
    for(const group of groups){assert.equal(group.total,independent(group.word,cipher));assert.deepEqual(group.letters,lookupParts(group.word,cipher));}
  }
});
test('word grouping preserves boundaries and the existing A–Z-only counting rule',()=>{
  const text='  café,\tco-operate  123\nZ! ';
  const groups=wordBreakdown(text,'ordinal');assert.deepEqual(groups.map(w=>w.word),['café,','co-operate','123','Z!']);
  assert.equal(groups.reduce((n,w)=>n+w.total,0),calculateLookup(text).ordinal);
});
test('every corpus word subtotal sums to the independently calculated phrase total',()=>{
  for(const row of index.records)for(const cipher of Object.keys(tables))assert.equal(wordBreakdown(row.phrase,cipher).reduce((n,w)=>n+w.total,0),independent(row.phrase,cipher),row.phrase+' '+cipher);
});
test('exact phrase lookup merges case/space variants, filters provenance and never fuzzy-matches',()=>{
  const t=makeIndex([{phrase:'Drug abuse',collectionId:'a',source:'https://example.com/a'},{phrase:'drug abuse',collectionId:'user',source:'https://example.com/b'},{phrase:'drug-abuse',collectionId:'a'}]);
  assert.equal(findPhraseMatches(t,' DRUG   ABUSE ','latin').count,1);
  assert.equal(findPhraseMatches(t,'drug abuse','latin','user').items[0].sources[0].source,'https://example.com/b');
  assert.equal(findPhraseMatches(t,'drug abuse','latin','missing').count,0);
  assert.equal(findPhraseMatches(t,'drug','latin').count,0);
  assert.equal(findPhraseMatches(t,'drug-abuse','latin').count,1);
  for(const bad of ['', '123','A'.repeat(201)])assert.throws(()=>findPhraseMatches(t,bad,'latin'));
  for(const v of vectors)assert.equal(findPhraseMatches(index,v.phrase,'latin').items[0].values.latin,589);
});
test('589 Latin lookup, paging and original provenance remain available',()=>{
  const r=findMatches(index,589,'latin');assert.equal(r.count,21);assert.equal(r.pages,2);
  for(const v of vectors)assert.ok(index.byCipher.latin.get('589').some(r=>r.phrase===v.phrase));
  assert.equal(findMatches(index,589,'ordinal').count,0);
  assert.equal(index.records.length,21186);
});
test('display preferences have safe defaults and persist round-trip without storing queries',()=>{
  assert.deepEqual(normalizeSettings(),{version:1,latin:true,letters:false});
  assert.deepEqual(normalizeSettings({latin:'false',letters:1}),{version:1,latin:true,letters:false});
  assert.deepEqual(normalizeSettings(JSON.parse(JSON.stringify({latin:false,letters:true,query:'private'}))),{version:1,latin:false,letters:true});
  assert.deepEqual(FOUNDATION,['ordinal','reduction','reverse','reverseReduction']);
});
test('phrase result notebook draft preserves cipher, total, context, source and notes',()=>{
  const row=findPhraseMatches(index,'contractile organ','latin').items[0];
  const draft=decodeHandoff(encodeHandoff(createHandoff(row,'latin',String(row.values.latin),'Review evidence')));
  assert.equal(draft.value,'589');assert.equal(draft.cipher,'latin');assert.ok(draft.source);assert.ok(draft.context);assert.equal(draft.notes,'Review evidence');
  const fields=notebookFields(draft);assert.equal(fields.source,draft.source);assert.ok(fields.body.includes('589 in Latin'));assert.ok(fields.body.includes('Review evidence'));
});
test('rendering keeps imported HTML literal and has no query persistence or upload path',()=>{
  const app=fs.readFileSync(new URL('../src/lookup/app.js',import.meta.url),'utf8');
  assert.ok(app.includes('el.textContent=text'));assert.equal(/innerHTML|insertAdjacentHTML|eval\(|fetch\(|XMLHttpRequest|sendBeacon/.test(app),false);
  const writes=app.match(/localStorage\.setItem\([^;]+/g)||[];
  assert.equal(writes.length,2);assert.ok(writes.some(s=>s.includes('SETTINGS_KEY,JSON.stringify(settings)')));assert.ok(writes.some(s=>s.includes('phrases:imported.phrases')));
});
