import {CIPHERS, DEFAULT_WATCH, calculate, parts, entries, sharedValues, dateInfo, datePhrase, numberWords, localToday, csvCell, encodeShare, decodeShare} from './core.js';
import {safeUrl,validNote,cleanNote,readNotes,changeNotes,saveResearch,mergeResearch} from './note-store.mjs';

const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEYS={notes:'gn-workbench-notes-v1',draft:'gn-workbench-draft-v1',watch:'gn-workbench-watch-v1'};
let notes=[],selected={row:0,cipher:'ordinal'},editing=null,editingSnapshot=null,savingResearch=false,active='calculator',toastTimer;
function toast(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4200)}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function persist(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{toast('Browser storage is unavailable or full. Export a backup to keep your work.');return false}}
const options=()=>({digits:$('#digits').value,s10:$('#s10').checked});
const rows=()=>entries($('#phrases').value).map(phrase=>({phrase,values:calculate(phrase,options())}));
const ruleLabel=o=>`${o.digits==='add'?'Digits added individually':'Digits ignored'}${o.s10?' · Reduction: S=10':''}`;
const target=()=>$('#target').value.trim()===''?null:Number($('#target').value);
function applyDraft(d){if(!d||typeof d.phrases!=='string')return;$('#phrases').value=d.phrases.slice(0,50000);$('#digits').value=d.digits==='add'?'add':'ignore';$('#s10').checked=d.s10===true;$('#target').value=Number.isFinite(d.target)&&d.target>=0?d.target:'';}
function getDraft(){return {phrases:$('#phrases').value,...options(),target:target()}}
function showView(view,updateHash=true){
  const previousView=document.activeElement?.closest('.view');
  if(!['calculator','daily','notebook','methods'].includes(view))view='calculator';active=view;
  document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==`view-${view}`);
  document.querySelectorAll('[data-view]').forEach(a=>{a.classList.toggle('active',a.dataset.view===view);if(a.dataset.view===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  $('#breadcrumb').textContent=`Workspace / ${{calculator:'Calculator',daily:'Daily numbers',notebook:'Notebook',methods:'Cipher guide'}[view]}`;
  if(updateHash)history.replaceState(null,'',`#${view}`);if(view==='notebook'){refreshNotes();renderNotebook();}if(view==='daily')renderDaily();
  if(previousView?.hidden){const heading=$(`#view-${view} h1`);heading.setAttribute('tabindex','-1');heading.focus();}
}
function table(data,interactive=false,useOptions=options()){
  const t=target(),short={ordinal:'Ord.',reduction:'Red.',reverse:'Rev.',reverseReduction:'Rev. red.'};return `<table><thead><tr><th scope="col">Phrase</th>${CIPHERS.map(c=>`<th scope="col"><span class="full-name">${esc(c.short)}</span><abbr class="short-name" title="${c.label}">${short[c.id]}</abbr>${c.id==='reduction'&&useOptions.s10?'<small>S=10</small>':''}</th>`).join('')}</tr></thead><tbody>${data.map((r,i)=>`<tr><th scope="row">${esc(r.phrase)}</th>${CIPHERS.map(c=>`<td class="${r.values[c.id]===t?'hit':''}">${interactive?`<button type="button" data-row="${i}" data-cipher="${c.id}" class="total-button ${selected.row===i&&selected.cipher===c.id?'selected':''}" aria-label="${esc(r.phrase)}, ${c.label}: ${r.values[c.id]}">${r.values[c.id]}</button>`:r.values[c.id]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function renderCalc(save=true){
  const focused=document.activeElement,focusRow=focused?.dataset?.row,focusCipher=focused?.dataset?.cipher,focusTarget=focused?.dataset?.target;
  const data=rows();if(selected.row>=data.length)selected.row=0;
  $('#phrase-count').textContent=`${data.length} phrase${data.length===1?'':'s'} · up to 250`;
  $('#rule-badge').textContent=options().s10?'S=10 exception':options().digits==='add'?'Digits added':'Standard';
  $('#results').innerHTML=data.length?table(data,true):'<div class="empty"><span>Start with a word.</span><p>Your four cipher totals will appear here.</p></div>';
  renderBreakdown(data);
  const groups=sharedValues(data),shown=groups.slice(0,12);$('#match-count').textContent=`${groups.length} shared total${groups.length===1?'':'s'}`;
  $('#connections').innerHTML=shown.length?shown.map(([n,hits])=>`<button type="button" class="connection" data-target="${n}"><strong>${n}</strong><span>${hits.slice(0,4).map(h=>`${esc(h.phrase)} <small>· ${esc(h.cipher)}</small>`).join('<br>')}${hits.length>4?`<small> +${hits.length-4} more</small>`:''}</span></button>`).join(''):'<div class="empty compact">No shared totals across different phrases in this list.</div>';
  if(save)persist(KEYS.draft,getDraft());
  if(focusRow!==undefined)$('#results').querySelector(`[data-row="${focusRow}"][data-cipher="${focusCipher}"]`)?.focus({preventScroll:true});
  else if(focusTarget!==undefined)$('#connections').querySelector(`[data-target="${focusTarget}"]`)?.focus({preventScroll:true});
}
function renderBreakdown(data=rows()){
  const row=data[selected.row];$('#breakdown').hidden=!row;if(!row)return;
  const cipher=CIPHERS.find(c=>c.id===selected.cipher),letters=parts(row.phrase,cipher.id,options());
  $('#breakdown').innerHTML=`<div class="breakdown-title"><div><span class="eyebrow">LETTER BY LETTER</span><h3>${esc(row.phrase)}</h3></div><span class="small">${cipher.label}${options().s10&&cipher.id==='reduction'?' · S=10':''}</span></div><div class="letter-grid">${letters.map(l=>`<span class="letter"><b>${l.char}</b><small>${l.value}</small></span>`).join('')}<span class="letter letter-sum"><b>Σ</b><small>${row.values[cipher.id]}</small></span></div>${!letters.length?'<p class="small">No supported letters or digits under the current rules.</p>':''}`;
}
function renderDaily(){
  let info;try{info=dateInfo($('#scan-date').value)}catch{return}
  $('#date-label').textContent=info.label;$('#date-position').textContent=`${info.weekday} · Day ${info.dayOfYear} of ${info.daysInYear}`;
  $('#date-values').innerHTML=info.methods.map(m=>`<article class="date-stat"><span>${m.label}</span><strong>${m.value}</strong><code>${m.formula}</code></article>`).join('');
  const p=datePhrase(info,$('#wording').value==='ordinal'), phrases=[p,`${p} ${numberWords(info.year)}`];
  $('#date-phrases').innerHTML=table(phrases.map(phrase=>({phrase,values:calculate(phrase)})),false,{s10:false});
  const watch=new Set($('#watch-numbers').value.split(/[\s,]+/).filter(Boolean).map(Number).filter(n=>Number.isInteger(n)&&n>0));
  const hits=info.methods.filter(m=>watch.has(m.value));
  $('#watch-hits').innerHTML=hits.length?hits.map(h=>`<div class="watch-hit"><strong>${h.value}</strong><span>${h.label}</span></div>`).join(''):'<p class="small watch-empty">No exact watch-number matches in these four date methods.</p>';
}
function refreshNotes(){try{notes=readNotes(localStorage);return true}catch(error){toast(error.message||'Browser storage is unavailable. Export your work before closing.');return false}}
async function commitNotes(transform){try{notes=await changeNotes(localStorage,transform,navigator.locks);renderNotebook();return true}catch(error){toast(error.message||'Browser storage is unavailable or full. Export a backup to keep your work.');return false}}
function renderNotebook(){
  $('#saved-count').textContent=notes.length;const search=$('#search-notes').value.toLowerCase();const filtered=notes.filter(n=>[n.title,n.body,n.phrases].join(' ').toLowerCase().includes(search));
  $('#note-list').innerHTML=filtered.length?filtered.map(n=>`<article class="note panel"><div class="note-top"><span class="note-tag">${{calculation:'Calculation',source:'Sourced observation',interpretation:'Interpretation'}[n.type]}</span><time datetime="${esc(n.created)}">${new Date(n.created).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</time></div><h2>${esc(n.title)}</h2><p class="note-phrases">${entries(n.phrases).slice(0,5).map(esc).join(' · ')}${entries(n.phrases).length>5?'…':''}</p>${n.body?`<p class="note-body">${esc(n.body)}</p>`:''}${n.source?`<a class="source-link" href="${esc(n.source)}" target="_blank" rel="noopener noreferrer">${esc(new URL(n.source).hostname)}</a>`:''}<p class="small">${ruleLabel(n.options)}</p><div class="action-row"><button class="button" type="button" data-open="${esc(n.id)}">Open calculation</button><button class="text-button" type="button" data-edit="${esc(n.id)}">Edit notes</button><button class="text-button delete" type="button" data-delete="${esc(n.id)}">Delete</button></div></article>`).join(''):`<div class="empty notebook-empty"><span>${search?'No matching research.':'Give your ideas a place to stay.'}</span><p>${search?'Try a different word.':'Save a calculation to begin your notebook.'}</p>${search?'':'<a class="button" href="#calculator">Start a calculation</a>'}</div>`;
}
function openSave(note){if(!note&&!rows().length){toast('Enter a phrase before saving.');return}editing=note?.id??null;editingSnapshot=note?JSON.stringify(note):null;$('#dialog-title').textContent=note?'Edit research':'Save this research';$('#note-title').value=note?.title??(rows()[0]?.phrase.slice(0,100)??'');$('#note-body').value=note?.body??'';$('#note-source').value=note?.source??'';$('#note-type').value=note?.type??'calculation';$('#note-source').setCustomValidity('');$('#save-dialog').showModal()}
function download(content,type,name){const blob=content instanceof Blob?content:new Blob([content],{type});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
async function share(){
  const phrases=entries($('#phrases').value);if(!phrases.length){toast('Add a phrase to share.');return}
  let encoded;try{encoded=encodeShare({v:1,phrases:phrases.join('\n'),...options(),target:target()})}catch(err){toast(err.message);return}if(encoded.length>15000){toast('This list is too long for a share link. Use CSV or a notebook backup.');return}
  const url=new URL(location.href);url.search='';url.hash='g='+encoded;
  try{await navigator.clipboard.writeText(url.href);toast('Share link copied. Includes phrases and rules; excludes private notes.')}catch{window.prompt('Copy your share link (phrases and rules only):',url.href)}
}
function exportImage(){
  const data=rows();if(!data.length){toast('Add a phrase to export.');return}const subset=data.slice(0,8),canvas=document.createElement('canvas');canvas.width=1440;canvas.height=380+subset.length*72;const ctx=canvas.getContext('2d');ctx.fillStyle='#081827';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#76dbf6';ctx.font='24px sans-serif';ctx.fillText('GEMATRIA TIDE',64,67);ctx.fillStyle='#f3f0fb';ctx.font='40px Georgia';ctx.fillText('Words into numbers.',64,130);const columns=[710,900,1090,1300];ctx.font='18px sans-serif';ctx.fillStyle='#b0c8da';CIPHERS.forEach((c,i)=>ctx.fillText(c.short,columns[i]-80,195));
  subset.forEach((r,i)=>{const y=250+i*72;ctx.fillStyle='#f3f0fb';ctx.font='25px sans-serif';const phrase=r.phrase.length>35?r.phrase.slice(0,34)+'…':r.phrase;ctx.fillText(phrase,64,y);CIPHERS.forEach((c,j)=>{ctx.fillStyle=r.values[c.id]===target()?'#ddc28b':'#a6e9fc';ctx.fillText(String(r.values[c.id]),columns[j]-50,y)});ctx.strokeStyle='#2b4b63';ctx.beginPath();ctx.moveTo(64,y+24);ctx.lineTo(1376,y+24);ctx.stroke()});ctx.fillStyle='#b0c8da';ctx.font='18px sans-serif';ctx.fillText(ruleLabel(options())+ (data.length>8?' · First 8 of '+data.length+' phrases':''),64,canvas.height-105);ctx.fillText('Equal totals show arithmetic matches; meaning requires context.',64,canvas.height-72);ctx.fillStyle='#76dbf6';ctx.font='24px sans-serif';ctx.fillText('armanhastings.com/gematria/',64,canvas.height-32);canvas.toBlob(b=>{if(b)download(b,'image/png','gematria-calculation.png')},'image/png');
}

document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');if(link&&!link.classList.contains('skip')){e.preventDefault();showView(link.hash.slice(1));return}
  const cell=e.target.closest('[data-row]');if(cell){selected={row:Number(cell.dataset.row),cipher:cell.dataset.cipher};renderCalc(false)}
  const match=e.target.closest('[data-target]');if(match){$('#target').value=match.dataset.target;renderCalc();toast(`Highlighting ${match.dataset.target} across all four ciphers.`)}
});
let debounce;$('#phrases').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>renderCalc(),120)});
['#digits','#s10','#target'].forEach(s=>$(s).addEventListener('input',()=>renderCalc()));
$('#target-clear').addEventListener('click',()=>{$('#target').value='';renderCalc()});
$('#sample').addEventListener('click',()=>{$('#phrases').value='Love\nSun\nMoon\nEarth';$('#digits').value='ignore';$('#s10').checked=false;$('#target').value=54;selected={row:0,cipher:'ordinal'};renderCalc()});
$('#clear').addEventListener('click',()=>{$('#phrases').value='';renderCalc();$('#phrases').focus()});
$('#save').addEventListener('click',()=>openSave());$('#close-dialog').addEventListener('click',()=>$('#save-dialog').close());
$('#save-dialog').addEventListener('close',()=>{if(active==='notebook'){const opener=[...document.querySelectorAll('#note-list [data-edit]')].find(button=>button.dataset.edit===editing);(opener??$('#search-notes')).focus();}else $('#save').focus();});
$('#note-source').addEventListener('input',()=>$('#note-source').setCustomValidity(''));
$('#save-form').addEventListener('submit',async e=>{
 e.preventDefault();if(savingResearch)return;const source=$('#note-source').value.trim();
 if(source&&!safeUrl(source)){$('#note-source').setCustomValidity('Use an http or https source link without embedded credentials.');$('#note-source').reportValidity();return}
 const values={title:$('#note-title').value.trim()||'Untitled research',source:safeUrl(source),body:$('#note-body').value,type:$('#note-type').value};
 savingResearch=true;const saved=await commitNotes(latest=>{const old=latest.find(n=>n.id===editing);const note={...values,id:old?.id??crypto.randomUUID(),created:old?.created??new Date().toISOString(),phrases:old?.phrases??entries($('#phrases').value).join('\n'),options:old?.options??options()};return saveResearch(latest,note,editing,editingSnapshot)});savingResearch=false;
 if(saved){$('#save-dialog').close();toast('Research saved to this browser.');}
});
$('#share').addEventListener('click',share);$('#export-card').addEventListener('click',exportImage);
$('#export-csv').addEventListener('click',()=>{const data=rows();if(!data.length){toast('Add a phrase to export.');return}const csv=[['Phrase',...CIPHERS.map(c=>c.label),'Rules'],...data.map(r=>[r.phrase,...CIPHERS.map(c=>r.values[c.id]),ruleLabel(options())])].map(row=>row.map(csvCell).join(',')).join('\r\n');download('\ufeff'+csv,'text/csv;charset=utf-8','gematria-calculations.csv')});
$('#scan-date').value=localToday();$('#watch-numbers').value=read(KEYS.watch,DEFAULT_WATCH.join(', '));$('#scan-date').addEventListener('input',renderDaily);$('#wording').addEventListener('input',renderDaily);$('#watch-numbers').addEventListener('input',()=>{persist(KEYS.watch,$('#watch-numbers').value.slice(0,1000));renderDaily()});
$('#today').addEventListener('click',()=>{$('#scan-date').value=localToday();renderDaily()});
$('#date-to-calc').addEventListener('click',()=>{try{const info=dateInfo($('#scan-date').value),p=datePhrase(info,$('#wording').value==='ordinal');$('#phrases').value=p+'\n'+p+' '+numberWords(info.year);$('#s10').checked=false;$('#digits').value='ignore';renderCalc();showView('calculator')}catch{toast('Choose a valid date.')}});
$('#search-notes').addEventListener('input',renderNotebook);
$('#note-list').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!refreshNotes())return;const id=b.dataset.open??b.dataset.edit??b.dataset.delete,n=notes.find(x=>x.id===id);if(!n){renderNotebook();return}if(b.dataset.open){applyDraft({phrases:n.phrases,...n.options});renderCalc();showView('calculator')}else if(b.dataset.edit)openSave(n);else if(b.dataset.delete&&window.confirm(`Delete “${n.title}” from this browser?`))await commitNotes(latest=>latest.filter(x=>x.id!==id));});
$('#backup').addEventListener('click',()=>{if(refreshNotes())download(JSON.stringify({format:'gematria-notebook',version:1,exported:new Date().toISOString(),notes},null,2),'application/json','gematria-notebook-backup.json')});
$('#import-notes').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>6*1024*1024)throw Error('Backup must be smaller than 6 MB.');const payload=JSON.parse(await file.text());if(payload.format!=='gematria-notebook'||payload.version!==1||!Array.isArray(payload.notes)||payload.notes.length>100||!payload.notes.every(validNote)||new Set(payload.notes.map(n=>n.id)).size!==payload.notes.length)throw Error('Choose a valid Gematria Tide backup.');if(await commitNotes(latest=>mergeResearch(latest,payload.notes)))toast('Backup imported. Existing entries were kept.')}catch(err){toast(err.message||'The backup could not be imported.')}finally{e.target.value=''}});
window.addEventListener('storage',event=>{if(event.key===KEYS.notes||event.key===null){if(refreshNotes())renderNotebook();}});
$('#cipher-guides').innerHTML=CIPHERS.map(c=>`<article class="panel cipher-guide"><h2>${c.label}</h2><p>${c.rule}</p><div class="alphabet">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(char=>`<span><b>${char}</b><small>${parts(char,c.id)[0].value}</small></span>`).join('')}</div></article>`).join('');
refreshNotes();applyDraft(read(KEYS.draft,null));
let shareError=false;if(location.hash.startsWith('#g=')){try{const payload=decodeShare(location.hash.slice(3));if(payload.v!==1||typeof payload.phrases!=='string'||payload.phrases.length>50000)throw new Error();applyDraft(payload)}catch{shareError=true}}
renderCalc(false);renderDaily();renderNotebook();showView(location.hash.startsWith('#g=')?'calculator':location.hash.slice(1),false);if(shareError)toast('That shared calculation could not be read. Your saved work is still available.');
function updateToday(){const iso=localToday();$('#today-link').textContent=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(dateInfo(iso).date)+' · Daily numbers';}
let lastToday=localToday();updateToday();function refreshDay(){const next=localToday();if(next!==lastToday){if($('#scan-date').value===lastToday){$('#scan-date').value=next;renderDaily()}lastToday=next}updateToday()}document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshDay();if(refreshNotes())renderNotebook();}});setInterval(refreshDay,60000);window.addEventListener('hashchange',()=>{if(!location.hash.startsWith('#g='))showView(location.hash.slice(1),false)});
