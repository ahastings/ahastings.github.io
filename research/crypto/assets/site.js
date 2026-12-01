'use strict';
const search=document.querySelector('#research-search');
if(search){search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();let count=0;document.querySelectorAll('[data-search]').forEach(card=>{const match=card.dataset.search.toLowerCase().includes(q);card.hidden=!match;if(match)count++;});document.querySelector('#no-results').hidden=count>0;document.querySelector('#search-status').textContent=count+' matching research pages';});}
const tocLinks=[...document.querySelectorAll('.contents nav a')];
if('IntersectionObserver' in window&&tocLinks.length){const observer=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){tocLinks.forEach(a=>{if(a.hash==='#'+e.target.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}});},{rootMargin:'-10% 0px -65% 0px'});tocLinks.forEach(a=>{const target=document.querySelector(a.hash);if(target)observer.observe(target);});}
