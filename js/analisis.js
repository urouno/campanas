"use strict";
// Proyecciones y alertas. Solo cuentas: la pantalla está en planeacion.js.
const An=(()=>{
const c0=typeof C!=="undefined"?C:require("./calculos.js");
const PAR={historial:180,extremo:10,ventana:14,min:10,subio:20,ctr:25,sin:3,ritmo:15,difiere:50};
const q=(v,p)=>{if(!v.length)return null;const i=(v.length-1)*p,l=Math.floor(i),k=Math.ceil(i);return l===k||v[l]===v[k]?v[l]:v[l]+(v[k]-v[l])*(i-l)};
// ¿La diferencia es mayor que el vaivén normal? Los mensajes varían cerca del doble de lo que daría el puro azar.
const raro=(real,esp)=>Math.abs(real-esp)>1.5*Math.sqrt(2*esp);
const S=(v,a,b)=>c0.sumar(v.filter(r=>c0.dentro(r,a,b)));
const primera=v=>v.reduce((m,r)=>r.gasto>0&&r.inicio<m?r.inicio:m,"9");
// Costo por resultado de cada semana completa (lunes a domingo). Se omiten las semanas casi sin inversión.
function semanas(filas,hasta,dias){const v=filas.filter(r=>r.fin<=hasta&&c0.dias(r.inicio,r.fin)<=7),p=primera(v);if(p==="9")return[];
  const d=dias?c0.mas(hasta,-dias+1):p,a=d>p?d:p,x=c0.cubetas(v.filter(r=>r.inicio>=a),a,hasta,"semana").filter(s=>s.gasto>0&&c0.dias(s.desde,s.fin)===7),m=q(x.map(s=>s.gasto).sort((i,j)=>i-j),.5);
  return x.filter(s=>s.gasto>=m*.25)}
function escenarios(filas,hasta,dias=PAR.historial,extremo=PAR.extremo){const x=semanas(filas,hasta,dias),v=x.map(s=>s.resultados?s.gasto/s.resultados:1/0).sort((a,b)=>a-b),fin=n=>n===1/0?null:n;
  const resultados=x.reduce((t,s)=>t+s.resultados,0),n=x.length,e=extremo/100;
  if(n<3||!resultados)return{n,resultados,confianza:null};
  return{n,resultados,desde:x[0].ini,hasta:x[n-1].fin,cons:fin(q(v,1-e)),esp:fin(q(v,.5)),opt:fin(q(v,e)),diaMax:Math.max(...x.map(s=>s.gasto))/7,confianza:n<6||resultados<50?"baja":n<16||resultados<200?"media":"buena"}}
// Repite la proyección parándose en cada mes pasado, para ver qué tanto le habría atinado.
function probar(filas,hasta,dias,extremo){const p=primera(filas),l=[];if(p==="9")return l;
  for(let m=c0.mas(c0.finMes(p),1);c0.finMes(m)<=hasta;m=c0.mas(c0.finMes(m),1)){const e=escenarios(filas,c0.mas(m,-1),dias,extremo),s=S(filas,m,c0.finMes(m));
    if(!e.confianza||!e.esp||!s.gasto||!s.resultados)continue;const min=e.cons?s.gasto/e.cons:0,max=s.gasto/e.opt,esp=s.gasto/e.esp;l.push({mes:m,gasto:s.gasto,real:s.resultados,min,esp,max,dentro:s.resultados>=Math.floor(min)&&s.resultados<=Math.ceil(max),error:Math.abs(esp-s.resultados)/s.resultados*100})}
  return l}
// Cómo cerraría el mes si se mantiene el gasto diario de los últimos 7 días con datos completos.
function cierre(filas,a,fin,corte,e){const s=corte<a?c0.sumar([]):S(filas,a,corte<fin?corte:fin),de=corte<a?a:c0.mas(corte,1),faltan=de>fin?0:c0.dias(de,fin),ritmo=S(filas,c0.mas(corte,-6),corte).gasto/7,g=ritmo*faltan;
  const r=k=>e&&e[k]?s.resultados+g/e[k]:null;return{gasto:s.gasto+g,ritmo,faltan,real:s,cons:e&&e.confianza&&!e.cons?s.resultados:r("cons"),esp:r("esp"),opt:r("opt")}}
function planDia(plan,corte){const a=plan.inicio||plan.mes+"-01",fin=plan.fin||c0.finMes(a),total=c0.dias(a,fin),van=corte<a?0:Math.min(total,c0.dias(a,corte));return{a,fin,total,van,esperado:plan.monto*van/total}}
// Cuánto queda en Meta y hasta qué día alcanza, al ritmo de los últimos 7 días completos.
function saldo({saldo,fecha,filas,corte}){if(saldo==null||!fecha)return null;const ritmo=S(filas,c0.mas(corte,-6),corte).gasto/7,post=filas.filter(r=>r.inicio>fecha),queda=Math.max(0,saldo-post.reduce((t,r)=>t+(r.gasto||0),0)),al=post.reduce((m,r)=>r.fin>m?r.fin:m,fecha),dias=ritmo>0?Math.floor(queda/ritmo):null;return{queda,ritmo,dias,al,hasta:dias==null?"":c0.mas(al,dias)}}
function alertas({saldos=[],filas,campanas,conjuntos,anuncios,corte,hoy,par,plan,meta,ref,pesos}){
  const L=[],sin=[],p={...PAR,...par},n=p.ventana,a=c0.mas(corte,-n+1),pa=c0.mas(a,-n),pb=c0.mas(a,-1),pon=(clave,nivel,titulo,dato,revisa,campana)=>L.push({clave,nivel,titulo,dato,revisa,campana});
  const de=(k,id)=>filas.filter(r=>r[k]===id),viva=v=>v.some(r=>r.gasto>0&&r.fin>=c0.mas(corte,-2)),N=x=>Math.round(x).toLocaleString("es-MX"),pc=x=>Math.round(Math.abs(x))+" %",en=`En los últimos ${n} días`;
  const viejo=c0.dias(corte,hoy)-1;if(viejo>3)pon("datos","atento","Los datos ya están viejos",`El último día completo es de hace ${viejo} días.`,"Carga un archivo nuevo de Meta antes de tomar decisiones con estas alertas.");
  if(plan&&plan.monto&&corte.slice(0,7)===plan.mes){const d=planDia(plan,corte),g=S(filas,d.a,corte).gasto,dif=d.esperado?(g-d.esperado)/d.esperado*100:0;
    if(g>plan.monto)pon("pasado:"+plan.mes,"mal","Se rebasó el presupuesto del mes",`Van ${pesos(g)} de ${pesos(plan.monto)} planeados.`,"Decide si amplías el plan o bajas el presupuesto diario.");
    else if(d.van<5)sin.push("Ritmo del presupuesto: faltan días para compararlo.");
    else if(dif>p.ritmo)pon("rapido:"+plan.mes,"atento","El presupuesto se gasta más rápido de lo planeado",`Van ${pesos(g)}; a estas alturas del mes tocaban ${pesos(d.esperado)} (${pc(dif)} más).`,"Revisa el presupuesto diario de los conjuntos activos.");
    else if(dif<-p.ritmo)pon("lento:"+plan.mes,"atento","Se está gastando menos de lo planeado",`Van ${pesos(g)}; a estas alturas del mes tocaban ${pesos(d.esperado)} (${pc(dif)} menos).`,"Revisa si algún conjunto se apagó o tiene poco presupuesto.");
    for(const[id,m]of Object.entries(plan.reparto||{})){const x=campanas.find(c=>c.id===id),y=S(de("campana",id),d.a,corte).gasto;if(x&&m>0&&y>m)pon(`reparto:${plan.mes}:${id}`,"mal",`${x.nombre} rebasó lo que tenía asignado`,`Van ${pesos(y)} de ${pesos(m)} asignados este mes.`,"Reasigna presupuesto en el plan o baja su gasto diario.",id)}}
  for(const x of saldos){if(x.dias==null)continue;const d=c0.dias(hoy,x.hasta)-1;if(d<=7)pon("saldo:"+x.id,d<=3?"mal":"atento",d<=0?"El saldo de Meta se está acabando":`El saldo de Meta alcanza para ${d===1?"1 día":d+" días"}`,`Quedan ${pesos(x.queda)} y se gastan ${pesos(x.ritmo)} al día.`,"Deposita antes de que se acabe. Si la tarjeta rechaza el cobro, los anuncios se detienen.")}
  for(const c of campanas){const v=de("campana",c.id);if(!viva(v))continue;const s=S(v,a,corte),x=S(v,pa,pb),antes=primera(v)<=pa,uno=s.uno;
    let listo=false;
    if(meta){const e=s.gasto/meta;if(e<p.min)sin.push(`${c.nombre}, costo contra tu objetivo: hay poca inversión todavía.`);else if(s.gasto>s.resultados*meta*(1+p.subio/100)&&raro(s.resultados,e)){listo=true;pon("costo:"+c.id,"mal",`${c.nombre} está arriba del costo que buscas`,`${en} cada ${uno} costó ${s.costo?pesos(s.costo):"más de "+pesos(s.gasto)}; tu objetivo es ${pesos(meta)}.`,"Compara sus anuncios y revisa cuál se lleva el dinero sin traer mensajes.",c.id)}}
    if(!antes||x.resultados<p.min)sin.push(`${c.nombre}, contra los ${n} días anteriores: ${antes?"hubo muy pocos resultados":"es muy reciente"}.`);
    else{const e=s.gasto/x.costo,sube=s.gasto>s.resultados*x.costo*(1+p.subio/100),g=(s.gasto-x.gasto)/x.gasto*100;
      if(e>=p.min&&sube&&raro(s.resultados,e)&&!listo){const nada=g>=20&&s.resultados<=x.resultados;pon("sube:"+c.id,"mal",nada?`${c.nombre}: subió la inversión, pero no los mensajes`:`${c.nombre}: cada ${uno} cuesta más`,`${en} fueron ${N(s.resultados)} por ${pesos(s.gasto)}; en los ${n} anteriores, ${N(x.resultados)} por ${pesos(x.gasto)}.`,"Revisa si cambió algo en esas fechas: presupuesto, público o anuncios.",c.id)}
      else if(s.costo&&e>=p.min&&s.costo<x.costo*(1-p.subio/100)&&raro(s.resultados,e))pon("baja:"+c.id,"bien",`${c.nombre}: cada ${uno} cuesta menos`,`${en} bajó de ${pesos(x.costo)} a ${pesos(s.costo)}.`,"Anota qué cambió para repetirlo.",c.id)}
    if(antes&&x.clics_enlace>=30&&x.impresiones>=2000&&s.impresiones>=2000){const e=x.ctr/100*s.impresiones;if(s.ctr<x.ctr*(1-p.ctr/100)&&raro(s.clics_enlace,e))pon("ctr:"+c.id,"atento",`${c.nombre}: menos gente da clic`,`${en} el CTR bajó de ${x.ctr.toFixed(2)} % a ${s.ctr.toFixed(2)} %.`,"Puede ser cansancio del anuncio. Considera probar una pieza nueva.",c.id)}
    const base=ref||meta;if(!base)continue;
    const mide=(id,nombre,v,que)=>{const s=S(v,a,corte),e=s.gasto/base;if(e<p.min||!raro(s.resultados,e))return 0;const k=1+p.difiere/100;
      if(s.gasto>s.resultados*base*k){pon("caro:"+id,"atento",`${nombre} cuesta mucho más que tu histórico`,`${en}, ${s.costo?pesos(s.costo)+" por "+s.uno:"no trajo resultados con "+pesos(s.gasto)}; lo normal es ${pesos(base)}.`,`Compara este ${que} con los demás antes de darle más presupuesto.`,c.id);return-1}
      if(s.costo<base/k){pon("bueno:"+id,"bien",`${nombre} rinde mucho mejor que tu histórico`,`${en}, ${pesos(s.costo)} por ${s.uno} (${N(s.resultados)} en total); lo normal es ${pesos(base)}.`,"Es candidato a recibir más presupuesto, poco a poco, y a repetirse en otra campaña.",c.id);return 1}return 0};
    for(const j of conjuntos.filter(j=>j.campana===c.id)){const vj=v.filter(r=>r.conjunto===j.id);if(!viva(vj))continue;const dir=mide(j.id,"El conjunto "+j.nombre,vj,"conjunto"),an=anuncios.filter(y=>y.conjunto===j.id).map(y=>({y,v:vj.filter(r=>r.anuncio===y.id)})).filter(z=>viva(z.v));
      for(const{y,v:vy}of an){const s=S(vy,a,corte);if(!s.resultados&&s.gasto>=p.sin*base){pon("sin:"+y.id,"mal",`El anuncio ${y.nombre} gasta sin traer mensajes`,`${en} gastó ${pesos(s.gasto)} y no trajo ninguno. Con ese dinero lo normal serían unos ${N(s.gasto/base)}.`,"Considera pausarlo y dejar que los otros usen ese presupuesto.",c.id);continue}
        if(an.length>1&&!dir)mide(y.id,"El anuncio "+y.nombre,vy,"anuncio")}}}
  const o={mal:0,atento:1,bien:2};return{lista:L.sort((x,y)=>o[x.nivel]-o[y.nivel]),sin,desde:a,hasta:corte}}
return{PAR,q,raro,semanas,escenarios,probar,cierre,planDia,saldo,alertas,S,primera}})();
if(typeof module!=="undefined")module.exports=An;
