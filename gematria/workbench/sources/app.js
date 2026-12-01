import {parseDocuments,validateLibrary,findText,matchDraft,LIMITS} from './search-core.mjs';
import {encodeHandoff} from '../lookup/handoff.mjs';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
let documents=[],selection=null;
function library(){
 $('clear-library').disabled=!documents.length;
 const pages=documents.reduce((n,d)=>n+d.pages.length,0);
 $('library-status').textContent=`${documents.length} ${documents.length===1?'document':'documents'} · ${pages.toLocaleString()} ${pages===1?'page':'pages'} loaded in this tab.`;
 $('document-list').replaceChildren(...documents.map(d=>node('li',`${d.title} · ${d.pages.length} ${d.pages.length===1?'page':'pages'}`)));
}
function add(next){validateLibrary([...documents,...next]);documents=[...documents,...next];library();if($('source-query').value.trim())search();}
function search(){
 $('source-results').replaceChildren();$('query-values').replaceChildren();
 try{
  if(!documents.length)throw Error('Choose a file or paste source text first.');
  const result=findText(documents,$('source-query').value);
  $('search-status').textContent=`${result.occurrences} occurrences on ${result.pageCount} ${result.pageCount===1?'page':'pages'}. ${result.pageCount>40?'Showing the first 40 matching pages.':''}`;
  for(const [id,label] of [['ordinal','Ordinal'],['reduction','Reduction'],['reverse','Reverse'],['reverseReduction','Rev. reduction']]){
   const card=node('div');card.append(node('span',label),node('strong',String(result.values[id])));$('query-values').append(card);
  }
  for(const match of result.matches){
   const card=node('article');card.className='source-result';
   card.append(node('h3',match.title),node('p','Page '+match.page),node('blockquote',match.excerpt));
   if(match.source){const a=node('a','Open source');a.href=match.source;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
   const button=node('button','Review in notebook');button.type='button';button.disabled=!/[a-z]/i.test(match.query);
   button.addEventListener('click',()=>{selection=match;$('review-summary').textContent=`${match.query} · ${match.title}, page ${match.page}`;$('review-notes').value='';$('review-status').textContent='';prepareNotebookReview();$('source-review').showModal();});
   card.append(button);$('source-results').append(card);
  }
 }catch(error){$('search-status').textContent=error.message;}
}
$('source-files').addEventListener('change',async event=>{
 try{
  const files=[...event.target.files];if(!files.length)return;
  if(files.length>LIMITS.documents)throw Error('Choose up to 40 files.');
  if(files.reduce((n,file)=>n+file.size,0)>LIMITS.totalBytes)throw Error('Choose up to 10 MB of files at once.');
  const next=[];for(const file of files){if(file.size>LIMITS.fileBytes)throw Error('Each file must be 10 MB or smaller.');next.push(...parseDocuments(await file.text(),file.name));}
  add(next);
 }catch(error){$('library-status').textContent='Import rejected: '+error.message+' Previously loaded text is unchanged.';}
 finally{event.target.value='';}
});
$('paste-form').addEventListener('submit',event=>{
 event.preventDefault();
 try{const json=JSON.stringify({format:'gn-documents',version:1,documents:[{title:$('document-title').value,source:$('document-source').value,pages:[{page:1,text:$('document-text').value}]}]});add(parseDocuments(json,'pasted.json'));$('document-text').value='';}
 catch(error){$('library-status').textContent='Text not added: '+error.message+' Previously loaded text is unchanged.';}
});
$('search-form').addEventListener('submit',event=>{event.preventDefault();search();});
$('clear-library').addEventListener('click',()=>{documents=[];selection=null;library();$('source-results').replaceChildren();$('query-values').replaceChildren();$('search-status').textContent='Loaded text cleared from this tab.';});
$('cancel-review').addEventListener('click',()=>$('source-review').close());
function prepareNotebookReview(){
  if(!selection)return;
  try{$('continue-review').href='../notebook/index.html#lookup='+encodeHandoff(matchDraft(selection,$('review-notes').value));$('continue-review').removeAttribute('aria-disabled');$('review-status').textContent='';}
  catch(error){$('continue-review').removeAttribute('href');$('continue-review').setAttribute('aria-disabled','true');$('review-status').textContent=error.message;}
 }
 $('review-form').addEventListener('submit',event=>{event.preventDefault();prepareNotebookReview();});
 $('review-notes').addEventListener('input',prepareNotebookReview);
 $('continue-review').addEventListener('click',()=>{if($('continue-review').hasAttribute('href'))$('source-review').close();});
