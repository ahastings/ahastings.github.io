import {lookupParts, phraseKey, displayPhrase, LOOKUP_CIPHERS} from './engine.mjs';

export const FOUNDATION = ['ordinal','reduction','reverse','reverseReduction'];
export const CIPHER_LABELS = {ordinal:'Ordinal',reduction:'Ordinal Reduction',reverse:'Reverse Ordinal',reverseReduction:'Reverse Reduction',latin:'Latin'};
export const SETTINGS_KEY = 'gn-lookup-display-v1';
export function normalizeSettings(raw){
  return {version:1,latin:typeof raw?.latin==='boolean'?raw.latin:true,letters:typeof raw?.letters==='boolean'?raw.letters:false};
}
export function wordBreakdown(text,cipher){
  return displayPhrase(text).split(' ').filter(Boolean).map(word=>{
    const letters=lookupParts(word,cipher);
    return {word,letters,total:letters.reduce((n,p)=>n+p.value,0)};
  });
}
export function findPhraseMatches(index,raw,cipher,collection='all'){
  if(!LOOKUP_CIPHERS.some(c=>c.id===cipher))throw new Error('Choose a supported cipher.');
  const phrase=displayPhrase(raw);
  if(!phrase || phrase.length>200 || !/[a-z]/i.test(phrase))throw new Error('Enter a phrase with A–Z letters, up to 200 characters.');
  const key=phraseKey(phrase);
  const selected=s=>collection==='all'||(collection==='starter'?s.collectionId!=='user':s.collectionId===collection);
  const items=index.records.filter(r=>phraseKey(r.phrase)===key).map(r=>({...r,sources:r.sources.filter(selected)})).filter(r=>r.sources.length);
  return {phrase,cipher,target:items.length?String(items[0].values[cipher]):'',count:items.length,page:0,pages:1,items};
}
