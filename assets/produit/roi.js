// Theoretical return of time saved on scientific watch. Nothing leaves the browser.
const KEYS=['saved','value','yearly','roi','firstYearCost','firstYearRoi','breakEvenHours','breakEvenRatio','paybackMonths'];

export function parse(text){
 const clean=String(text).replace(/\s/g,'').replace(',','.');
 return /^\d+(\.\d+)?$/.test(clean)?Number(clean):null;
}

export function compute(input){
 const {people,hours,weeks,rate,reduction,monthly,setup}=input;
 const all=[people,hours,weeks,rate,reduction,monthly,setup];
 if(!all.every(v=>Number.isFinite(v)&&v>=0)||reduction>1)return Object.fromEntries(KEYS.map(k=>[k,null]));
 const ratio=(a,b)=>b>0?a/b:null;
 const workload=people*hours*weeks;
 const saved=workload*reduction;
 const value=saved*rate;
 const yearly=monthly*12;
 const firstYearCost=yearly+setup;
 const breakEvenHours=ratio(yearly,rate);
 return {
  saved,value,yearly,
  roi:ratio(value-yearly,yearly),
  firstYearCost,
  firstYearRoi:ratio(value-firstYearCost,firstYearCost),
  breakEvenHours,
  breakEvenRatio:breakEvenHours===null?null:ratio(breakEvenHours,workload),
  paybackMonths:setup>0&&value/12>monthly?setup/(value/12-monthly):null,
 };
}
