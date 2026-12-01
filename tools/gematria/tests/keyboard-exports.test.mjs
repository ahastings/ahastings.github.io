import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {CIPHERS,csvCell} from '../../../gematria/workbench/notebook/core.js';

const source=fs.readFileSync(new URL('../../../gematria/workbench/notebook/app.js',import.meta.url),'utf8');
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
function calculator(focused){
  const document={activeElement:focused};
  const restored={focus(options){document.activeElement=this;this.options=options;}};
  const elements=Object.fromEntries(['#phrase-count','#rule-badge','#results','#connections','#match-count'].map(id=>[id,{querySelector(){return restored;}}]));
  let saves=0;
  const context={document,$:id=>elements[id],rows:()=>[{phrase:'Love',values:{}}],selected:{row:0},options:()=>({digits:'ignore'}),table:()=>'',renderBreakdown(){},sharedValues:()=>[],persist(){saves++;},KEYS:{draft:'draft'},getDraft:()=>({})};
  vm.runInNewContext(section('function renderCalc(', 'function renderBreakdown('),context);
  context.renderCalc();return {document,restored,saves};
}
test('calculator totals and shared matches retain keyboard focus after rendering',()=>{
  for(const dataset of [{row:'1',cipher:'reduction'},{target:'54'}]){
    const result=calculator({dataset});assert.equal(result.document.activeElement,result.restored);assert.equal(result.restored.options.preventScroll,true);
  }
});
test('typing in the phrase editor does not steal focus',()=>{
  const editor={dataset:{},id:'phrases'},result=calculator(editor);assert.equal(result.document.activeElement,editor);assert.equal(result.saves,1);
});
test('moving from a notebook action into the calculator focuses its visible heading',()=>{
  const previous={id:'view-notebook',hidden:false},next={id:'view-calculator',hidden:true};let focused=false;
  const heading={setAttribute(name,value){assert.equal(name,'tabindex');assert.equal(value,'-1');},focus(){focused=true;}};
  const context={document:{activeElement:{closest:()=>previous},querySelectorAll:s=>s==='.view'?[previous,next]:[]},$:s=>s==='#breadcrumb'?{}:heading,history:{replaceState(){}},refreshNotes(){},renderNotebook(){},renderDaily(){}};
  vm.runInNewContext(section('function showView(', 'function table('),context);context.showView('calculator');assert.equal(previous.hidden,true);assert.equal(next.hidden,false);assert.equal(focused,true);
});
test('closing an edit dialog restores its notebook action after the list was refreshed',()=>{
  let listener,focused='';const button={dataset:{edit:'qa-id'},focus(){focused='edit';}};
  const context={active:'notebook',editing:'qa-id',document:{querySelectorAll:()=>[button]},$:()=>({addEventListener:(_name,fn)=>{listener=fn;}})};
  vm.runInNewContext(source.split('\n').find(line=>line.startsWith("$('#save-dialog').addEventListener('close'")),context);listener();assert.equal(focused,'edit');
});
test('CSV export uses the actual click handler and independently expected totals',()=>{
  let handler,downloaded;const context={CIPHERS,csvCell,rows:()=>[{phrase:'drug abuse',values:{ordinal:98,reduction:35,reverse:145,reverseReduction:55}}],options:()=>({}),ruleLabel:()=> 'Digits ignored',$:()=>({addEventListener:(_name,fn)=>{handler=fn;}}),download:(...args)=>{downloaded=args;}};
  vm.runInNewContext(source.split('\n').find(line=>line.startsWith("$('#export-csv').addEventListener")),context);handler();assert.equal(downloaded[0].split('\r\n')[1],'"drug abuse","98","35","145","55","Digits ignored"');assert.equal(downloaded[2],'gematria-calculations.csv');
});
test('image export renders the selected phrase and four totals into a PNG download',()=>{
  const text=[],ctx={fillRect(){},fillText(value){text.push(value);},beginPath(){},moveTo(){},lineTo(){},stroke(){}};let downloaded;
  const canvas={getContext:()=>ctx,toBlob(callback,type){assert.equal(type,'image/png');callback(new Blob(['synthetic canvas']));}};
  const context={CIPHERS,Blob,rows:()=>[{phrase:'drug abuse',values:{ordinal:98,reduction:35,reverse:145,reverseReduction:55}}],document:{createElement:()=>canvas},target:()=>null,options:()=>({}),ruleLabel:()=> 'Digits ignored',download:(...args)=>{downloaded=args;}};
  vm.runInNewContext(section('function exportImage(', "document.addEventListener('click'"),context);context.exportImage();for(const value of ['drug abuse','98','35','145','55'])assert.ok(text.includes(value));assert.equal(downloaded[2],'gematria-calculation.png');
});
