import fs from 'node:fs';
const root=new URL('../../gematria/workbench/lookup/',import.meta.url);
for(const f of ['core.js','engine.mjs','handoff.mjs'])fs.copyFileSync(new URL('./src/lookup/'+f,import.meta.url),new URL(f,root));
const strip=s=>s.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const code=['core.js','engine.mjs','handoff.mjs','readability.mjs'].map(f=>strip(fs.readFileSync(new URL('./src/lookup/'+f,import.meta.url),'utf8'))).join('\n');
const data=JSON.parse(fs.readFileSync(new URL('data/starter.json',root),'utf8'));
const app=fs.readFileSync(new URL('./src/lookup/app.js',import.meta.url),'utf8');
fs.writeFileSync(new URL('bundle.js',root),"(() => { 'use strict';\n"+code+'\nconst STARTER='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n'+app+'\n})();\n');
