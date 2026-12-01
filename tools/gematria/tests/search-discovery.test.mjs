import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {CIPHERS} from '../../../gematria/workbench/notebook/core.js';

const root=new URL('../../../',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');

test('Google verification is static in the canonical hub head',()=>{
  const head=read('gematria/index.html').split('</head>')[0];
  assert.match(head,/<meta name="google-site-verification" content="gXKYyA_gFyIOr7C-PrV-BpAjIRIOjtX1q5D9dSgL-FI">/);
  assert.match(head,/<link rel="canonical" href="https:\/\/armanhastings.com\/gematria\/"/);
});

test('Gematria sitemap lists only existing canonical tool pages',()=>{
  const xml=read('gematria/sitemap.xml');
  assert.match(xml,/xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
  const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
  assert.equal(urls.length,9);assert.equal(new Set(urls).size,urls.length);
  for(const value of urls){
    const url=new URL(value);assert.equal(url.origin,'https://armanhastings.com');
    assert.ok(url.pathname.startsWith('/gematria/'));assert.equal(url.search+url.hash,'');
    assert.ok(fs.existsSync(new URL(url.pathname.slice(1)+'index.html',root)),value);
  }
  assert.match(read('robots.txt'),/Sitemap: https:\/\/armanhastings.com\/gematria\/sitemap.xml/);
});

test('image exports keep the URL readable below all rows and the method caveat',()=>{
  const source=read('gematria/workbench/notebook/app.js');
  const handler=source.slice(source.indexOf('function exportImage('),source.indexOf("document.addEventListener('click'",source.indexOf('function exportImage(')));
  for(const count of [1,8,12]){
    const calls=[];
    const ctx={fillRect(){},fillText(text,x,y){calls.push({text,x,y,font:this.font});},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
    const canvas={getContext:()=>ctx,toBlob(callback){callback(new Blob(['test']));}};
    const row={phrase:'drug abuse',values:{ordinal:98,reduction:35,reverse:145,reverseReduction:55}};
    const context={CIPHERS,Blob,document:{createElement:()=>canvas},rows:()=>Array(count).fill(row),target:()=>null,options:()=>({}),ruleLabel:()=> 'Digits ignored',download(){}};
    vm.runInNewContext(handler,context);context.exportImage();
    const address=calls.find(call=>call.text==='armanhastings.com/gematria/');
    const caveat=calls.find(call=>call.text.startsWith('Equal totals'));
    assert.ok(address);assert.equal(address.font,'24px sans-serif');
    assert.equal(address.y,canvas.height-32);assert.ok(address.y>caveat.y+24);
    assert.ok(caveat.y>250+(Math.min(count,8)-1)*72+24);
    assert.equal(calls.filter(call=>call.text==='drug abuse').length,Math.min(count,8));
  }
});
