export const CIPHERS = [
  { id: 'ordinal', label: 'Ordinal', short: 'Ordinal', rule: 'A=1 through Z=26' },
  { id: 'reduction', label: 'Reduction', short: 'Reduction', rule: 'A=1 through I=9, then repeat' },
  { id: 'reverse', label: 'Reverse ordinal', short: 'Reverse', rule: 'A=26 through Z=1' },
  { id: 'reverseReduction', label: 'Reverse reduction', short: 'Rev. reduction', rule: 'Reduce each reverse letter value to 1–9' }
];
export const DEFAULT_WATCH = [11,21,26,31,33,47,50,56,64,66,67,74,77,84,87,102,112,117,144,176,188,201,666];
export const digitalRoot = n => n === 0 ? 0 : 1 + ((n - 1) % 9);
export function parts(text, cipher, options = {}) {
  if (!CIPHERS.some(c => c.id === cipher)) throw new Error('Unknown cipher');
  return [...text].flatMap(character => {
    if (/^[a-z]$/i.test(character)) {
      const char = character.toUpperCase(), ordinal = char.charCodeAt(0)-64;
      let value = cipher.startsWith('reverse') ? 27-ordinal : ordinal;
      if (cipher === 'reduction' || cipher === 'reverseReduction') value = digitalRoot(value);
      if (options.s10 && cipher === 'reduction' && char === 'S') value = 10;
      return [{ char, value }];
    }
    return options.digits === 'add' && /^[0-9]$/.test(character) ? [{ char: character, value: Number(character) }] : [];
  });
}
export const sum = (text, cipher, options) => parts(text, cipher, options).reduce((a,b) => a+b.value,0);
export const calculate = (text, options) => Object.fromEntries(CIPHERS.map(c => [c.id,sum(text,c.id,options)]));
export function entries(text) { return text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0,250).map(s => s.slice(0,200)); }
export function sharedValues(rows) {
  const groups = new Map();
  for (const row of rows) for (const cipher of CIPHERS) {
    const value = row.values[cipher.id]; if (!value) continue;
    if (!groups.has(value)) groups.set(value,[]);
    groups.get(value).push({ phrase: row.phrase, cipher: cipher.label });
  }
  return [...groups].filter(([,v])=>new Set(v.map(x=>x.phrase.toLowerCase())).size>1).sort((a,b)=>b[1].length-a[1].length || a[0]-b[0]);
}
export function dateInfo(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Choose a valid date');
  const [year,month,day] = iso.split('-').map(Number), date=new Date(Date.UTC(year,month-1,day));
  if (year<1000 || year>9999 || date.toISOString().slice(0,10)!==iso) throw new Error('Choose a valid date from 1000 to 9999');
  const dayOfYear=Math.round((date-Date.UTC(year,0,0))/86400000), daysInYear=new Date(Date.UTC(year,1,29)).getUTCMonth()===1?366:365;
  const digits=[...`${month}${day}${year}`].map(Number), ys=[...String(year)].map(Number);
  return { year,month,day,date,dayOfYear,daysInYear,remaining:daysInYear-dayOfYear,
    label:new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(date),
    weekday:new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'}).format(date),
    methods:[
      {label:'Split-year sum',value:month+day+Math.floor(year/100)+year%100,formula:`${month} + ${day} + ${Math.floor(year/100)} + ${year%100}`},
      {label:'All-digit sum',value:digits.reduce((a,b)=>a+b,0),formula:digits.join(' + ')},
      {label:'Month + day + year digits',value:month+day+ys.reduce((a,b)=>a+b,0),formula:`${month} + ${day} + ${ys.join(' + ')}`},
      {label:'Day of year',value:dayOfYear,formula:`${daysInYear-dayOfYear} days remaining`}
    ] };
}
export function localToday() {
  const p=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Los_Angeles'}).formatToParts(new Date());
  const get=k=>p.find(x=>x.type===k).value; return `${get('year')}-${get('month')}-${get('day')}`;
}
export function numberWords(n) {
  const small=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  if(n<20)return small[n]; if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
  if(n<1000)return small[Math.floor(n/100)]+' hundred'+(n%100?' '+numberWords(n%100):'');
  return numberWords(Math.floor(n/1000))+' thousand'+(n%1000?' '+numberWords(n%1000):'');
}
export function datePhrase(info, ordinal=true) {
  const ord=['','first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','thirteenth','fourteenth','fifteenth','sixteenth','seventeenth','eighteenth','nineteenth','twentieth','twenty first','twenty second','twenty third','twenty fourth','twenty fifth','twenty sixth','twenty seventh','twenty eighth','twenty ninth','thirtieth','thirty first'];
  return new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(info.date)+' '+(ordinal?ord[info.day]:numberWords(info.day));
}
export function csvCell(value) { let s=String(value); if(/^[\s]*[=+@-]/.test(s))s="'"+s; return '"'+s.replaceAll('"','""')+'"'; }
export function encodeShare(payload) { const bytes=new TextEncoder().encode(JSON.stringify(payload));if(bytes.length>11000)throw new Error('This list is too long for a share link. Use CSV or a notebook backup.');return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=',''); }
export function decodeShare(text) { if(text.length>15000)throw new Error('Shared list is too long');const raw=text.replaceAll('-','+').replaceAll('_','/');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)))); }
