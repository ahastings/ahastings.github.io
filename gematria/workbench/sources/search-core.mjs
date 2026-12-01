import {checkedSource,calculateLookup} from '../lookup/engine.mjs';
import {createHandoff} from '../lookup/handoff.mjs';
export const LIMITS={fileBytes:10*1024*1024,totalBytes:10*1024*1024,documents:40,pages:10000,pageCharacters:500000,query:200};
export const byteLength=value=>new TextEncoder().encode(value).length;
function title(value){if(typeof value!=='string'||!value.trim()||value.length>180)throw Error('Document titles must contain 1–180 characters.');return value.trim();}
function document(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.pages)||!raw.pages.length)throw Error('Each document needs at least one text page.');
 const name=title(raw.title),source=checkedSource(raw.source??'');
 if(raw.pages.length>LIMITS.pages)throw Error('A library can contain up to 10,000 pages.');
 const pages=raw.pages.map((p,i)=>{
  if(!p||!Number.isSafeInteger(p.page)||p.page<1||p.page>1000000||typeof p.text!=='string'||p.text.length>LIMITS.pageCharacters)throw Error('Each page needs a positive page number and up to 500,000 text characters.');
  return {page:p.page,text:p.text};
 });
 if(!pages.some(p=>p.text.trim()))throw Error('The document has no searchable text.');
 if(new Set(pages.map(p=>p.page)).size!==pages.length)throw Error('Page numbers must be unique within a document.');
 return {title:name,source,pages};
}
export function parseDocuments(text,filename='notes.txt'){
 if(typeof text!=='string'||byteLength(text)>LIMITS.fileBytes)throw Error('Choose a file up to 10 MB.');
 const clean=text.replace(/^\uFEFF/,'');let docs;
 if(/\.txt$/i.test(filename))docs=[document({title:filename.replace(/\.txt$/i,'').slice(0,180)||'My text',pages:clean.split('\f').map((text,i)=>({page:i+1,text}))})];
 else if(/\.(json|js)$/i.test(filename)){
  let json=clean;
  if(/\.js$/i.test(filename)){
   const wrapped=clean.match(/^\s*window\.GEMATRIA_CORPUS\s*=\s*([\s\S]*?)\s*;?\s*$/);
   if(!wrapped)throw Error('Legacy files must contain only window.GEMATRIA_CORPUS = JSON; no script is run.');
   json=wrapped[1];
  }
  let raw;try{raw=JSON.parse(json);}catch{throw Error('The file is not valid data-only JSON.');}
  if(Array.isArray(raw?.documents)&&Array.isArray(raw?.pages)&&raw.format===undefined)raw=legacyDocuments(raw);
  if(raw?.format!=='gn-documents'||raw.version!==1||!Array.isArray(raw.documents))throw Error('Use version 1 gn-documents JSON, a legacy local corpus, or a .txt file.');
  if(!raw.documents.length||raw.documents.length>LIMITS.documents)throw Error('Choose 1–40 documents.');
  docs=raw.documents.map(document);
 }else throw Error('Choose a .txt, document .json, or legacy corpus-data.js file.');
 validateLibrary(docs);return docs;
}
function legacyDocuments(raw){
 if(!raw.documents.length||raw.documents.length>LIMITS.documents||raw.pages.length>LIMITS.pages)throw Error('Legacy corpus exceeds the document or page limit.');
 const docs=new Map();
 for(const d of raw.documents){if(!Number.isSafeInteger(d.id)||d.id<0||docs.has(d.id))throw Error('Legacy document IDs must be unique nonnegative integers.');docs.set(d.id,{title:d.title,source:d.source??'',pages:[]});}
 for(const p of raw.pages){if(!p||!docs.has(p.d))throw Error('Legacy page refers to an unknown document.');docs.get(p.d).pages.push({page:p.p,text:p.t});}
 return {format:'gn-documents',version:1,documents:[...docs.values()]};
}
export function validateLibrary(docs){
 if(docs.length>LIMITS.documents)throw Error('A tab can contain up to 40 documents.');
 if(docs.reduce((n,d)=>n+d.pages.length,0)>LIMITS.pages)throw Error('A tab can contain up to 10,000 pages.');
 if(docs.reduce((n,d)=>n+d.pages.reduce((n,p)=>n+byteLength(p.text),0),0)>LIMITS.totalBytes)throw Error('The combined text must be 10 MB or smaller.');
 return docs;
}
export function findText(docs,raw){
 const query=String(raw).trim();
 if(!query||query.length>LIMITS.query)throw Error('Enter 1–200 characters to search.');
 const pattern=query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const regex=new RegExp(pattern,'giu');let pageCount=0,occurrences=0;const matches=[];
 for(const doc of docs)for(const page of doc.pages){
  let hit=null,count=0;for(const found of page.text.matchAll(regex)){hit??=found;count++;}if(!hit)continue;
  pageCount++;occurrences+=count;if(matches.length>=40)continue;
  const start=Math.max(0,hit.index-100),end=Math.min(page.text.length,hit.index+hit[0].length+180);
  matches.push({title:doc.title,page:page.page,source:doc.source,query,excerpt:(start?'…':'')+page.text.slice(start,end)+(end<page.text.length?'…':'')});
 }
 return {query,pageCount,occurrences,matches,values:calculateLookup(query)};
}
export function matchDraft(match,notes=''){
 const context=`${match.title} · page ${match.page}: ${match.excerpt}`.slice(0,600);
 return createHandoff({phrase:match.query,sources:[{source:match.source,context}]},'ordinal',calculateLookup(match.query).ordinal,notes);
}
