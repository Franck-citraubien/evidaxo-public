// Each destination needs a separate opt-in. Only public, predefined event names are sent.
const EVENTS=['hero_demo_click','hero_product_click','demo_start','use_case_view','feature_view',
 'sector_view','roi_calculator_start','roi_calculator_complete','pricing_view','pilot_click','booking_click'];
const sent=new Set();

export function send(name){
 const allows=window.evidaxoAllows;
 if(!allows||!document.querySelector('meta[name="pe-showcase"]')||!EVENTS.includes(name)||sent.has(name))return;
 if(!allows('statistics')&&!allows('ga')&&!allows('clarity'))return;
 sent.add(name);
 if(allows('statistics'))fetch('/e/'+name,{keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
 if(allows('ga'))window.gtag('event',name);
 if(allows('clarity'))window.clarity('event',name);
}

document.addEventListener('click',e=>{
 const marked=e.target.closest('[data-event]');
 if(marked)send(marked.dataset.event);
});
const seen=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){send(entry.target.dataset.view);seen.unobserve(entry.target)}
});
for(const node of document.querySelectorAll('[data-view]'))seen.observe(node);
