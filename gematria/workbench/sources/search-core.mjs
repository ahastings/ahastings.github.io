import {checkedSource,calculateLookup} from '../lookup/engine.mjs';
import {createHandoff} from '../lookup/handoff.mjs';
export const LIMITS={fileBytes:5*1024*1024,totalBytes:10*1024*1024,documents:40,pages:10000,pageCharacters:500000,query:200};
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
 if(typeof text!=='string'||byteLength(text)>LIMITS.fileBytes)throw Error('Choose a file up to 5 MB.');
 const clean=text.replace(/^\uFEFF/,'');let docs;
 if(/\.txt$/i.test(filename))docs=[document({title:filename.replace(/\.txt$/i,'').slice(0,180)||'My text',pages:clean.split('\f').map((text,i)=>({page:i+1,text}))})];
 else if(/\.json$/i.test(filename)){
  let raw;try{raw=JSON.parse(clean);}catch{throw Error('The file is not valid JSON.');}
  if(raw?.format!=='gn-documents'||raw.version!==1||!Array.isArray(raw.documents))throw Error('Use version 1 gn-documents JSON or a .txt file.');
  if(!raw.documents.length||raw.documents.length>LIMITS.documents)throw Error('Choose 1–40 documents.');
  docs=raw.documents.map(document);
 }else throw Error('Choose a .txt or gn-documents .json file.');
 validateLibrary(docs);return docs;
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
  const found=[...page.text.matchAll(regex)];if(!found.length)continue;
  pageCount++;occurrences+=found.length;if(matches.length>=40)continue;
  const hit=found[0],start=Math.max(0,hit.index-100),end=Math.min(page.text.length,hit.index+hit[0].length+180);
  matches.push({title:doc.title,page:page.page,source:doc.source,query,excerpt:(start?'…':'')+page.text.slice(start,end)+(end<page.text.length?'…':'')});
 }
 return {query,pageCount,occurrences,matches,values:calculateLookup(query)};
}
export function matchDraft(match,notes=''){
 const context=`${match.title} · page ${match.page}: ${match.excerpt}`.slice(0,600);
 return createHandoff({phrase:match.query,sources:[{source:match.source,context}]},'ordinal',calculateLookup(match.query).ordinal,notes);
}
