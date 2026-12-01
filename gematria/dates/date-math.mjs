const DAY=86400000;
export const isoDate=date=>date.toISOString().slice(0,10);
export function parseDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Choose two valid dates.');
  const [y,m,d]=value.split('-').map(Number),date=new Date(Date.UTC(y,m-1,d));
  if(y<1000||y>9999||isoDate(date)!==value)throw new Error('Choose dates between 1000 and 9999.');
  return date;
}
export const daysBetween=(a,b)=>Math.round((b-a)/DAY);
const lastDay=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
export function shiftYears(date,years){const y=date.getUTCFullYear()+years,m=date.getUTCMonth();return new Date(Date.UTC(y,m,Math.min(date.getUTCDate(),lastDay(y,m))))}
export function shiftMonths(date,months){const n=date.getUTCFullYear()*12+date.getUTCMonth()+months,y=Math.floor(n/12),m=n%12;return new Date(Date.UTC(y,m,Math.min(date.getUTCDate(),lastDay(y,m))))}
export function calendarSpan(start,end){
  if(end<start)[start,end]=[end,start];
  let years=end.getUTCFullYear()-start.getUTCFullYear(),anchor=shiftYears(start,years);
  if(anchor>end)anchor=shiftYears(start,--years);
  let months=(end.getUTCFullYear()-anchor.getUTCFullYear())*12+end.getUTCMonth()-anchor.getUTCMonth(),monthAnchor=shiftMonths(anchor,months);
  if(monthAnchor>end)monthAnchor=shiftMonths(anchor,--months);
  return {years,months,days:daysBetween(monthAnchor,end)};
}
export function birthdayInfo(birth,asOf,policy='feb28'){
  if(!['feb28','mar1'].includes(policy))throw new Error('Choose a supported leap-day rule.');
  if(asOf<birth)return {error:'The second date is before the birth date.'};
  const anniversary=year=>{
    const leap=birth.getUTCMonth()===1&&birth.getUTCDate()===29&&lastDay(year,1)===28;
    return new Date(Date.UTC(year,leap&&policy==='mar1'?2:birth.getUTCMonth(),leap?(policy==='mar1'?1:28):birth.getUTCDate()));
  };
  const y=asOf.getUTCFullYear(),thisYear=anniversary(y),age=y-birth.getUTCFullYear()-(asOf<thisYear?1:0),next=asOf<=thisYear?thisYear:anniversary(y+1);
  return {age,next:next.getUTCFullYear()<=9999?isoDate(next):null,daysUntil:daysBetween(asOf,next),turning:age+(daysBetween(asOf,next)===0?0:1),policy};
}
export function compareDates(startIso,endIso,{inclusive=false,birthday=false,leap='feb28'}={}){
  const start=parseDate(startIso),end=parseDate(endIso),signedDays=daysBetween(start,end),elapsedDays=Math.abs(signedDays),countedDays=elapsedDays+(inclusive?1:0);
  return {start:startIso,end:endIso,signedDays,elapsedDays,countedDays,inclusive,weeks:Math.floor(countedDays/7),extraDays:countedDays%7,calendar:calendarSpan(start,end),birthday:birthday?birthdayInfo(start,end,leap):null};
}
export function pacificToday(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const p=k=>parts.find(x=>x.type===k).value;return `${p('year')}-${p('month')}-${p('day')}`}
export const formatDate=value=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',dateStyle:'long'}).format(parseDate(value));
