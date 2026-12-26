import {icon} from '../icons.js';

export function navigation(){
 const menu=document.querySelector('.menu'),nav=document.querySelector('#links');
 if(!menu||!nav)return;
 const toggles=[...nav.querySelectorAll('.disclosure')];
 const panel=button=>document.getElementById(button.getAttribute('aria-controls'));
 const show=active=>{
  for(const button of toggles){
   button.setAttribute('aria-expanded',String(button===active));
   panel(button).hidden=button!==active;
  }
 };
 const mobile=open=>{
  if(!open)show(null);
  menu.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('open',open);
  if(open)nav.querySelector('a').focus({preventScroll:true});
 };
 menu.onclick=()=>mobile(!nav.classList.contains('open'));
 for(const button of toggles){
  button.hidden=false;
  button.onclick=()=>show(panel(button).hidden?button:null);
  button.onkeydown=event=>{
   if(event.key!=='ArrowDown')return;
   event.preventDefault();
   show(button);
   panel(button).querySelector('a').focus();
  };
 }
 const outside=event=>{
  if(!nav.contains(event.target)&&!menu.contains(event.target))mobile(false);
  else if(!event.target.closest('.nav-section'))show(null);
 };
 nav.addEventListener('click',event=>{if(event.target.closest('a'))mobile(false)});
 document.addEventListener('click',outside);
 document.addEventListener('focusin',event=>{
  outside(event);
  if(!event.target.closest('.nav-section')?.querySelector('[aria-expanded="true"]'))show(null);
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const active=toggles.find(btn=>!panel(btn).hidden);
  if(active){show(null);active.focus()}
  else if(nav.classList.contains('open')){mobile(false);menu.focus()}
 });
 matchMedia('(max-width:1099px)').addEventListener('change',()=>mobile(false));
 nav.querySelectorAll('a:not(.nav-all)').forEach(link=>{
  const path=link.pathname;
  if(link.hash)return;
  if(path===location.pathname||path==='/'&&location.pathname==='/index.html')link.setAttribute('aria-current','page');
  else if(path!=='/'&&location.pathname.startsWith(path))link.setAttribute('aria-current','location');
 });
}

const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function films(){
 for(const host of document.querySelectorAll('.film')){
  const videos=[...host.querySelectorAll('video[data-src]')];
  const control=host.querySelector('.motion-control');
  if(!control||!videos.length)continue;
  let visible=false,paused=reduce.matches||Boolean(navigator.connection?.saveData);
  const label=()=>{
   control.textContent=paused?'Animer':'Pause';
   control.setAttribute('aria-label',paused?'Animer les visuels':'Pause des animations');
  };
  const update=()=>{
   label();
   for(const v of videos){
    if(paused||!visible||document.hidden){v.pause();continue}
    if(!v.hasAttribute('src'))v.src=v.dataset.src;
    v.muted=true;
    v.play().catch(err=>{
     if(err.name!=='AbortError'&&!paused){paused=true;update()}
    });
   }
  };
  control.hidden=false;
  control.addEventListener('click',()=>{paused=!paused;update()});
  document.addEventListener('visibilitychange',update);
  reduce.addEventListener('change',()=>{paused=reduce.matches;update()});
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(host);
  else visible=true;
  update();
 }
}

export function enhance(){
 for(const node of document.querySelectorAll('[data-glyph]'))node.innerHTML=icon(node.dataset.glyph,21);
 films();
 if(reduce.matches||!('IntersectionObserver' in window)||!Element.prototype.animate)return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   observer.unobserve(entry.target);
   if(reduce.matches||entry.boundingClientRect.top<0)continue;
   entry.target.animate([
    {opacity:.68,translate:'0 18px'},{opacity:1,translate:'0 0'}
   ],{duration:570,easing:'cubic-bezier(.16,.76,.32,1)'});
  }
 },{rootMargin:'0px 0px -3% 0px'});
 document.querySelectorAll('.hero-copy,.glass-card,.module-art,.directory-card,.module-demo>div,.related-grid,.proofline,.next,.intro .copy,.band .row,.specimen,.paper details,.offer,.price-card,.trust-copy,.handoff .roles,.film .motion-card,.story,.casebook,.worksheet').forEach(node=>observer.observe(node));
}
