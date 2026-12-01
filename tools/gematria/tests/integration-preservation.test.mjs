import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NOTE_STORAGE_KEY,readNotes,changeNotes,saveResearch,mergeResearch,safeUrl} from '../../../gematria/workbench/notebook/note-store.mjs';
import {parseDocuments,findText} from '../../../gematria/workbench/sources/search-core.mjs';
import {parseImport,makeIndex,findMatches} from '../src/lookup/engine.mjs';
const note=(id,extra={})=>({id,title:'Research '+id,phrases:'Donald Trump',created:'2026-12-01T12:00:00Z',body:'Synthetic context',source:'https://example.com/source',type:'source',options:{digits:'ignore',s10:false},...extra});
function storage(){const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
function locks(){let queue=Promise.resolve();return {request:(_key,fn)=>{const run=queue.then(fn);queue=run.catch(()=>{});return run;}};}
test('two simultaneous tab saves serialize and preserve existing research',async()=>{
 const s=storage(),l=locks();s.setItem(NOTE_STORAGE_KEY,JSON.stringify([note('existing')]));
 await Promise.all([changeNotes(s,n=>saveResearch(n,note('A')),l),changeNotes(s,n=>saveResearch(n,note('B')),l)]);
 assert.deepEqual(readNotes(s).map(n=>n.id),['B','A','existing']);
});
test('fallback rereads current storage rather than a stale tab snapshot',async()=>{
 const s=storage();await changeNotes(s,n=>saveResearch(n,note('A')));await changeNotes(s,n=>saveResearch(n,note('B')));assert.equal(readNotes(s).length,2);
});
test('stale edits cannot revive deleted research or overwrite a newer edit',async()=>{
 const s=storage(),original=note('A');s.setItem(NOTE_STORAGE_KEY,JSON.stringify([original]));const snapshot=JSON.stringify(readNotes(s)[0]);
 await changeNotes(s,n=>saveResearch(n,note('A',{body:'Newer edit'}),'A',snapshot));
 await assert.rejects(()=>changeNotes(s,n=>saveResearch(n,note('A',{body:'Stale edit'}),'A',snapshot)),/changed in another tab/);
 assert.equal(readNotes(s)[0].body,'Newer edit');await changeNotes(s,n=>n.filter(x=>x.id!=='A'));
 await assert.rejects(()=>changeNotes(s,n=>saveResearch(n,original,'A',snapshot)),/removed in another tab/);assert.deepEqual(readNotes(s),[]);
});
test('backup merge preserves existing IDs and rejects overflow without writes',async()=>{
 const s=storage();s.setItem(NOTE_STORAGE_KEY,JSON.stringify(Array.from({length:100},(_,i)=>note(String(i)))));const before=s.getItem(NOTE_STORAGE_KEY);
 await assert.rejects(()=>changeNotes(s,n=>mergeResearch(n,[note('extra')])));assert.equal(s.getItem(NOTE_STORAGE_KEY),before);
 await changeNotes(s,n=>mergeResearch(n,[note('0',{body:'Imported older edit'})]));assert.equal(readNotes(s)[0].body,'Synthetic context');
});
test('corrupt or unavailable saved storage is never replaced by a save',async()=>{
 const s=storage();s.setItem(NOTE_STORAGE_KEY,'bad JSON');await assert.rejects(()=>changeNotes(s,n=>saveResearch(n,note('new'))));assert.equal(s.getItem(NOTE_STORAGE_KEY),'bad JSON');
 let writes=0;await assert.rejects(()=>changeNotes({getItem(){throw Error('Blocked')},setItem(){writes++}},n=>n));assert.equal(writes,0);
 assert.equal(safeUrl('https://user:pass@example.com/'),'');
});
test('legacy Windows corpus imports as JSON data with page context and no script execution',()=>{
 const legacy={documents:[{id:0,title:'Synthetic legacy source',pages:2}],pages:[{d:0,p:1,t:'contractile organ'},{d:0,p:2,t:'drug abuse'}]};
 for(const [file,text] of [['corpus-data.js','window.GEMATRIA_CORPUS='+JSON.stringify(legacy)+';'],['old.json',JSON.stringify(legacy)]]){
  const docs=parseDocuments(text,file);assert.equal(docs[0].pages.length,2);const hit=findText(docs,'drug abuse').matches[0];assert.equal(hit.title,'Synthetic legacy source');assert.equal(hit.page,2);
 }
 const data='window.GEMATRIA_CORPUS='+JSON.stringify(legacy)+';';
 for(const evil of [data+'alert(1);','window.GEMATRIA_CORPUS=(function(){return {}})();','window.other='+JSON.stringify(legacy)+';'])assert.throws(()=>parseDocuments(evil,'corpus-data.js'));
 assert.throws(()=>parseDocuments(JSON.stringify({...legacy,pages:[{d:9,p:1,t:'X'}]}),'old.json'));
 assert.throws(()=>parseDocuments(JSON.stringify({...legacy,documents:[...legacy.documents,...legacy.documents]}),'old.json'));
});
test('dense literal queries count accurately without retaining every occurrence',()=>{
 const docs=parseDocuments('A'.repeat(500000),'dense.txt');const result=findText(docs,'a');assert.equal(result.occurrences,500000);assert.equal(result.matches.length,1);assert.ok(result.matches[0].excerpt.length<400);
});
test('notebook backup becomes a bounded local phrase list with standard recalculation',()=>{
 const backup={format:'gematria-notebook',version:1,notes:[note('one',{phrases:'Donald Trump\n DRUG   ABUSE \nDonald Trump',options:{digits:'add',s10:true}})]};
 const imported=parseImport(JSON.stringify(backup),'backup.json');assert.equal(imported.name,'My notebook phrases');assert.equal(imported.phrases.length,2);assert.equal(imported.duplicates,1);assert.equal(imported.phrases[0].source,'https://example.com/source');assert.match(imported.phrases[0].context,/Original rules: digits added \/ S=10/);
 const index=makeIndex(imported.phrases);assert.equal(findMatches(index,589,'latin').count,2);assert.equal(findMatches(index,138,'ordinal').items[0].phrase,'Donald Trump');
 backup.notes[0].source='javascript:alert(1)';assert.throws(()=>parseImport(JSON.stringify(backup),'backup.json'));
});
test('handoff links explicitly preserve the originating source and lookup tabs',()=>{
 for(const [path,id] of [['sources','continue-review'],['lookup','research-open']]){
  const html=fs.readFileSync(new URL('../../../gematria/workbench/'+path+'/index.html',import.meta.url),'utf8');
  assert.match(html,new RegExp('id="'+id+'"[^>]*target="_blank"[^>]*rel="noopener noreferrer"'));
 }
});
