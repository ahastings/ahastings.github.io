(() => {
  const $=id=>document.getElementById(id);
  const STORAGE_KEY='gn-number-lookup-import-v1';
  let imported=null,index=null,page=0,last=null,researchDraft=null,mode='number',phraseQuery='';
  let settings=normalizeSettings();
  try{settings=normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)));}catch{}

  const collectionNames=new Map(STARTER.collections.map(c=>[c.id,c.name]));collectionNames.set('user','My imported list');
  function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
  function download(data,name){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=node('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function starterRows(){return STARTER.records;}
  function rebuild(){
    const extra=imported?imported.phrases.map(p=>({...p,collectionId:'user'})):[];
    index=makeIndex([...starterRows(),...extra]);
    $('coverage').textContent=`${STARTER.stats.uniquePhrases.toLocaleString()} starter phrases · ${extra.length.toLocaleString()} imported · ${index.records.length.toLocaleString()} unique loaded`;
    const previous=$('collection').value;$('collection').replaceChildren();
    for(const [value,label] of [['all','All loaded collections'],['starter','Starter corpus only'],...STARTER.collections.map(c=>[c.id,`${c.name} · ${c.uniquePhrases}`]),...(imported?[['user',`${imported.name} · ${imported.phrases.length}`]]:[])]){const o=node('option',label);o.value=value;$('collection').append(o);}
    $('collection').value=[...$('collection').options].some(o=>o.value===previous)?previous:'all';
    for(const id of ['remember','export-import','clear-import'])$(id).disabled=!imported;
    page=0;render();
  }
  function cipherCard(row,cipher){
    const card=node('section',undefined,'cipher-card');
    card.setAttribute('aria-label',CIPHER_LABELS[cipher]+' calculation for '+row.phrase);
    card.dataset.cipher=cipher;
    if(cipher===last.cipher)card.classList.add('selected-cipher');
    card.append(node('h4',CIPHER_LABELS[cipher]));
    const total=node('p',undefined,'phrase-total');total.append(node('strong',String(row.values[cipher])),node('span','Phrase total'));card.append(total);
    const words=wordBreakdown(row.phrase,cipher),subtotals=node('dl',undefined,'word-subtotals');
    for(const word of words){const pair=node('div');pair.append(node('dt',word.word),node('dd',String(word.total)));subtotals.append(pair);}card.append(subtotals);
    const details=node('details',undefined,'word-details');details.open=settings.letters;
    details.append(node('summary',cipher==='latin'?'Verify the Latin sum':'Letter values'));
    for(const word of words){
      const group=node('div',undefined,'word-group');
      const title=node('p',undefined,'word-title');title.append(node('strong',word.word),node('span','Subtotal '+word.total));group.append(title);
      const letters=node('div',undefined,'letter-values');
      for(const p of word.letters){const token=node('span',undefined,'letter-token');token.setAttribute('aria-label',p.char+' equals '+p.value);token.append(node('span',p.char),node('span',String(p.value)));letters.append(token);}group.append(letters);details.append(group);
    }
    details.append(node('p',words.map(w=>w.total).join(' + ')+' = '+row.values[cipher],'subtotal-equation'));card.append(details);
    return card;
  }
  function resultCard(row){
    const article=node('article',undefined,'result');
    const info=node('div',undefined,'result-info');info.append(node('h3',row.phrase));
    const contexts=[...new Set(row.sources.map(s=>s.context).filter(Boolean))];
    info.append(node('p',contexts[0]||'No source context provided.','phrase-context'));
    const provenance=node('details',undefined,'provenance');provenance.append(node('summary','Sources & context'));
    for(const id of [...new Set(row.sources.map(s=>s.collectionId))])provenance.append(node('span',id==='user'?(imported?.name??'My imported list'):(collectionNames.get(id)??id),'collection-tag'));
    for(const context of contexts.slice(1))provenance.append(node('p',context,'quiet'));
    const links=node('div',undefined,'source-list');
    for(const source of row.sources){
      if(source.source){const a=node('a',source.qid?'Wikidata '+source.qid:source.wordnetVersion?'Dictionary source archive':'Source / context');a.href=source.source;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}
      else links.append(node('span','Imported locally; no source URL'));
      if(source.wordnetOffset)links.append(node('span','WordNet 3.0 · data.noun offset '+source.wordnetOffset));
      if(source.revision)links.append(node('span','Source revision '+source.revision));
    }provenance.append(links);info.append(provenance);
    const review=node('button','Review in notebook');review.type='button';review.className='review-match';
    review.addEventListener('click',()=>{
      researchDraft={row,cipher:last.cipher,value:String(row.values[last.cipher])};
      $('research-summary').textContent=row.phrase+' = '+row.values[last.cipher]+' in '+CIPHER_LABELS[last.cipher];
      $('research-notes').value='';$('research-status').textContent='';prepareNotebookReview();$('research-dialog').showModal();
    });info.append(review);article.append(info);
    const calculations=node('div',undefined,'result-calculations'),grid=node('div',undefined,'cipher-grid');
    for(const cipher of FOUNDATION)grid.append(cipherCard(row,cipher));calculations.append(grid);
    if(settings.latin){const extra=node('div',undefined,'optional-ciphers');extra.append(cipherCard(row,'latin'));calculations.append(extra);}
    article.append(calculations);return article;
  }
  function render(){
    const cipher=$('cipher').value,label=CIPHER_LABELS[cipher];
    $('rule').textContent=cipher==='latin'?'Latin: A–I = 1–9 · K–T = 10–100 · U=200 · X=300 · Y=400 · Z=500 · J=600 · V=700 · W=900.':LOOKUP_CIPHERS.find(c=>c.id===cipher)?.rule??'';
    $('results').replaceChildren();$('pager').hidden=true;
    $('result-eyebrow').textContent=mode==='phrase'?'EXACT PHRASE':'EXACT NUMBER MATCHES';
    try{
      if(mode==='phrase')last=findPhraseMatches(index,phraseQuery,cipher,$('collection').value);
      else{
        if(!$('target').value.trim()){$('results-title').textContent='Enter a number';$('status').textContent='Choose a number and cipher.';$('page-count').textContent='';return;}
        last=findMatches(index,$('target').value,cipher,$('collection').value,page,20);page=last.page;
      }
    }catch(error){$('results-title').textContent='Check your search';$('status').textContent=error.message;$('page-count').textContent='';return;}
    $('results-title').textContent=mode==='phrase'?(last.count?'Exact phrase found':'Phrase not found'):(last.count.toLocaleString()+' exact '+(last.count===1?'match':'matches')+' for '+last.target);
    $('status').textContent=mode==='phrase'?'Exact spelling; case and repeated spaces are ignored.':label+' · phrase A–Z · selected collection';
    $('page-count').textContent=mode==='number'&&last.count?'Showing '+(page*20+1)+'–'+Math.min((page+1)*20,last.count)+' of '+last.count:'';
    if(!last.count){
      const box=node('div',undefined,'empty');box.append(node('h3',mode==='phrase'?'No exact phrase in this collection.':'No exact match in this corpus.'));
      box.append(node('p',mode==='phrase'?'Check the spelling, choose another collection or import your phrase. Punctuation and accents must match.':'Try another cipher or import your own phrases. This is a bounded corpus.'));$('results').append(box);
    }else last.items.forEach(row=>$('results').append(resultCard(row)));
    if(mode==='number'&&last.pages>1){$('pager').hidden=false;$('page-label').textContent='Page '+(page+1)+' of '+last.pages;$('previous').disabled=page===0;$('next').disabled=page===last.pages-1;}
  }
  function updateCipherOptions(){
    const previous=$('cipher').value;$('cipher').replaceChildren();
    for(const c of LOOKUP_CIPHERS.filter(c=>c.id!=='latin'||settings.latin)){const o=node('option',CIPHER_LABELS[c.id]);o.value=c.id;$('cipher').append(o);}
    $('cipher').value=previous==='latin'&&!settings.latin?'ordinal':previous|| (settings.latin?'latin':'ordinal');
  }
  function saveSettings(){
    settings=normalizeSettings({latin:$('enable-latin').checked,letters:$('expand-letters').checked});
    try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));$('settings-status').textContent='Settings saved in this browser.';}
    catch{$('settings-status').textContent='Settings apply in this tab; browser storage is unavailable.';}
    updateCipherOptions();page=0;render();
  }
  $('enable-latin').checked=settings.latin;$('expand-letters').checked=settings.letters;
  for(const id of ['enable-latin','expand-letters'])$(id).addEventListener('change',saveSettings);
  updateCipherOptions();
  $('phrase-form').addEventListener('submit',e=>{e.preventDefault();mode='phrase';phraseQuery=$('exact-phrase').value;page=0;render();});
  for(const button of document.querySelectorAll('[data-example]'))button.addEventListener('click',()=>{$('exact-phrase').value=button.dataset.example;phraseQuery=button.dataset.example;mode='phrase';page=0;render();});

  $('lookup-form').addEventListener('submit',e=>{e.preventDefault();mode='number';page=0;render();});
  for(const id of ['cipher','collection'])$(id).addEventListener('change',()=>{page=0;render();});
  function changePage(direction){
    page+=direction;render();
    $('results-title').focus();
  }
  $('previous').addEventListener('click',()=>changePage(-1));$('next').addEventListener('click',()=>changePage(1));
  $('target').addEventListener('input',()=>{if(!$('target').value.trim()){page=0;render();}});
  $('import-file').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>LIMITS.bytes)throw new Error('Import must be 1 MB or smaller.');
      const next=parseImport(await file.text(),file.name);imported=next;
      $('import-status').textContent=`Loaded ${next.phrases.length.toLocaleString()} phrases from ${next.name}; ${next.duplicates} case/whitespace duplicates skipped, ${next.blanks} blank entries skipped. Active in this tab; saving is optional.`;
      collectionNames.set('user',next.name);rebuild();
    }catch(error){$('import-status').textContent=`Import rejected: ${error.message} Your previously loaded list is unchanged.`;}
    finally{e.target.value='';}
  });
  $('remember').addEventListener('click',()=>{
    if(!imported)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({format:imported.format,version:1,name:imported.name,phrases:imported.phrases}));$('import-status').textContent=`${imported.name} saved in this browser. Queries are not saved. Export your list before changing browser or clearing data.`;}
    catch{$('import-status').textContent='The list is active in this tab, but browser storage is unavailable or full. Export your list to keep it.';}
  });
  $('export-import').addEventListener('click',()=>{if(imported)download({format:imported.format,version:1,name:imported.name,phrases:imported.phrases},'my-phrase-list.json');});
  $('clear-import').addEventListener('click',()=>{
    try{localStorage.removeItem(STORAGE_KEY)}catch{$('import-status').textContent='Browser storage could not be cleared; the saved list may return on reload.';return;}
    imported=null;$('import-status').textContent='Personal list removed from this tool and its browser storage. Starter corpus retained.';rebuild();
  });
  try{const saved=localStorage.getItem(STORAGE_KEY);if(saved){imported=parseImport(saved,'saved.json');$('import-status').textContent=`Restored ${imported.phrases.length} saved phrases from ${imported.name}. No query history was loaded.`;}}
  catch{$('import-status').textContent='Saved import could not be read. The starter corpus remains available.';}

  $('research-cancel').addEventListener('click',()=>$('research-dialog').close());
  function prepareNotebookReview(){
  if(!researchDraft)return;
  try{$('research-open').href='../notebook/index.html#lookup='+encodeHandoff(createHandoff(researchDraft.row,researchDraft.cipher,researchDraft.value,$('research-notes').value));$('research-open').removeAttribute('aria-disabled');$('research-status').textContent='';}
  catch(error){$('research-open').removeAttribute('href');$('research-open').setAttribute('aria-disabled','true');$('research-status').textContent=error.message;}
 }
 $('research-form').addEventListener('submit',event=>{event.preventDefault();prepareNotebookReview();});
 $('research-notes').addEventListener('input',prepareNotebookReview);
 $('research-open').addEventListener('click',()=>{if($('research-open').hasAttribute('href'))$('research-dialog').close();});
  $('load-pasted').addEventListener('click',()=>{
    try{
      const next=parseImport($('pasted-list').value,'Pasted list.'+$('paste-format').value);
      imported=next;collectionNames.set('user',next.name);
      $('import-status').textContent='Loaded '+next.phrases.length+' pasted phrases; '+next.duplicates+' case/whitespace duplicates skipped. Active in this tab; saving is optional.';rebuild();
    }catch(error){$('import-status').textContent='Import rejected: '+error.message+' Your previously loaded list is unchanged.';}
  });
  rebuild();
})();
