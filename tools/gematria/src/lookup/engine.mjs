import {calculate, CIPHERS, parts} from './core.js';

// Latin chart values are factual mappings, separately documented in cipher-sources.json.
export const LATIN_WEIGHTS = Object.freeze([1,2,3,4,5,6,7,8,9,600,10,20,30,40,50,60,70,80,90,100,200,700,900,300,400,500]);
export const LOOKUP_CIPHERS = Object.freeze([...CIPHERS,{id:'latin',label:'Latin',short:'Latin',rule:'Latin chart; formerly “Jewish” in Gematrinator. Not Hebrew gematria.'}]);
export const LIMITS = Object.freeze({bytes:1048576,rows:20000,phrase:200,context:600,source:2000});
export const displayPhrase = value => String(value).normalize('NFC').trim().replace(/\s+/gu,' ');
export const phraseKey = value => displayPhrase(value).toLocaleLowerCase('en-US');
export function calculateLookup(text){
  const values=calculate(text);let latin=0;
  for(const ch of text){if(/^[a-z]$/i.test(ch))latin+=LATIN_WEIGHTS[ch.toUpperCase().charCodeAt(0)-65];}
  return {...values,latin};
}
export function lookupParts(text,cipher){
  if(cipher!=='latin')return parts(text,cipher).map(p=>({char:p.char,value:p.value}));
  return [...text].filter(c=>/^[a-z]$/i.test(c)).map(c=>({char:c.toUpperCase(),value:LATIN_WEIGHTS[c.toUpperCase().charCodeAt(0)-65]}));
}
export function targetKey(raw){
  const text=String(raw).trim();
  if(!/^\d{1,128}$/.test(text))throw new Error('Enter a whole number from 0 upward, using digits only (up to 128 digits).');
  return BigInt(text).toString();
}
export function checkedSource(raw){
  if(raw===''||raw==null)return '';
  if(typeof raw!=='string'||raw.length>LIMITS.source)throw new Error('Source URL is too long or invalid.');
  let url;try{url=new URL(raw)}catch{throw new Error('Source links must be complete http or https URLs.');}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Source links must use http/https without embedded credentials.');
  return url.href;
}
export function validatePhrase(row,line){
  const item=typeof row==='string'?{phrase:row}:row;
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.phrase!=='string')throw new Error(`Entry ${line}: expected a phrase string.`);
  const phrase=displayPhrase(item.phrase);
  if(!phrase)return null;
  if(phrase.length>LIMITS.phrase)throw new Error(`Entry ${line}: phrases must be 200 characters or fewer; no silent truncation.`);
  if(!/[a-z]/i.test(phrase))throw new Error(`Entry ${line}: no supported English A–Z letters.`);
  const context=item.context??'';
  if(typeof context!=='string'||context.length>LIMITS.context)throw new Error(`Entry ${line}: context must be text up to 600 characters.`);
  return {phrase,source:checkedSource(item.source??''),context};
}
export function parseImport(text,filename='phrases.txt'){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>LIMITS.bytes)throw new Error('Import must be 1 MB or smaller.');
  let rows,name=filename.replace(/\.[^.]+$/,'').slice(0,80)||'My phrases';
  const clean=text.replace(/^\uFEFF/,'');
  if(/\.json$/i.test(filename)){
    let data;try{data=JSON.parse(clean)}catch{throw new Error('The import is not valid JSON.');}
    if(data?.format==='gematria-notebook'&&data.version===1){
      if(!Array.isArray(data.notes)||data.notes.length>100)throw new Error('Notebook backups must contain up to 100 entries.');
      name='My notebook phrases';rows=[];
      for(const note of data.notes){
        if(!note||typeof note.title!=='string'||typeof note.phrases!=='string'||note.phrases.length>50000||(note.body!==undefined&&typeof note.body!=='string'))throw new Error('The notebook backup has an invalid research entry.');
        const rules=(note.options?.digits==='add'?'digits added':'digits ignored')+(note.options?.s10?' / S=10':'');
        const context=`Notebook: ${note.title}. Original rules: ${rules}. Lookup recalculates with standard charts. ${note.body??''}`.slice(0,LIMITS.context);
        for(const phrase of note.phrases.split(/\r\n|\n|\r/))rows.push({phrase,source:note.source??'',context});
      }
    }else{
      if(data?.format!=='gn-phrase-list'||data.version!==1||!Array.isArray(data.phrases))throw new Error('Use a version 1 phrase-list or notebook-backup JSON file, or a plain .txt list.');
      if(data.name!==undefined&&(typeof data.name!=='string'||data.name.length>80))throw new Error('Collection name must be text up to 80 characters.');
      name=data.name||name;rows=data.phrases;
    }
  }else if(/\.txt$/i.test(filename)){rows=clean.split(/\r\n|\n|\r/);}
  else throw new Error('Choose a plain .txt file or a gn-phrase-list .json file.');
  if(rows.length>LIMITS.rows)throw new Error('Import is limited to 20,000 lines/entries.');
  const accepted=[],seen=new Set();let blanks=0,duplicates=0;
  for(let i=0;i<rows.length;i++){
    const row=validatePhrase(rows[i],i+1);if(!row){blanks++;continue;}
    const key=phraseKey(row.phrase);if(seen.has(key)){duplicates++;continue;}seen.add(key);accepted.push(row);
  }
  if(!accepted.length)throw new Error('No phrases were found in this file.');
  return {format:'gn-phrase-list',version:1,name,phrases:accepted,duplicates,blanks};
}
export function makeIndex(rawRows){
  const unique=new Map();let duplicates=0;
  for(const row of rawRows){
    const item=validatePhrase(row,unique.size+1);if(!item)continue;
    const key=phraseKey(item.phrase),sources=row.sources??[{collectionId:row.collectionId??'user',source:item.source,context:item.context,qid:row.qid??'',revision:row.revision??null}];
    if(unique.has(key)){
      duplicates++;const old=unique.get(key);
      for(const source of sources)if(!old.sources.some(s=>s.collectionId===source.collectionId&&s.source===source.source))old.sources.push({...source});
    }else unique.set(key,{id:key,phrase:item.phrase,values:calculateLookup(item.phrase),sources:sources.map(s=>({...s,source:checkedSource(s.source??'')}))});
  }
  const records=[...unique.values()].sort((a,b)=>a.phrase.localeCompare(b.phrase,'en',{sensitivity:'base'})||a.phrase.localeCompare(b.phrase,'en'));
  const byCipher=Object.fromEntries(LOOKUP_CIPHERS.map(c=>[c.id,new Map()]));
  const maxima=Object.fromEntries(LOOKUP_CIPHERS.map(c=>[c.id,0]));
  for(const row of records)for(const cipher of LOOKUP_CIPHERS){const key=String(row.values[cipher.id]);if(!byCipher[cipher.id].has(key))byCipher[cipher.id].set(key,[]);byCipher[cipher.id].get(key).push(row);maxima[cipher.id]=Math.max(maxima[cipher.id],row.values[cipher.id]);}
  return {records,byCipher,maxima,duplicates};
}
export function findMatches(index,raw,cipher,collection='all',page=0,pageSize=20){
  const key=targetKey(raw);if(!LOOKUP_CIPHERS.some(c=>c.id===cipher))throw new Error('Choose a supported cipher.');
  if(!Number.isInteger(pageSize)||pageSize<1||pageSize>100)throw new Error('Page size must be between 1 and 100.');
  const selected=s=>collection==='all'||(collection==='starter'?s.collectionId!=='user':s.collectionId===collection);
  const all=(index.byCipher[cipher].get(key)??[]).filter(r=>r.sources.some(selected));
  const pages=Math.max(1,Math.ceil(all.length/pageSize));const bounded=Math.max(0,Math.min(Number.isInteger(page)?page:0,pages-1));
  return {target:key,cipher,count:all.length,page:bounded,pages,items:all.slice(bounded*pageSize,(bounded+1)*pageSize).map(r=>({...r,sources:r.sources.filter(selected)}))};
}
