export const NOTE_STORAGE_KEY='gn-workbench-notes-v1';
export function safeUrl(raw){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function validNote(n){return n&&typeof n.id==='string'&&n.id.length>0&&n.id.length<100&&typeof n.title==='string'&&typeof n.phrases==='string'&&n.phrases.length<=50000&&typeof n.created==='string'&&Number.isFinite(Date.parse(n.created))}
export function cleanNote(n){return {id:n.id,title:n.title.slice(0,100),phrases:n.phrases,source:safeUrl(n.source),body:typeof n.body==='string'?n.body.slice(0,5000):'',type:['calculation','source','interpretation'].includes(n.type)?n.type:'calculation',created:n.created,options:{digits:n.options?.digits==='add'?'add':'ignore',s10:n.options?.s10===true}}}
export function readNotes(storage){
  const raw=storage.getItem(NOTE_STORAGE_KEY);if(raw===null)return [];
  let notes;try{notes=JSON.parse(raw)}catch{throw Error('Saved notebook data could not be read. Import a backup before saving more research.');}
  if(!Array.isArray(notes)||notes.length>100||!notes.every(validNote)||new Set(notes.map(n=>n.id)).size!==notes.length)throw Error('Saved notebook data is invalid. It has been left unchanged.');
  return notes.map(cleanNote);
}
export async function changeNotes(storage,transform,locks){
  const commit=()=>{const next=transform(readNotes(storage));if(!Array.isArray(next)||next.length>100||!next.every(validNote)||new Set(next.map(n=>n.id)).size!==next.length)throw Error('Your notebook holds up to 100 unique entries. Export a backup before removing research.');storage.setItem(NOTE_STORAGE_KEY,JSON.stringify(next));return next;};
  return locks?.request?locks.request(NOTE_STORAGE_KEY,commit):commit();
}
export function saveResearch(latest,note,editing=null,original=null){
  if(editing&&!latest.some(n=>n.id===editing))throw Error('This entry was removed in another tab. Close this dialog and save a new entry if needed.');
  if(editing&&original&&JSON.stringify(latest.find(n=>n.id===editing))!==original)throw Error('This entry changed in another tab. Close this dialog and reopen it before editing.');
  return editing?latest.map(n=>n.id===editing?note:n):[note,...latest];
}
export function mergeResearch(latest,incoming){const merged=new Map(latest.map(n=>[n.id,n]));for(const n of incoming)if(!merged.has(n.id))merged.set(n.id,cleanNote(n));return [...merged.values()];}
