import test from 'node:test';
import assert from 'node:assert/strict';
import {createExportDownload} from '../../../gematria/workbench/notebook/exports.js';
function setup(clipboardBlocked=false){
 const elements=new Map(),files=new Map(),delays=[],errors=[],copied=[];
 const get=id=>{if(!elements.has(id))elements.set(id,{listeners:{},hidden:false,open:false,isConnected:true,addEventListener(n,fn){this.listeners[n]=fn;},removeAttribute(n){delete this[n];},focus(){this.focused=true;},select(){this.selected=true;},showModal(){this.open=true;},close(){this.open=false;this.listeners.close?.();}});return elements.get(id);};
 const opener={isConnected:true,focus(){this.focused=true;}},document={getElementById:get,activeElement:opener};let seq=0;
 const URL={createObjectURL(blob){const id='blob:test-'+(++seq);files.set(id,blob);return id;},revokeObjectURL(id){files.delete(id);}};
 const navigator={clipboard:{async writeText(s){if(clipboardBlocked)throw Error('Blocked');copied.push(s);}}};
 return {get,files,errors,delays,copied,opener,download:createExportDownload({document,URL,Blob,navigator,onError:e=>errors.push(e),defer:(fn,ms)=>delays.push({fn,ms})})};
}
test('CSV is offered through a persistent visible link with the original file bytes',async()=>{
 const s=setup(),csv='\ufeff"Phrase","Ordinal"\r\n"drug abuse","98"';s.download(csv,'text/csv;charset=utf-8','gematria-calculations.csv');
 const link=s.get('export-download'),blob=s.files.get(link.href);assert.equal(link.download,'gematria-calculations.csv');assert.equal(link.textContent,'Download CSV');assert.equal(s.get('export-dialog').open,true);assert.equal(s.get('export-text').value,csv);assert.equal(s.get('export-preview').hidden,true);assert.equal(s.delays.length,0);
 const bytes=new Uint8Array(await blob.arrayBuffer());assert.deepEqual([...bytes.slice(0,3)],[239,187,191]);assert.equal(new TextDecoder().decode(bytes),csv.slice(1));
 await s.get('export-copy').listeners.click();assert.deepEqual(s.copied,[csv]);s.get('export-close').listeners.click();assert.equal(s.opener.focused,true);assert.equal(s.files.has(link.href),true);
});
test('PNG preview and save/open links point to the same real file',async()=>{
 const s=setup(),bytes=Uint8Array.from([137,80,78,71,13,10,26,10]);s.download(new Blob([bytes],{type:'image/png'}),'image/png','gematria-calculation.png');
 const link=s.get('export-download');assert.equal(link.textContent,'Download PNG');assert.equal(s.get('export-preview').src,link.href);assert.equal(s.get('export-open').href,link.href);assert.equal(s.get('export-copy').hidden,true);assert.equal(s.get('export-text').hidden,true);assert.deepEqual(new Uint8Array(await s.files.get(link.href).arrayBuffer()),bytes);
 link.listeners.click();assert.match(s.get('export-status').textContent,/Save requested/);
});
test('replacing an export allows an in-progress previous download time to finish',()=>{
 const s=setup();s.download('one','text/csv','one.csv');const previous=s.get('export-download').href;s.download('two','text/csv','two.csv');assert.equal(s.files.has(previous),true);assert.equal(s.delays[0].ms,60000);s.delays[0].fn();assert.equal(s.files.has(previous),false);assert.equal(s.files.size,1);
});
test('clipboard denial leaves selectable text and an empty export reports a useful error',async()=>{
 const s=setup(true);s.download('ABC','text/csv','file.csv');await s.get('export-copy').listeners.click();assert.equal(s.get('export-text').selected,true);assert.match(s.get('export-status').textContent,/Select the text/);s.download('','text/csv','empty.csv');assert.match(s.errors[0],/empty/);
});
