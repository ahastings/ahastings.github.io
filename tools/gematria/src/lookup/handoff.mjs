import {LOOKUP_CIPHERS,calculateLookup,targetKey,validatePhrase} from './engine.mjs';
export function validateHandoff(raw){
  if(!raw||raw.format!=='gn-research-handoff'||raw.version!==1)throw new Error('Unknown research draft format.');
  if(JSON.stringify(raw).length>12000)throw new Error('Research draft is too large.');
  const item=validatePhrase(raw,1);
  if(!item)throw new Error('Research draft needs a phrase.');
  if(!LOOKUP_CIPHERS.some(c=>c.id===raw.cipher))throw new Error('Unknown research cipher.');
  const value=targetKey(raw.value),values=calculateLookup(item.phrase);
  if(String(values[raw.cipher])!==value)throw new Error('Research value does not match the phrase and cipher.');
  if(typeof raw.notes!=='string'||raw.notes.length>3000)throw new Error('Notes must be text up to 3,000 characters.');
  return {format:'gn-research-handoff',version:1,...item,cipher:raw.cipher,value,notes:raw.notes};
}
export function createHandoff(row,cipher,value,notes=''){
  const source=row.sources?.find(s=>s.source)||row.sources?.[0]||{};
  return validateHandoff({format:'gn-research-handoff',version:1,phrase:row.phrase,source:source.source??'',context:source.context??'',cipher,value,notes});
}
export function notebookFields(raw){
  const draft=validateHandoff(raw),cipher=LOOKUP_CIPHERS.find(c=>c.id===draft.cipher);
  const body=[`Exact lookup: ${draft.phrase} = ${draft.value} in ${cipher.label}.`,
    draft.cipher==='latin'?'Latin uses its own chart. The notebook calculation table shows the four standard English ciphers; this Latin equality is retained here as lookup evidence.':'The lookup used standard English A–Z rules: digits ignored, no S=10 exception.',
    draft.context?'Source context: '+draft.context:'',draft.notes?'My notes: '+draft.notes:'',
    'Equal totals alone do not establish meaning or predictive value.'].filter(Boolean).join('\n\n');
  return {title:draft.phrase.slice(0,100),phrases:draft.phrase,source:draft.source,body,type:draft.source?'source':'calculation'};
}
export function encodeHandoff(raw){
  const bytes=new TextEncoder().encode(JSON.stringify(validateHandoff(raw)));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function decodeHandoff(encoded){
  if(typeof encoded!=='string'||encoded.length>20000||!encoded||!/^[a-zA-Z0-9_-]+$/.test(encoded))throw new Error('Invalid research draft link.');
  const bytes=Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  return validateHandoff(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
