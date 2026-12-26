export function download(name,type,body){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
