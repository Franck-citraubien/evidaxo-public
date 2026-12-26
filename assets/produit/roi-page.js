import {compute,parse} from './roi.js';
import {send} from './mesure.js';

const form=document.querySelector('#roi-form');
const number=(v,digits=0)=>v.toLocaleString('fr-FR',{maximumFractionDigits:digits});
const euro=v=>number(v)+' €';
const percent=v=>number(v*100)+' %';
const FORMAT={saved:v=>number(v)+' h par an',value:euro,yearly:euro,roi:percent,firstYearRoi:percent,
 firstYearCost:euro,breakEvenHours:v=>number(v)+' h',breakEvenRatio:v=>number(v*100,1)+' %',
 paybackMonths:v=>number(v,1)+' mois'};

function render(){
 const read=id=>parse(form.elements[id].value);
 const setup=form.elements.setup.value.trim()===''?0:read('setup');
 const reduction=read('reduction');
 const result=compute({people:read('people'),hours:read('hours'),weeks:read('weeks'),rate:read('rate'),
  reduction:reduction===null?null:reduction/100,monthly:read('monthly'),setup});
 for(const [key,format] of Object.entries(FORMAT))
  document.querySelector(`[data-out="${key}"]`).textContent=result[key]!==null?format(result[key]):
   key==='paybackMonths'&&setup===0?'sans objet':'non calculable';
}
form.addEventListener('input',()=>{
 send('roi_calculator_start');
 render();
 if(document.querySelector('[data-out="roi"]').textContent!=='non calculable')send('roi_calculator_complete');
});
form.addEventListener('submit',e=>e.preventDefault());
render();
