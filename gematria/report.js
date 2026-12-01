const API=['localhost','127.0.0.1'].includes(location.hostname)?'':'https://gematria-notebook-owner.ahastings756.chatgpt.site';
const $=selector=>document.querySelector(selector);
const hubTitle=document.title,hubCanonical=$('#canonical').href;
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const ciphers=[['ordinal','Ordinal'],['reduction','Reduction'],['reverse','Reverse ordinal'],['reverseReduction','Reverse reduction']];
let current=null,archiveCursor=null,archiveBusy=false,requestSerial=0;
const ordinal=n=>`${n}${n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th')}`;
const formatDate=iso=>new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));
function today(){const parts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Los_Angeles'}).formatToParts(new Date());const get=type=>parts.find(p=>p.type===type).value;return `${get('year')}-${get('month')}-${get('day')}`}
async function read(path){const response=await fetch(API+path,{credentials:'omit',signal:AbortSignal.timeout(12000)});if(!response.ok){const error=new Error('Could not load this edition.');error.status=response.status;throw error}return response.json()}
function facts(number){const result=[];if(number.prime)result.push(`${ordinal(number.primeIndex)} prime`);else if(number.composite)result.push(`${ordinal(number.compositeIndex)} composite`);else result.push(number.n===1?'Neither prime nor composite':'Zero');if(number.triangularIndex!==null)result.push(`${ordinal(number.triangularIndex)} triangular number`);if(number.squareRoot!==null)result.push(`${number.squareRoot} squared`);if(number.fibonacci)result.push('Fibonacci number');result.push(`Digit root ${number.root}`);return result}
function wikiHref(raw){try{const url=new URL(raw);return url.protocol==='https:'&&url.hostname==='en.wikipedia.org'&&!url.username&&!url.password?url.href:''}catch{return ''}}
function renderHistory(context,targets){
  const ready=context?.status==='ready';
  $('.edition-label').textContent=ready?'AUTOMATIC · CALENDAR & HISTORY':'AUTOMATIC · CALENDAR EDITION';
  if(!ready){$('#history-status').textContent=context?.status==='unavailable'?'The historical source is temporarily unavailable. The calendar report is preserved; this section will retry.':'Birthdays and historical context have not been saved for this edition yet.';$('#birthday-list').innerHTML='';$('#anniversary-list').innerHTML='';$('#history-sources').innerHTML='';return}
  $('#history-status').textContent='Selected entries from Wikipedia contributors. Highlighted cipher values match this report’s date values.';
  const card=(entry,birth)=>{
    const primary=wikiHref(entry.sources[0]?.url),revision=wikiHref(entry.sources[0]?.permalink);
    return `<article class="history-card"><p class="history-date">${birth?'Born ':''}${entry.year} <span>· ${entry.yearsSince} ${entry.yearsSince===1?'year':'years'} since ${birth?'birth':'the event'}</span></p><h4>${primary?`<a href="${escape(primary)}" target="_blank" rel="noopener noreferrer">${escape(entry.label)}</a>`:escape(entry.label)}</h4><p class="history-description">${escape(entry.text)}</p><p class="cipher-phrase">Cipher phrase: <strong>${escape(entry.phrase)}</strong></p><div class="history-ciphers">${ciphers.map(([key,name])=>`<div class="history-cipher ${targets.has(entry.values[key])?'hit':''}"><span>${name}</span><strong>${entry.values[key]}</strong></div>`).join('')}</div><div class="history-links">${primary?`<a href="${escape(primary)}" target="_blank" rel="noopener noreferrer">Wikipedia article</a>`:''}${revision?`<a href="${escape(revision)}" target="_blank" rel="noopener noreferrer">Source revision</a>`:''}${entry.sources.slice(1).map(s=>{const url=wikiHref(s.url);return url?`<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(s.title)}</a>`:''}).join('')}</div></article>`;
  };
  $('#birthday-list').innerHTML=context.birthdays.length?context.birthdays.map(entry=>card(entry,true)).join(''):'<p class="caption">No eligible birthday entries were available in the saved source feed.</p>';
  $('#anniversary-list').innerHTML=context.anniversaries.length?context.anniversaries.map(entry=>card(entry,false)).join(''):'<p class="caption">No eligible historical entries were available in the saved source feed.</p>';
  const retrieved=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Los_Angeles'}).format(new Date(context.fetchedAt));
  $('#history-sources').innerHTML=`<p><strong>Source snapshot:</strong> retrieved ${escape(retrieved)} Pacific. <a href="${escape(wikiHref(context.dayPageUrl))}" target="_blank" rel="noopener noreferrer">Wikipedia’s day page</a>.</p><p>${escape(context.selectionPolicy)}</p><p>Descriptions and linked article titles: Wikipedia contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Entries are selected and formatted. Cipher phrases simplify accents where possible and count A–Z only. “Years since birth” is a birth-anniversary count, including deceased people.</p>`;
}
function render(entry){
  current=entry;const report=entry.report,info=report.info;$('#edition').hidden=false;
  $('#report-date').value=entry.date;$('#edition-title').textContent=info.label;$('#edition-position').textContent=`${info.weekday} · Day ${info.dayOfYear} of ${info.daysInYear}`;
  $('#summary').textContent=report.summary;
  $('#lead-matches').innerHTML=report.matches.length?report.matches.map(m=>`<p><strong>${escape(m.phrase)} = ${m.value}</strong> in ${escape(m.cipher)}, matching ${escape(m.methods.join(' and '))}.</p>`).join(''):'<p>No exact matches among this edition’s four calendar phrases.</p>';
  $('#publication-time').textContent='Published '+new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Los_Angeles'}).format(new Date(entry.publishedAt))+' Pacific';
  $('#date-sums').innerHTML=report.formulas.map(f=>`<div class="stat"><span>${escape(f.label)}</span><strong>${f.value}</strong><code>${escape(f.formula)}</code></div>`).join('');
  $('#calendar-counts').innerHTML=`<span>Day of year: <b>${info.dayOfYear}</b></span><span>Days remaining after today: <b>${info.remaining}</b></span>`;
  const targets=new Set(report.targets.map(t=>t.value));
  renderHistory(entry.context,targets);
  $('#phrase-table').innerHTML=`<table><thead><tr><th scope="col">Calendar phrase</th>${ciphers.map(([,name])=>`<th scope="col">${name}</th>`).join('')}</tr></thead><tbody>${report.phrases.map(row=>`<tr><th scope="row">${escape(row.phrase)}</th>${ciphers.map(([id])=>`<td class="${targets.has(row.values[id])?'hit':''}">${row.values[id]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  $('#number-facts').innerHTML=report.numbers.map(number=>`<div class="fact"><strong>${number.n}</strong><div>${facts(number).map(f=>`<span>${escape(f)}</span>`).join('')}<small>${number.n===0?'Zero has infinitely many positive divisors.':'Factors: '+number.factors.join(', ')}</small></div></div>`).join('');
  const explicitDate=new URLSearchParams(location.search).get('date')===entry.date;
  $('#canonical').href=explicitDate?`https://armanhastings.com/gematria/?date=${entry.date}`:hubCanonical;
  document.title=explicitDate?`${info.label} — Daily Gematria | Arman Hastings`:hubTitle;
  $('#page-status').textContent=entry.date===today()?'Today’s saved edition.':`Reading the saved edition for ${info.label}.`;
}
async function loadReport(date){
  const serial=++requestSerial;$('#page-status').textContent='Loading saved edition…';
  try{const entry=await read('/api/reports/'+(date||'latest'));if(serial===requestSerial)render(entry)}
  catch(error){if(serial!==requestSerial)return;$('#edition').hidden=true;current=null;$('#page-status').textContent=error.status===404?'This date has no saved report yet. Choose Latest edition or a date from the archive below.':'The report could not be loaded. Please try Latest edition again shortly.'}
}
async function loadArchive(append=false){
  if(archiveBusy)return;archiveBusy=true;$('#more-editions').disabled=true;
  try{const page=await read('/api/reports'+(append&&archiveCursor?'?cursor='+encodeURIComponent(archiveCursor):''));const reports=page.reports.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date));const html=reports.map(r=>`<a href="?date=${r.date}"><strong>${escape(formatDate(r.date))}</strong><span>Saved calendar edition</span></a>`).join('');if(append)$('#archive-list').insertAdjacentHTML('beforeend',html);else $('#archive-list').innerHTML=html;archiveCursor=page.cursor;$('#more-editions').hidden=!archiveCursor;$('#archive-status').textContent=$('#archive-list').children.length?'Choose an edition to read its saved report.':'The first edition will appear after publication.'}
  catch{$('#archive-status').textContent='The archive could not be loaded. Refresh the page to try again.'}
  finally{archiveBusy=false;$('#more-editions').disabled=false}
}
$('#report-date').max=today();
$('#date-form').addEventListener('submit',event=>{event.preventDefault();const date=$('#report-date').value;if(!date)return;const url=new URL(location.href);url.searchParams.set('date',date);url.hash='report';history.pushState(null,'',url);loadReport(date)});
$('#latest-report').addEventListener('click',()=>{const url=new URL(location.href);url.search='';url.hash='report';history.pushState(null,'',url);loadReport()});
window.addEventListener('popstate',()=>loadReport(new URLSearchParams(location.search).get('date')));
$('#more-editions').addEventListener('click',()=>loadArchive(true));
$('#copy-link').addEventListener('click',async()=>{if(!current)return;const url=`https://armanhastings.com/gematria/?date=${current.date}`;try{await navigator.clipboard.writeText(url);$('#page-status').textContent='Date link copied.'}catch{$('#page-status').textContent='Copy this date link: '+url}});
$('#download-report').addEventListener('click',()=>{if(!current)return;const url=URL.createObjectURL(new Blob([current.report.text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`gematria-report-${current.date}.txt`;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)});
$('#print-report').addEventListener('click',()=>window.print());
loadReport(new URLSearchParams(location.search).get('date'));loadArchive();
