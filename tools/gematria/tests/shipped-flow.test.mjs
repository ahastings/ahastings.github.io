import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as notebookCore from '../../../gematria/workbench/notebook/core.js';
const root=new URL('../../../gematria/workbench/',import.meta.url);
class Element{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.listeners={};this.value='';this.textContent='';this.style={};this.dataset={};this.attributes={};this.classes=new Set();this.classList={add:c=>this.classes.add(c)};this.clicks=0;this.open=false;this.checked=false;}
  append(...children){this.children.push(...children);}
  prepend(...children){this.children.unshift(...children);}
  replaceChildren(...children){this.children=children;}
  get options(){return this.children;}
  setAttribute(k,v){this.attributes[k]=v;}
  removeAttribute(k){delete this.attributes[k];}
  hasAttribute(k){return k==='href'?!!this.href:k in this.attributes;}
  addEventListener(name,fn){this.listeners[name]=fn;}
  dispatchEvent(event){this.listeners[event.type]?.(event);}
  click(){this.clicks++;this.listeners.click?.({preventDefault(){}});}
  showModal(){this.open=true;}
  close(){this.open=false;}
  focus(){this.focusCalls=(this.focusCalls??0)+1;}
}
function makeDocument(html){
  const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
  const examples=[...html.matchAll(/data-example="([^"]+)"/g)].map(([,phrase])=>{const el=new Element('button');el.dataset.example=phrase;return el;});
  return {elements,examples,getElementById:id=>{assert.ok(elements[id],'Missing element '+id);return elements[id];},createElement:tag=>new Element(tag),querySelector:()=>new Element(),querySelectorAll:()=>examples};
}
const common={URL,TextEncoder,TextDecoder,btoa,atob,Blob,Event,console};
const descendants=e=>[e,...e.children.flatMap(descendants)];
const read=file=>fs.readFileSync(new URL(file,root),'utf8');
function boot(storage=new Map(),blocked=false){
  const doc=makeDocument(read('lookup/index.html'));doc.elements.target.value='589';doc.elements.collection.value='all';
  const writes=[],localStorage={getItem:k=>{if(blocked)throw new Error('Storage blocked');return storage.get(k)||null;},setItem:(k,v)=>{if(blocked)throw new Error('Storage blocked');writes.push(k);storage.set(k,v);},removeItem:k=>storage.delete(k)};
  const location={href:'https://gematria-notebook-pilot-2026.ahastings756.chatgpt.site/research/lookup/'};
  vm.runInNewContext(read('lookup/bundle.js'),{...common,document:doc,localStorage,location,setTimeout});
  return {doc,e:doc.elements,storage,writes,localStorage,location};
}
const submit=el=>el.listeners.submit({preventDefault(){}});
test('actual shipped bundle renders four cipher columns, totals, word groups and provenance',()=>{
  const b=boot();assert.equal(b.e['results-title'].textContent,'21 exact matches for 589');
  b.doc.examples[0].click();assert.equal(b.e['results-title'].textContent,'Exact phrase found');assert.equal(b.e.results.children.length,1);
  const nodes=descendants(b.e.results);assert.equal(nodes.filter(n=>n.className==='cipher-card').length,5);
  for(const text of ['contractile','organ','Subtotal 411','Subtotal 178','411 + 178 = 589','Verify the Latin sum'])assert.ok(nodes.some(n=>n.textContent===text),text);
  assert.ok(nodes.some(n=>n.href==='https://wordnetcode.princeton.edu/3.0/WNdb-3.0.tar.gz'));
  assert.equal(b.writes.length,0);
});
test('form submissions switch between exact phrase and number search without saving queries',()=>{
  const b=boot();b.e['exact-phrase'].value='  DRUG   ABUSE ';submit(b.e['phrase-form']);
  assert.equal(b.e['results-title'].textContent,'Exact phrase found');assert.ok(descendants(b.e.results).some(n=>n.textContent==='291 + 298 = 589'));
  b.e.target.value='589';submit(b.e['lookup-form']);assert.equal(b.e['results-title'].textContent,'21 exact matches for 589');
  b.e.next.listeners.click();assert.equal(b.e['page-label'].textContent,'Page 2 of 2');assert.equal(b.e.results.children.length,1);
  assert.equal(b.writes.length,0);
});
test('Latin visibility and expanded letters persist through an actual bundle reload',()=>{
  const b=boot();b.e['enable-latin'].checked=false;b.e['expand-letters'].checked=true;b.e['enable-latin'].listeners.change();
  assert.equal(b.e.cipher.value,'ordinal');assert.equal(b.e.cipher.options.length,4);
  const restored=boot(b.storage);assert.equal(restored.e['enable-latin'].checked,false);assert.equal(restored.e['expand-letters'].checked,true);
  restored.doc.examples[1].click();const cards=descendants(restored.e.results).filter(n=>n.className==='cipher-card');
  assert.equal(cards.length,4);assert.ok(cards.every(c=>descendants(c).find(n=>n.className==='word-details').open));
  assert.deepEqual([...b.storage.keys()],['gn-lookup-display-v1']);assert.equal(restored.writes.length,0);
});
test('pagination focuses the new result summary at both page boundaries without stealing search focus',()=>{
  const b=boot();assert.equal(b.e['results-title'].focusCalls,undefined);
  b.e.next.listeners.click();assert.equal(b.e['page-label'].textContent,'Page 2 of 2');assert.equal(b.e['results-title'].focusCalls,1);assert.equal(b.e.next.disabled,true);
  b.e.previous.listeners.click();assert.equal(b.e['page-label'].textContent,'Page 1 of 2');assert.equal(b.e['results-title'].focusCalls,2);assert.equal(b.e.previous.disabled,true);
  b.e['exact-phrase'].value='drug abuse';submit(b.e['phrase-form']);assert.equal(b.e['results-title'].focusCalls,2);
});
test('corrupt and unavailable storage do not break lookup or in-tab settings',()=>{
  const corrupt=boot(new Map([['gn-lookup-display-v1','broken JSON']]));assert.equal(corrupt.e.cipher.value,'latin');
  const b=boot(new Map(),true);b.e['enable-latin'].checked=false;b.e['expand-letters'].checked=true;b.e['enable-latin'].listeners.change();
  assert.match(b.e['settings-status'].textContent,/unavailable/);b.doc.examples[1].click();assert.equal(b.e['results-title'].textContent,'Exact phrase found');
});
test('exact phrase review reaches the real notebook bridge with accurate Latin source evidence',()=>{
  const b=boot();b.doc.examples[1].click();descendants(b.e.results).find(n=>n.tagName==='button'&&n.textContent==='Review in notebook').click();
  assert.equal(b.e['research-summary'].textContent,'drug abuse = 589 in Latin');b.e['research-notes'].value='Synthetic lookup QA';b.e['research-notes'].listeners.input();
  const transfer=new URL(b.e['research-open'].href,'https://gematria-notebook-pilot-2026.ahastings756.chatgpt.site/research/lookup/');assert.equal(transfer.pathname,'/research/notebook/index.html');assert.equal(b.location.href,'https://gematria-notebook-pilot-2026.ahastings756.chatgpt.site/research/lookup/');
  const notebook=makeDocument(read('notebook/index.html'));let replaced='';
  vm.runInNewContext(read('notebook/lookup-bridge.bundle.js'),{...common,...notebookCore,document:notebook,localStorage:b.localStorage,location:{hash:transfer.hash,pathname:transfer.pathname,search:''},history:{replaceState:(_a,_b,url)=>{replaced=url;}}});
  assert.equal(replaced,'/research/notebook/index.html#calculator');assert.equal(notebook.elements.save.clicks,1);assert.equal(notebook.elements.phrases.value,'drug abuse');
  assert.match(notebook.elements['note-body'].value,/589 in Latin/);assert.match(notebook.elements['note-body'].value,/Synthetic lookup QA/);assert.equal(notebook.elements['note-source'].value,'https://wordnetcode.princeton.edu/3.0/WNdb-3.0.tar.gz');assert.equal(b.writes.length,0);
});
test('safe pasted import, explicit remember and restore remain intact',()=>{
  const b=boot();b.e['paste-format'].value='txt';b.e['pasted-list'].value='Synthetic test phrase\nLove';b.e['load-pasted'].listeners.click();assert.match(b.e['import-status'].textContent,/Loaded 2 pasted phrases/);
  assert.equal(b.writes.length,0);b.e.remember.listeners.click();assert.deepEqual(b.writes,['gn-number-lookup-import-v1']);
  const restored=boot(b.storage);assert.match(restored.e['import-status'].textContent,/Restored 2 saved phrases/);
  restored.e['paste-format'].value='json';restored.e['pasted-list'].value=JSON.stringify({format:'gn-phrase-list',version:1,phrases:[{phrase:'Unsafe',source:'javascript:alert(1)'}]});restored.e['load-pasted'].listeners.click();assert.match(restored.e['import-status'].textContent,/Import rejected/);assert.match(restored.e.coverage.textContent,/2 imported/);
});
