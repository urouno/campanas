"use strict";
// Los datos de la app: reglas para guardar, cargas de Meta sin duplicar, copia en este dispositivo y envío a la hoja.
const Datos=(()=>{
const C_=typeof C!=="undefined"?C:require("./calculos.js");
const TIPOS=["marca","cuenta","campana","conjunto","anuncio","cambio","cargo","presupuesto","diagnostico"],ESTADOS=["planeada","en preparación","activa","pausada","finalizada","cancelada"],MET=["gasto","resultados","impresiones","alcance","clics","clics_enlace"],PROPIOS=["id","tipo","marca","creado","modificado","borrado"];
class Aviso extends Error{}
const no=t=>{throw new Aviso(t)},nuevoId=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,"0")).join("");
const ahora=()=>{const d=new Date(),p=n=>String(n).padStart(2,"0");return`${C_.iso(d)} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`},esFecha=f=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(f))return false;const d=new Date(f+"T12:00:00");return!isNaN(d)&&C_.iso(d)===f};
let S={rev:0,reg:new Map(),ren:[],cargas:[]},cola=new Map(); // cola: fichas por enviar a la hoja
const sinP=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!PROPIOS.includes(k))),lista=t=>[...S.reg.values()].filter(x=>x.tipo===t&&!x.borrado).sort((a,b)=>a.creado<b.creado?-1:a.creado>b.creado?1:a.id<b.id?-1:1);
const leer=(id,t)=>{const x=S.reg.get(id);return x&&(!t||x.tipo===t)?x:null},igual=(a,b)=>JSON.stringify(orden(a))===JSON.stringify(orden(b)),orden=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:1));

function limpiar(tipo,x){const d=sinP(x);if(["marca","cuenta","campana","conjunto","anuncio"].includes(tipo)){d.nombre=String(d.nombre||"").trim();if(!d.nombre)no("Falta el nombre.")}
  if(tipo==="campana"&&!ESTADOS.includes(d.estado))no("Elige el estado de la campaña.");
  for(const c of["importe","monto","meta","costo_objetivo","presupuesto_planeado","presupuesto_asignado","presupuesto","alcance_total","saldo",...Object.keys(d).filter(k=>k.startsWith("p_"))]){if(d[c]===""||d[c]==null){delete d[c];continue}d[c]=Number(d[c]);if(!isFinite(d[c]))no("Hay una cantidad que no es un número.");if(d[c]<0&&tipo!=="cargo")no("La cantidad no puede ser negativa.")}
  for(const c of["fecha","inicio","fin","publicado","saldo_fecha"])if(d[c]&&!esFecha(d[c]))no("Hay una fecha que no se entiende.");
  if(d.inicio&&d.fin&&d.fin<d.inicio)no("La fecha de fin va antes que la de inicio.");
  if(tipo==="cargo"&&(!d.fecha||d.importe===undefined))no("Faltan la fecha o el importe.");if(tipo==="cambio"&&(!d.fecha||!String(d.texto||"").trim()))no("Faltan la fecha o qué cambió.");if(tipo==="diagnostico"&&(!d.fecha||!String(d.situacion||"").trim()))no("Faltan la fecha o lo que observaste.");
  if(tipo==="presupuesto"){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.mes||""))no("Elige el mes.");if(d.monto===undefined)no("Falta el presupuesto total del mes.");if(["inicio","fin"].some(c=>d[c]&&d[c].slice(0,7)!==d.mes))no("Las fechas del plan tienen que ser de ese mes.");
    d.reparto=Object.fromEntries(Object.entries(d.reparto||{}).filter(([,v])=>v!==""&&v!=null).map(([k,v])=>[k,Number(v)]));if(Object.values(d.reparto).some(v=>!isFinite(v)||v<0))no("La cantidad del reparto no es válida.")}
  return d}
function poner(r){S.reg.set(r.id,r);cola.set(r.id,r);return r}
function guardar(tipo,datos,id,marca,auto){if(!TIPOS.includes(tipo))no("No reconozco ese tipo de registro.");const d=limpiar(tipo,datos);
  if(id){const v=leer(id,tipo);if(!v)no("Ese registro ya no existe.");if(tipo==="presupuesto"&&lista(tipo).some(p=>p.marca===v.marca&&p.mes===d.mes&&p.id!==id))no("Ese mes ya tiene un plan. Ábrelo para cambiarlo.");
    const antes=sinP(v);if(igual(antes,d))return v;const r=poner({...d,id,tipo,marca:v.marca,creado:v.creado,modificado:ahora(),borrado:v.borrado});if(["campana","conjunto","anuncio"].includes(tipo)&&!auto)anotar(tipo,id,v.marca,antes,d);return r}
  if(tipo!=="marca"&&!leer(marca,"marca"))no("Elige primero la marca.");
  if(tipo==="presupuesto"){const y=lista(tipo).find(p=>p.marca===marca&&p.mes===d.mes);if(y)return guardar(tipo,{...sinP(y),...d,reparto:Object.keys(d.reparto).length?d.reparto:y.reparto},y.id)}
  const n=nuevoId();return poner({...d,id:n,tipo,marca:tipo==="marca"?n:marca,creado:ahora(),modificado:ahora(),borrado:false})}
const NOM={estado:"Estado",presupuesto:"Presupuesto diario",presupuesto_planeado:"Presupuesto planeado",presupuesto_asignado:"Presupuesto asignado",nombre:"Nombre",objetivo:"Objetivo",publico:"Público",zona:"Zona",edad:"Edad",inicio:"Inicio",fin:"Fin",estrategia:"Estrategia",texto:"Texto principal",titulo:"Título",formato:"Formato",concepto:"Concepto",prueba:"Es una prueba"};
function anotar(tipo,id,marca,a,b){const ver=v=>v===true?"sí":v===false?"no":v===undefined||v===null||v===""?"vacío":String(v).slice(0,120),l=Object.entries(NOM).filter(([c])=>(a[c]||null)!==(b[c]||null)).map(([c,n])=>`${n}: ${ver(a[c])} → ${ver(b[c])}`);if(!l.length)return;
  guardar("cambio",{campana:tipo==="campana"?id:b.campana||"",fecha:C_.iso(new Date()),clase:"Ajuste en la app",texto:({campana:"",conjunto:`Conjunto ${b.nombre}. `,anuncio:`Anuncio ${b.nombre}. `})[tipo]+l.join("; "),origen:"app"},null,marca)}
function borrar(id,si=true){const r=leer(id);if(!r)no("Ese registro ya no existe.");
  if(si){if(["marca","cuenta","campana","conjunto","anuncio"].includes(r.tipo)&&S.ren.some(x=>x.vigente&&x[r.tipo]===id))no("Tiene resultados guardados, así que no se puede eliminar: se perdería parte del historial.");
    if(r.tipo==="marca"&&TIPOS.some(t=>t!=="marca"&&lista(t).some(x=>x.marca===id)))no("La marca todavía tiene cuentas o campañas.");if(["campana","conjunto"].includes(r.tipo)&&["conjunto","anuncio"].some(t=>lista(t).some(x=>x[r.tipo]===id)))no("Primero elimina lo que tiene adentro.")}
  return poner({...r,borrado:!!si,modificado:ahora()})}

/* ---------- cargas de Meta ---------- */
const clave=(r,n)=>r[n+"_id"]||"n:"+(r[n]||"").trim().toLowerCase(),niv=(c,a)=>a?2:c?1:0,NIV=["campana","conjunto","anuncio"];
function* cada(a,b){for(let f=a;f<=b;f=C_.mas(f,1))yield f}
function clasificar(cuenta,filas){const cat=new Map(),padreDe={campana:()=>"",conjunto:x=>x.campana,anuncio:x=>x.conjunto};
  for(const t of NIV)for(const x of lista(t)){if(x.cuenta!==cuenta)continue;if(x.meta_id)cat.set(t+"|"+x.meta_id,x.id);const k=`${t}|${padreDe[t](x)||""}|n:${x.nombre.trim().toLowerCase()}`;if(!cat.has(k))cat.set(k,x.id)}
  const buscar=(n,p,r)=>{const k=clave(r,n),porNombre=`${n}|${p}|n:${(r[n]||"").trim().toLowerCase()}`;if(!k.startsWith("n:")){if(cat.has(n+"|"+k))return cat.get(n+"|"+k);const o=leer(cat.get(porNombre));return o&&!o.meta_id?o.id:null}return k.length>2?cat.get(`${n}|${p}|${k}`):null};
  const res={nuevos:[],iguales:0,cambian:[],chocan:[],repetidos:0},alt={campana:new Set,conjunto:new Set,anuncio:new Set},vistos=new Set,ocup=new Map,por=new Map,pon=(c,d,m)=>{const k=c+"|"+d;if(!ocup.has(k))ocup.set(k,new Set);ocup.get(k).add(m)};
  for(const f of S.ren){if(!f.vigente||f.cuenta!==cuenta)continue;por.set([f.campana,f.conjunto||"",f.anuncio||"",f.inicio,f.fin].join("|"),f);for(const d of cada(f.inicio,f.fin))pon(f.campana,d,`${niv(f.conjunto,f.anuncio)}|${f.inicio}|${f.fin}`)}
  for(const r of filas){const ids={};let p="";for(const n of NIV){if(!r[n]&&!r[n+"_id"]){ids[n]="";continue}let i=buscar(n,p,r);if(!i){i=`nuevo:${n}:${p}:${clave(r,n)}`;alt[n].add(i)}ids[n]=p=i}
    const k=[ids.campana,ids.conjunto,ids.anuncio,r.inicio,r.fin].join("|");if(vistos.has(k)){res.repetidos++;continue}vistos.add(k);const it={...r,_ids:ids},m=`${niv(ids.conjunto,ids.anuncio)}|${r.inicio}|${r.fin}`,f=por.get(k);
    if(f){if(MET.every(x=>r[x]==null||Math.abs((f[x]||0)-r[x])<.005)&&(!r.indicador||f.indicador===r.indicador))res.iguales++;else res.cambian.push([it,f.id]);continue}
    let choca=false;for(const d of cada(r.inicio,r.fin))for(const o of ocup.get(ids.campana+"|"+d)||[])if(o!==m)choca=true;if(choca){res.chocan.push(it);continue}
    for(const d of cada(r.inicio,r.fin))pon(ids.campana,d,m);res.nuevos.push(it)}
  res.altas=Object.fromEntries(NIV.map(n=>[n,alt[n].size]));return res}
const suma=(l,c)=>Math.round(l.reduce((t,x)=>t+(x[c]||0),0)*100)/100,orilla=(l,c,m)=>l.reduce((a,x)=>!a||(m<0?x[c]<a:x[c]>a)?x[c]:a,"");
function previa(cuenta,filas){if(!leer(cuenta,"cuenta"))no("Elige la cuenta publicitaria.");const c=clasificar(cuenta,filas);return{nuevos:c.nuevos.length,iguales:c.iguales,cambian:c.cambian.length,chocan:c.chocan.length,repetidos:c.repetidos,altas:c.altas,gasto_nuevos:suma(c.nuevos,"gasto"),gasto_total:suma(filas,"gasto"),resultados_total:suma(filas,"resultados"),desde:orilla(filas,"inicio",-1),hasta:orilla(filas,"fin",1)}}
const objetivoDe=i=>/messaging/.test(i)?"Mensajes a WhatsApp":/lead/.test(i)?"Clientes potenciales":"";
// Prepara la carga sobre una copia de los datos. Solo se queda si la hoja la acepta.
function prepararCarga(cuenta,filas,archivo,fuente){const cu=leer(cuenta,"cuenta");if(!cu)no("Elige la cuenta publicitaria.");const marca=cu.marca,c=clasificar(cuenta,filas);
  if(!c.nuevos.length&&!c.cambian.length)no(c.chocan.length?"Esos días ya tienen datos con otro detalle (por ejemplo, por anuncio). Si se guardan, se contarían dos veces.":"No hay nada nuevo que guardar: todo ya estaba en la app.");
  const carga=nuevoId(),hechos=new Map(),ren=[],apagar=[],nuevas=new Set;
  const alta=(n,k,r,p)=>{if(!k||!k.startsWith("nuevo:")){if(k&&r[n+"_id"]){const x=leer(k);if(!x.meta_id)guardar(n,{...sinP(x),meta_id:r[n+"_id"]},k,null,true)}return k}
    if(!hechos.has(k)){const d={nombre:r[n]||r[n+"_id"],cuenta,meta_id:r[n+"_id"],carga};if(n==="campana")Object.assign(d,{estado:"pausada",objetivo:objetivoDe(r.indicador)});else d.campana=hechos.get(r._ids.campana)||r._ids.campana;if(n==="anuncio")d.conjunto=p;const i=guardar(n,d,null,marca).id;hechos.set(k,i);nuevas.add(i)}return hechos.get(k)};
  const meter=(r,quita)=>{const a=alta("campana",r._ids.campana,r,""),b=alta("conjunto",r._ids.conjunto,r,a),n=alta("anuncio",r._ids.anuncio,r,b),v=quita?S.ren.find(x=>x.id===quita):null,f={id:nuevoId(),marca,cuenta,campana:a,conjunto:b||"",anuncio:n||"",inicio:r.inicio,fin:r.fin,indicador:r.indicador||v?.indicador||"",atribucion:r.atribucion||v?.atribucion||"",carga,vigente:1,reemplaza:quita||""};
    for(const m of MET)f[m]=r[m]==null?v?.[m]??null:r[m];if(v){v.vigente=0;apagar.push(quita)}S.ren.push(f);ren.push(f)};
  c.nuevos.forEach(r=>meter(r));c.cambian.forEach(([r,q])=>meter(r,q));
  for(const r of c.nuevos){const i=hechos.get(r._ids.campana),x=i&&r.indicador&&leer(i);if(x&&!x.objetivo&&objetivoDe(r.indicador))guardar("campana",{...sinP(x),objetivo:objetivoDe(r.indicador)},i,null,true)}
  const det={nuevos:c.nuevos.length,cambian:c.cambian.length,iguales:c.iguales,chocan:c.chocan.length,gasto:suma(filas,"gasto"),desde:orilla(filas,"inicio",-1),hasta:orilla(filas,"fin",1)},cg={id:carga,marca,cuenta,archivo,fuente,hecha:ahora(),detalle:det,deshecha:""};S.cargas.unshift(cg);
  if(fuente==="Meta Ads")estados(cuenta,nuevas);return{rendimiento:ren,apagar,cargas:[cg],resumen:{carga,...det}}}
// Activa = tuvo gasto en los últimos 3 días con datos. Respeta finalizada y cancelada.
function estados(cuenta,nuevas){const v=S.ren.filter(r=>r.vigente&&r.cuenta===cuenta),ult=orilla(v,"fin",1);if(!ult)return;const corte=C_.mas(ult,-2);
  for(const x of lista("campana")){if(x.cuenta!==cuenta)continue;const f=v.filter(r=>r.campana===x.id);if(!f.length)continue;const viva=orilla(f.filter(r=>r.gasto>0),"fin",1)>=corte,d=sinP(x);
    if(viva&&["planeada","en preparación","pausada"].includes(x.estado))d.estado="activa";else if(!viva&&x.estado==="activa")d.estado="pausada";if(!x.inicio)d.inicio=orilla(f,"inicio",-1);if(igual(d,sinP(x)))continue;guardar("campana",d,x.id,null,true);
    if(d.estado!==x.estado&&!nuevas.has(x.id))guardar("cambio",{campana:x.id,fecha:ult,clase:"Estado",texto:`Pasó a ${d.estado} según los datos de Meta.`,origen:"datos"},null,x.marca)}}
function prepararDeshacer(id){const c=S.cargas.find(x=>x.id===id);if(!c||c.deshecha)no("Esa carga ya se había deshecho.");const mias=S.ren.filter(r=>r.carga===id),ids=new Set(mias.map(r=>r.id)),des=new Set(S.cargas.filter(x=>x.deshecha).map(x=>x.id));
  if(S.ren.some(r=>r.reemplaza&&ids.has(r.reemplaza)&&r.carga!==id&&!des.has(r.carga)))no("Una carga más reciente corrigió estos datos. Deshaz primero la más reciente.");
  const encender=mias.map(r=>r.reemplaza).filter(Boolean),en=new Set(encender);for(const r of S.ren){if(ids.has(r.id))r.vigente=0;if(en.has(r.id))r.vigente=1}c.deshecha=ahora();
  for(const t of["anuncio","conjunto","campana"])for(const x of lista(t))if(x.carga===id&&!S.ren.some(r=>r.vigente&&r[t]===x.id))try{borrar(x.id)}catch(e){if(!(e instanceof Aviso))throw e}
  return{rendimiento:[],apagar:[...ids],encender,cargas:[c]}}

/* ---------- copia en este dispositivo ---------- */
const BD="campanas",ES="campanas_";let demo=false;
const idb=(modo,haz)=>new Promise((si,no_)=>{if(typeof indexedDB==="undefined")return si();const a=indexedDB.open(BD,1);a.onupgradeneeded=()=>a.result.createObjectStore("copia");a.onerror=()=>no_(a.error);a.onsuccess=()=>{const t=a.result.transaction("copia",modo),q=haz(t.objectStore("copia"));t.oncomplete=()=>{a.result.close();si(q?.result)};t.onerror=t.onabort=()=>{a.result.close();no_(t.error)}}});
const foto=()=>({rev:S.rev,reg:[...S.reg.values()],ren:S.ren,cargas:S.cargas,cola:[...cola.keys()],leads:S.leads}),guardaCopia=()=>demo?Promise.resolve():idb("readwrite",o=>o.put(foto(),"todo")).catch(()=>avisa("memoria"));
async function abreCopia(){const f=await idb("readonly",o=>o.get("todo")).catch(()=>null);if(!f)return false;S={rev:f.rev,reg:new Map(f.reg.map(r=>[r.id,r])),ren:f.ren,cargas:f.cargas,leads:f.leads};cola=new Map(f.cola.map(i=>[i,S.reg.get(i)]).filter(x=>x[1]));return true}

/* ---------- la hoja ---------- */
let con=null,estado="sin",alCambiar=()=>{},enviando=null;
const avisa=e=>{estado=e;alCambiar(e)},MSG={clave:"La clave no coincide con la de tu hoja.",sin_clave:"Tu hoja todavía no tiene clave. Ponla desde el menú Campañas de la hoja.",bloqueada:"Hubo varios intentos con otra clave.",ocupada:"La hoja está ocupada. Intenta en unos segundos.",hoja:"La hoja contestó con un error.",accion:"El programa de la hoja es de otra versión."};
const leeCon=()=>{try{con=JSON.parse(localStorage.getItem(ES+"hoja"))}catch{con=null}return con};
const buena=u=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)||/^http:\/\/(localhost|127\.0\.0\.1):\d+\/hoja$/.test(u)&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
async function pedir(accion,x={},c=con){let r;const corta=new AbortController,t=setTimeout(()=>corta.abort(),60000);try{r=await fetch(c.url,{method:"POST",body:JSON.stringify({...x,accion,pase:c.pase}),signal:corta.signal});r=await r.json()}catch(e){throw Object.assign(Error("No hay conexión con tu hoja."),{red:true})}finally{clearTimeout(t)}
  if(!r.ok)throw Object.assign(Error((MSG[r.error]||"La hoja contestó algo inesperado.")+(r.detalle?" "+r.detalle:"")+(r.minutos?` Intenta de nuevo en ${r.minutos>90?Math.ceil(r.minutos/60)+" horas":r.minutos===1?"1 minuto":r.minutos+" minutos"}.`:"")),{tipo:r.error});return r}
function recibir(r){if(r.igual)return false;const k=r.rendimiento.columnas,N=new Set([...MET,"vigente"]);const reg=new Map(r.registros.map(x=>[x.id,{...JSON.parse(x.datos||"{}"),id:x.id,tipo:x.tipo,marca:x.marca,creado:x.creado,modificado:x.modificado,borrado:!!Number(x.borrado)}]));
  for(const[i,x]of cola)reg.set(i,x);S={rev:r.rev,reg,leads:S.leads,ren:r.rendimiento.filas.map(f=>Object.fromEntries(k.map((c,i)=>[c,N.has(c)?f[i]:String(f[i]??"").trim()]).filter(([c])=>!/ /.test(c)))),cargas:r.cargas.map(c=>({...c,archivo:c.archivo.trim(),detalle:JSON.parse(c.detalle||"{}")})).sort((a,b)=>a.hecha<b.hecha?1:-1)};return true}
const aFila=x=>({id:x.id,tipo:x.tipo,marca:x.marca,nombre:x.nombre||x.mes||x.fecha||"",datos:JSON.stringify(sinP(x)),creado:x.creado,modificado:x.modificado,borrado:x.borrado?1:0});
const conNombre=r=>({...r,"nombre de la campaña":leer(r.campana)?.nombre||"","nombre del anuncio":leer(r.anuncio)?.nombre||""}),aCarga=c=>({...c,detalle:JSON.stringify(c.detalle)});
// La hoja también se llena por fuera de la app (la actualización diaria), y eso no cambia su revisión: con todo=true se pide completa.
const huella=()=>JSON.stringify([[...S.reg.values()].map(orden).sort((a,b)=>a.id<b.id?-1:1),S.ren,S.cargas]);
async function traer(todo){const r=await pedir("leer",{rev:todo?0:S.rev}),antes=todo&&!r.igual?huella():"",c=recibir(r);if(c)await guardaCopia();return c&&(!todo||antes!==huella())}
async function traerLeads(){if(demo||!con)return S.leads;const r=await pedir("leads");S.leads=r.leads;guardaCopia();return S.leads}
// Envía lo pendiente. Si se corta el internet, se queda en este dispositivo y se vuelve a intentar.
function sincronizar(todo){if(demo||!con)return Promise.resolve(false);return enviando||(enviando=(async()=>{let cambio=false;try{avisa("guardando");while(cola.size){const lote=[...cola.values()].slice(0,150);const r=await pedir("guardar",{envio:nuevoId(),registros:lote.map(aFila)});if(r.rev===S.rev+1)S.rev=r.rev;for(const x of lote)if(cola.get(x.id)===x)cola.delete(x.id);await guardaCopia()}cambio=await traer(todo);avisa("listo")}catch(e){avisa(e.red?"sinred":e.tipo==="clave"||e.tipo==="sin_clave"?"clave":"error")}finally{enviando=null}if(cola.size&&estado==="listo")return await sincronizar()||cambio;return cambio})())}
const copiaS=()=>({S:{...S,reg:new Map(S.reg),ren:S.ren.map(r=>({...r})),cargas:S.cargas.map(c=>({...c}))},cola:new Map(cola)}),vuelve=c=>{S=c.S;cola=c.cola};
// Las cargas y su «Deshacer» van directo a la hoja: o se guardan completas o no se guarda nada.
async function enBloque(haz){if(demo){const x=haz();return x}if(enviando)await enviando;if(cola.size){await sincronizar();if(cola.size)throw Error("No hay conexión con tu hoja. No se guardó nada: intenta de nuevo cuando vuelva el internet.")}await traer(true);
  for(let i=0;;i++){const antes=copiaS();let x;try{x=haz();const r=await pedir("guardar",{envio:nuevoId(),base:S.rev,registros:[...cola.values()].map(aFila),rendimiento:x.rendimiento.map(conNombre),apagar:x.apagar,encender:x.encender||[],cargas:x.cargas.map(aCarga)});S.rev=r.rev;cola=new Map();await guardaCopia();avisa("listo");return x}
    catch(e){vuelve(antes);if(e.tipo==="atrasada"&&i<2){S.rev=0;await traer();continue}if(e.red){avisa("sinred");throw Error("Se cortó la conexión. No sé si alcanzó a guardarse: actualiza antes de volver a cargarlo.")}throw e}}}
async function conectar(url,clave){const c={url:url.trim()};clave=clave.trim();if(!buena(c.url))no("La dirección debe empezar con https://script.google.com y terminar en /exec.");if(!/^\d{4}$/.test(clave))no("La clave son 4 números.");c.pase=(await pedir("entrar",{clave},c)).pase;const r=await pedir("leer",{rev:0},c);localStorage.setItem(ES+"hoja",JSON.stringify(c));if(con?.url!==c.url||demo)cola=new Map();con=c;demo=false;localStorage.removeItem(ES+"direccion");S={rev:0,reg:new Map(),ren:[],cargas:[]};recibir(r);await guardaCopia();avisa("listo");if(cola.size)sincronizar()}
// Un enlace #hoja=… deja puesta la dirección; la clave siempre se escribe a mano.
function direccion(){const id=/^#hoja=([\w-]{20,})$/.exec(location.hash||"")?.[1];if(id){localStorage.setItem(ES+"direccion",`https://script.google.com/macros/s/${id}/exec`);history.replaceState(null,"",location.pathname)}return con?.url||localStorage.getItem(ES+"direccion")||""}
async function desconectar(){localStorage.removeItem(ES+"hoja");con=null;S={rev:0,reg:new Map(),ren:[],cargas:[]};cola=new Map();await idb("readwrite",o=>o.clear()).catch(()=>{});avisa("sin")}
async function iniciar(cb){alCambiar=cb;if(!leeCon())return"sin";return await abreCopia()?"copia":"vacia"}
function ejemplo(x){demo=true;S={rev:1,reg:new Map(x.reg.map(r=>[r.id,r])),ren:x.ren,cargas:x.cargas,leads:x.leads};cola=new Map();avisa("demo")}
return{direccion,Aviso,ESTADOS,TIPOS,guardar:(...a)=>{const r=guardar(...a);guardaCopia();sincronizar().then(c=>c&&alCambiar("nuevo"));return r},borrar:(...a)=>{const r=borrar(...a);guardaCopia();sincronizar().then(c=>c&&alCambiar("nuevo"));return r},
  previa,cargar:(cu,f,a,fu)=>enBloque(()=>prepararCarga(cu,f,a,fu)).then(x=>x.resumen),deshacer:id=>enBloque(()=>prepararDeshacer(id)),lista,leer,iniciar,conectar,desconectar,sincronizar,traer,traerLeads,ejemplo,
  get rendimiento(){return S.ren},get cargas(){return S.cargas},get leads(){return S.leads},get estado(){return estado},get pendientes(){return cola.size},get url(){return con?.url},get demo(){return demo},get rev(){return S.rev},
  _:{guardar,borrar,prepararCarga,prepararDeshacer,clasificar,S:()=>S,cola:()=>cola,poner:s=>{S=s;cola=new Map()},recibir,aFila,conNombre,aCarga,usar:c=>{con=c}}}})();
if(typeof module!=="undefined")module.exports=Datos;
