'use strict';
const search=document.querySelector('#research-search');
if(search){
  const cards=[...document.querySelectorAll('[data-research-role]')];
  const filters=[...document.querySelectorAll('[data-role-filter]')];
  function roleFromUrl(){
    const requested=new URLSearchParams(location.search).get('category');
    return filters.some(button=>button.dataset.roleFilter===requested)?requested:'all';
  }
  let role=roleFromUrl();
  function filterResearch(){
    const q=search.value.trim().toLowerCase();let count=0;
    cards.forEach(card=>{
      const match=(role==='all'||card.dataset.researchRole===role)&&card.dataset.search.toLowerCase().includes(q);
      card.hidden=!match;if(match)count++;
    });
    document.querySelectorAll('[data-research-group]').forEach(group=>{group.hidden=![...group.querySelectorAll('[data-research-role]')].some(card=>!card.hidden);});
    document.querySelector('#no-results').hidden=count>0;
    document.querySelector('#search-status').textContent=count+' matching '+(count===1?'coin':'coins');
    filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.roleFilter===role)));
  }
  filters.forEach(button=>button.addEventListener('click',()=>{
    role=button.dataset.roleFilter;filterResearch();
    const url=new URL(location.href);
    if(role==='all')url.searchParams.delete('category');else url.searchParams.set('category',role);
    url.hash=role==='all'?'research':'group-'+role;
    history.replaceState(null,'',url);
  }));
  window.addEventListener('popstate',()=>{role=roleFromUrl();filterResearch();revealHash();});
  search.addEventListener('input',filterResearch);
  filterResearch();
}
document.querySelectorAll('.copy-link').forEach(button=>button.addEventListener('click',async()=>{const status=button.parentElement.querySelector('.copy-status');try{await navigator.clipboard.writeText(document.querySelector('link[rel="canonical"]').href);status.textContent='Link copied';}catch{status.textContent='Copy the address from your browser.';}}));
function revealHash(){if(!location.hash)return;const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(!target)return;const panel=target.closest('details');if(panel)panel.open=true;target.scrollIntoView();}window.addEventListener('hashchange',revealHash);revealHash();
const tocLinks=[...document.querySelectorAll('.contents nav a')];
if('IntersectionObserver' in window&&tocLinks.length){const observer=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){tocLinks.forEach(a=>{if(a.hash==='#'+e.target.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}});},{rootMargin:'-10% 0px -65% 0px'});tocLinks.forEach(a=>{const target=document.querySelector(a.hash);if(target)observer.observe(target);});}
