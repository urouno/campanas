"use strict";
// Lee los archivos que exporta Meta Ads (.csv y .xlsx) dentro del navegador: el archivo no se sube a ningún lado.
const Lector=(()=>{
const CAMPOS=[["inicio","Fecha de inicio",1,["inicio del informe","dia","fecha","reporting starts","day","date"]],["fin","Fecha de fin",0,["fin del informe","reporting ends"]],
["campana","Campaña",1,["nombre de la campana","campana","campaign name","campaign"]],["campana_id","Identificador de la campaña",0,["identificador de la campana","campaign id"]],
["conjunto","Conjunto de anuncios",0,["nombre del conjunto de anuncios","conjunto de anuncios","ad set name"]],["conjunto_id","Identificador del conjunto",0,["identificador del conjunto de anuncios","ad set id"]],
["anuncio","Anuncio",0,["nombre del anuncio","anuncio","ad name"]],["anuncio_id","Identificador del anuncio",0,["identificador del anuncio","ad id"]],
["gasto","Gasto",1,["monto gastado","importe gastado","amount spent"]],["resultados","Resultados",0,["resultados","results"]],["indicador","Tipo de resultado",0,["indicador de resultado","result indicator"]],
["impresiones","Impresiones",0,["impresiones","impressions"]],["alcance","Alcance",0,["alcance","reach"]],["clics","Clics (todos)",0,["clics (todos)","clics","clicks (all)","clicks"]],
["clics_enlace","Clics en el enlace",0,["clics en el enlace","link clicks"]],["atribucion","Configuración de atribución",0,["configuracion de atribucion","attribution setting"]]].map(([clave,nombre,obligatorio,op])=>({clave,nombre,obligatorio:!!obligatorio,op}));
const NUM=["gasto","resultados","impresiones","alcance","clics","clics_enlace"];
const plano=s=>String(s??"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function numero(v){let s=String(v??"").replace(/[\s$\u00a0]|MXN|USD/g,"");if(["","-","—"].includes(s))return null;
  if(s.includes(",")&&s.includes("."))s=s.lastIndexOf(",")>s.lastIndexOf(".")?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");else if(s.includes(","))s=/^-?\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,""):s.replace(",",".");
  if(!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s))throw Error("no es un número");return Number(s)}
const valida=(a,m,d)=>{const f=`${a}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`,x=new Date(f+"T00:00:00Z");if(isNaN(x)||x.toISOString().slice(0,10)!==f)throw Error("fecha");return f};
function fecha(v){const s=String(v??"").trim();if(/^\d{5}(\.\d+)?$/.test(s))return new Date(Date.UTC(1899,11,30)+Math.floor(+s)*864e5).toISOString().slice(0,10);
  let m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);if(m)return valida(m[1],m[2],m[3]);m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);if(m)return valida(m[3],m[2],m[1]);throw Error("fecha")}
function csv(t){const cab=t.split("\n",1)[0],sep=[",",";","\t"].map(c=>[cab.split(c).length,c]).sort((a,b)=>b[0]-a[0])[0][1],filas=[];let f=[],c="",q=false;
  for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===sep){f.push(c);c=""}else if(x==="\n"){f.push(c.replace(/\r$/,""));filas.push(f);f=[];c=""}else c+=x}
  if(c||f.length){f.push(c.replace(/\r$/,""));filas.push(f)}return filas}
async function inflar(b){return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer())}
async function zip(u){const v=new DataView(u.buffer,u.byteOffset,u.byteLength);let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error("zip");
  const r={},n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);for(let i=0;i<n;i++){const met=v.getUint16(p+10,true),largo=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),nombre=new TextDecoder().decode(u.subarray(p+46,p+46+nl)),o=v.getUint32(p+42,true),d=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);
    r[nombre]=async()=>{const b=u.subarray(d,d+largo),x=met===8?await inflar(b):b;if(x.length>3e8)throw Error("grande");return new TextDecoder().decode(x)};p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}return r}
const sinXml=s=>s.replace(/&(lt|gt|quot|apos|amp|#(\d+)|#x([\da-f]+));/gi,(m,n,d,x)=>d?String.fromCodePoint(d):x?String.fromCodePoint(parseInt(x,16)):{lt:"<",gt:">",quot:'"',apos:"'",amp:"&"}[n.toLowerCase()]);
const textos=x=>[...x.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m=>sinXml(m[1])).join("");
async function xlsx(u){const z=await zip(u),com=z["xl/sharedStrings.xml"]?[...(await z["xl/sharedStrings.xml"]()).matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m=>textos(m[1])):[],h=Object.keys(z).filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>a.length-b.length||(a<b?-1:1))[0];if(!h)throw Error("hoja");
  return[...(await z[h]()).matchAll(/<(?:\w+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?row>/g)].map(m=>{const f=[];let i=0;for(const c of m[1].matchAll(/<(?:\w+:)?c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)){const ref=/\br="([A-Z]+)/.exec(c[1]),t=/\bt="(\w+)"/.exec(c[1])?.[1],col=ref?[...ref[1]].reduce((n,l)=>n*26+l.charCodeAt(0)-64,0)-1:i,val=/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2]||"")?.[1];
      f[col]=t==="inlineStr"?textos(c[2]||""):val===undefined?"":t==="s"?com[+val]??"":sinXml(val);i=col+1}return Array.from(f,x=>x??"")})}
async function tabla(bytes){const u=new Uint8Array(bytes);let filas;
  if(u[0]===0x50&&u[1]===0x4b){try{filas=await xlsx(u)}catch{throw Error("No pude abrir este archivo de Excel. Expórtalo de nuevo desde Meta como .csv.")}}
  else{let t;if(u[0]===0xff&&u[1]===0xfe)t=new TextDecoder("utf-16le").decode(u);else if(u[0]===0xfe&&u[1]===0xff)t=new TextDecoder("utf-16be").decode(u);else try{t=new TextDecoder("utf-8",{fatal:true}).decode(u)}catch{t=new TextDecoder("windows-1252").decode(u)}filas=csv(t.replace(/^\ufeff/,""))}
  filas=filas.filter(f=>f.some(c=>String(c).trim()));if(filas.length<2)throw Error("El archivo no trae datos. Revisa que sea una exportación de Meta Ads en .csv o .xlsx.");
  return{columnas:filas[0].map(c=>String(c).trim()),filas:filas.slice(1)}}
function sugerir(cols){const l=cols.map(c=>plano(c).replace(/\s*\((mxn|usd)\)$/,""));return Object.fromEntries(CAMPOS.map(c=>{const o=c.op.find(x=>l.includes(x));return[c.clave,o?l.indexOf(o):null]}))}
function renglones(filas,mapa){const buenos=[],errores=[];let sin=0;filas.forEach((f,i)=>{const d=c=>mapa[c]==null?"":String(f[mapa[c]]??"").trim();
  try{if(!d("inicio")&&!d("campana"))return;const r={};for(const{clave:c}of CAMPOS)if(!NUM.includes(c))r[c]=d(c);
    for(const c of["inicio","fin"])try{r[c]=r[c]||c==="inicio"?fecha(r[c]):r.inicio}catch{throw Error(`la fecha «${r[c].slice(0,30)}» no se entiende`)}
    if(r.fin<r.inicio)throw Error("la fecha de fin va antes que la de inicio");if(!r.campana)throw Error("falta la campaña");
    for(const c of NUM){try{r[c]=numero(d(c))}catch{throw Error(`en ${c.replace("_"," ")} dice «${d(c).slice(0,30)}», que no es un número`)}if(r[c]<0)throw Error(`${c.replace("_"," ")} negativo`)}
    if(!r.gasto&&!r.impresiones&&!r.resultados)return void sin++;buenos.push(r)}catch(e){errores.push({renglon:i+2,motivo:e.message})}});return{buenos,errores,sin_entrega:sin}}
return{CAMPOS,NUM,numero,fecha,tabla,sugerir,renglones,plano}})();
if(typeof module!=="undefined")module.exports=Lector;
