import test from 'node:test';import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=readFileSync(new URL('../../../gematria/usage.js',import.meta.url),'utf8');
const KEY='gematria-tide-analytics-opt-out-v1';
function storage(data=new Map()){
 return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
}
function run(c={}){
 const appended=[];
 vm.runInNewContext(source,{URLSearchParams,localStorage:c.storage??storage(),location:{hostname:c.hostname??'armanhastings.com',pathname:c.pathname??'/gematria/',search:c.search??'',hash:c.hash??''},navigator:c.navigator??{},window:c.window??{},document:{querySelector:()=>c.duplicate?{}:null,createElement:()=>({dataset:{}}),head:{appendChild:x=>appended.push(x)}}});
 return appended;
}
test('existing analytics loads once only on eligible canonical pages',()=>{
 const cases=[{name:'canonical page',expected:1},{name:'www page',hostname:'www.armanhastings.com',expected:1},{name:'DNT',navigator:{doNotTrack:'1'},expected:0},{name:'window DNT',window:{doNotTrack:'yes'},expected:0},{name:'Microsoft DNT',navigator:{msDoNotTrack:'1'},expected:0},{name:'GPC',navigator:{globalPrivacyControl:true},expected:0},{name:'duplicate',duplicate:true,expected:0},{name:'localhost',hostname:'localhost',expected:0},{name:'other host',hostname:'example.com',expected:0},{name:'other page',pathname:'/research/',expected:0},{name:'shared dates',search:'?start=2000-01-01',expected:0},{name:'shared phrase',hash:'#g=c2hhcmVk',expected:0}];
 for(const c of cases){const appended=run(c);assert.equal(appended.length,c.expected,c.name);if(appended.length)assert.equal(appended[0].src,'https://static.cloudflareinsights.com/beacon.min.js')}
});
test('research workbench and all fragments never load analytics',()=>{
 for(const c of [{pathname:'/gematria/workbench/notebook/'},{pathname:'/gematria/workbench/lookup/',hash:'#lookup=private'},{pathname:'/gematria/',hash:'#report'},{pathname:'/gematria/testing/'},{pathname:'/gematria/testing/index.html'}])assert.equal(run(c).length,0);
});

test('one setup link excludes subsequent plain-path visits and restarts',()=>{
 const s=storage();assert.equal(run({storage:s,search:'?analytics=off'}).length,0);assert.equal(s.data.get(KEY),'1');
 for(const pathname of ['/gematria/','/gematria/index.html','/gematria/dates/','/gematria/guide/','/gematria/feedback/'])assert.equal(run({storage:s,pathname}).length,0,pathname);
 const reopened=storage(new Map(s.data));assert.equal(run({storage:reopened}).length,0);
 assert.deepEqual([...s.data.keys()],[KEY]);
});
test('inbound query cannot remove an exclusion or overwrite notebook data',()=>{
 const s=storage(new Map([[KEY,'1'],['gn-notebook-v1','private synthetic note']]));
 assert.equal(run({storage:s,search:'?analytics=on'}).length,0);assert.equal(s.data.get(KEY),'1');
 assert.equal(s.data.get('gn-notebook-v1'),'private synthetic note');
});
test('unavailable or failed browser storage fails closed without a beacon',()=>{
 const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
 for(const search of ['','?analytics=off'])assert.equal(run({storage:blocked,search}).length,0);
 assert.equal(run({storage:{getItem:()=>null,setItem(){throw Error('quota');}},search:'?analytics=off'}).length,0);
});
test('ordinary visitors get no new storage writes and privacy signals remain authoritative',()=>{
 const s=storage();assert.equal(run({storage:s}).length,1);assert.equal(s.data.size,0);
 assert.equal(run({storage:s,navigator:{globalPrivacyControl:true}}).length,0);
 assert.equal(run({storage:s,navigator:{doNotTrack:'1'}}).length,0);
});
test('testing controls persist only the exclusion, update across tabs and explicitly restore it',()=>{
 const app=readFileSync(new URL('../../../gematria/testing/app.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../../../gematria/testing/index.html',import.meta.url),'utf8');
 assert.match(html,/noindex,follow/);assert.doesNotMatch(html,/src="[^"\n]*(?:usage|beacon)/);
 const s=storage(new Map([['gn-notebook-v1','preserve me']]));
 const elements=Object.fromEntries(['counting-status','exclude-browser','restore-counting'].map(id=>[id,{textContent:'',disabled:true,listeners:{},addEventListener(name,fn){this.listeners[name]=fn;}}]));
 let storageEvent;
 vm.runInNewContext(app,{URLSearchParams,localStorage:s,location:{search:'?analytics=off'},navigator:{},window:{addEventListener(name,fn){assert.equal(name,'storage');storageEvent=fn;}},document:{getElementById:id=>elements[id]}});
 assert.equal(s.data.get(KEY),'1');assert.match(elements['counting-status'].textContent,/Excluded/);assert.equal(elements['exclude-browser'].disabled,true);
 assert.equal(run({storage:s}).length,0);
 elements['restore-counting'].listeners.click();assert.equal(s.data.has(KEY),false);assert.equal(run({storage:s}).length,1);
 assert.equal(run({storage:s,navigator:{doNotTrack:'1'}}).length,0);
 elements['exclude-browser'].listeners.click();assert.equal(s.data.get(KEY),'1');
 s.removeItem(KEY);storageEvent({key:KEY});assert.match(elements['counting-status'].textContent,/No saved exclusion/);
 assert.equal(s.data.get('gn-notebook-v1'),'preserve me');
});
