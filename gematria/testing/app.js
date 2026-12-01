const KEY='gematria-tide-analytics-opt-out-v1';
const status=document.getElementById('counting-status');
const exclude=document.getElementById('exclude-browser');
const restore=document.getElementById('restore-counting');
function refresh(){
  try{
    const excluded=localStorage.getItem(KEY)==='1';
    const privacy=[navigator.doNotTrack,navigator.msDoNotTrack,window.doNotTrack]
      .some(value=>value===true||['1','yes'].includes(String(value).toLowerCase()))||navigator.globalPrivacyControl===true;
    status.textContent=excluded
      ?'Excluded: future Gematria page loads in this browser will not be counted.'
      :privacy?'Your browser’s privacy signal already keeps Gematria page counts off. You can also save a persistent exclusion.'
      :'No saved exclusion: eligible public-page visits may be counted anonymously.';
    exclude.disabled=excluded;restore.disabled=!excluded;
  }catch{
    status.textContent='Browser storage is unavailable. The analytics loader stays off; use local previews or marked test URLs for testing.';
    exclude.disabled=true;restore.disabled=true;
  }
}
function save(excluded){
  try{
    if(excluded)localStorage.setItem(KEY,'1');else localStorage.removeItem(KEY);
    if((localStorage.getItem(KEY)==='1')!==excluded)throw Error('Preference was not saved');
    refresh();
  }catch{
    status.textContent='Could not save the preference. This page is not counted. Use a local preview or keep ?analytics=off on each live test URL.';
  }
}
exclude.addEventListener('click',()=>save(true));
restore.addEventListener('click',()=>save(false));
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)refresh();});
refresh();
if(new URLSearchParams(location.search).get('analytics')==='off')save(true);
