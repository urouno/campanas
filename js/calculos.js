"use strict";
// Cuentas de la app, separadas de la pantalla para poder probarlas.
const C=(()=>{
const D=f=>new Date(f+"T12:00:00"), iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const mas=(f,n)=>{const d=D(f);d.setDate(d.getDate()+n);return iso(d)};
const dias=(a,b)=>Math.round((D(b)-D(a))/864e5)+1;
const finMes=f=>{const d=D(f.slice(0,7)+"-01");d.setMonth(d.getMonth()+1);d.setDate(0);return iso(d)};
const mesAntes=(f,n=1)=>{const d=D(f.slice(0,7)+"-01");d.setMonth(d.getMonth()-n);return iso(d)};
const lunes=f=>mas(f,-((D(f).getDay()+6)%7));
const min=(a,b)=>a<b?a:b;
// Periodo y su comparación. "hoy" es la fecha real; ayer es el último día completo.
function periodo(p,hoy,o={}){
  const ayer=mas(hoy,-1);
  if(p==="este_mes"){const a=hoy.slice(0,7)+"-01",m=mesAntes(hoy);return{a,b:hoy,pa:m,pb:min(mas(m,dias(a,hoy)-1),finMes(m)),con:"los mismos días del mes anterior"}}
  if(p==="mes_pasado"){const a=mesAntes(hoy),m=mesAntes(hoy,2);return{a,b:finMes(a),pa:m,pb:finMes(m),con:"el mes anterior a ese"}}
  if(p==="semana_pasada"){const a=mas(lunes(hoy),-7);return{a,b:mas(a,6),pa:mas(a,-7),pb:mas(a,-1),con:"la semana antepasada"}}
  if(p==="este_ano"){const y=+hoy.slice(0,4);let f=(y-1)+hoy.slice(4);if(f.endsWith("02-29"))f=(y-1)+"-02-28";return{a:y+"-01-01",b:hoy,pa:(y-1)+"-01-01",pb:f,con:"los mismos días del año pasado"}}
  if(p==="todo")return{a:o.primera||hoy,b:hoy};
  if(p==="otro"&&o.a&&o.b&&o.a<=o.b){const n=dias(o.a,o.b);return{a:o.a,b:o.b,pa:mas(o.a,-n),pb:mas(o.a,-1),con:`los ${n} días anteriores`}}
  const n={d7:7,d30:30,d90:90}[p]||30,a=mas(ayer,-n+1);
  return{a,b:ayer,pa:mas(a,-n),pb:mas(a,-1),con:`los ${n} días anteriores`};
}
const dentro=(r,a,b)=>r.inicio>=a&&r.fin<=b, cortado=(r,a,b)=>!dentro(r,a,b)&&r.fin>=a&&r.inicio<=b;
function sumar(filas){
  const s={gasto:0,resultados:0,impresiones:0,clics:0,clics_enlace:0,mensajes:0,formularios:0,otros:0,n:filas.length};
  for(const r of filas){for(const k of["gasto","resultados","impresiones","clics","clics_enlace"])s[k]+=r[k]||0;
    const i=r.indicador||"",v=r.resultados||0;if(v)s[/messaging/.test(i)||i==="mensajes"?"mensajes":/lead/.test(i)||i==="formularios"?"formularios":"otros"]+=v}
  s.costo=s.resultados?s.gasto/s.resultados:null;s.ctr=s.impresiones?s.clics_enlace/s.impresiones*100:null;s.cpc=s.clics_enlace?s.gasto/s.clics_enlace:null;s.cpm=s.impresiones?s.gasto/s.impresiones*1000:null;
  s.nombre=s.resultados&&s.resultados===s.formularios?"Formularios":s.resultados&&s.resultados!==s.mensajes?"Resultados":"Mensajes";
  s.uno={Formularios:"formulario",Resultados:"resultado",Mensajes:"mensaje"}[s.nombre];
  return s}
function cubetas(filas,a,b,paso){
  const de=f=>paso==="mes"?f.slice(0,7)+"-01":paso==="semana"?lunes(f):f, sig=f=>paso==="mes"?mas(finMes(f),1):mas(f,paso==="semana"?7:1);
  const m=new Map();for(let f=de(a);f<=b;f=sig(f))m.set(f,[]);
  for(const r of filas)m.get(de(r.inicio))?.push(r);
  return[...m].map(([ini,v])=>({ini,fin:min(mas(sig(ini),-1),b),desde:ini<a?a:ini,...sumar(v)}))}
const paso=(a,b)=>{const n=dias(a,b);return n<=31?"dia":n<=190?"semana":"mes"};
const variacion=(n,v)=>v==null||n==null||!v?null:(n-v)/v*100;
return{D,iso,mas,dias,finMes,mesAntes,lunes,periodo,dentro,cortado,sumar,cubetas,paso,variacion}})();
if(typeof module!=="undefined")module.exports=C;
