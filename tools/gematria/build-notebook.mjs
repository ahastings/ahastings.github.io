import fs from 'node:fs';
const root=new URL('../../gematria/workbench/notebook/',import.meta.url);
const strip=s=>s.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const code=['core.js','note-store.mjs','exports.js','app.js'].map(f=>strip(fs.readFileSync(new URL(f,root),'utf8'))).join('\n');
const file=new URL('index.html',root),html=fs.readFileSync(file,'utf8');
if(!/<script(?: data-notebook-runtime)?>[\s\S]*?<\/script>/.test(html))throw Error('Notebook runtime marker missing');
fs.writeFileSync(file,html.replace(/<script(?: data-notebook-runtime)?>[\s\S]*?<\/script>/,()=>'<script data-notebook-runtime>\n'+code+'\n</script>'));
