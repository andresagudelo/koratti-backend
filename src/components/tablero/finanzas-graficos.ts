/* eslint-disable */
// @ts-nocheck -- código de dibujo portado del prototipo HTML (sin tipos internos). La entrada sí
// está tipada: montarFinanzas recibe DatosFinanzas y quien la llama lo verifica.
// Dibujo del tablero financiero, portado del prototipo finanzas/index.html (especificación v1.0, sección 5).
// Se mantiene casi igual al prototipo para conservar el diseño aprobado por Koratti.
//
// SEGURIDAD: todo texto que venga de los datos (clientes, proveedores, categorías, segmentos…) y se
// meta en innerHTML o en un tooltip debe pasar por esc(). Con textContent (txt) no hace falta.
import type { DatosFinanzas } from "@/lib/tablero-finanzas";
import { esc } from "./esc";

export function montarFinanzas(D: DatosFinanzas): () => void {
  /* ---------- Formatos ---------- */
  const nf = new Intl.NumberFormat('es-CO');
  const pesos = v => '$' + nf.format(Math.round(v));
  function corto(v){
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e9) return s+'$' + (a/1e9).toLocaleString('es-CO',{maximumFractionDigits:2}) + ' mil M';
    if (a >= 1e6) return s+'$' + (a/1e6).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' M';
    if (a >= 1e3) return s+'$' + Math.round(a/1e3).toLocaleString('es-CO') + ' mil';
    return s+'$' + nf.format(Math.round(a));
  }
  const pct = (a,b) => b ? (100*a/b).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' %' : '–';
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const MES_C = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const nomMes = m => MESES[+m.slice(5,7)-1];
  const corMes = m => MES_C[+m.slice(5,7)-1];
  const cap = s => s.charAt(0).toUpperCase()+s.slice(1);
  const COLORES = ['#0679b0','#a9b81f','#36a3d6','#0b4f7a','#d3dd73','#7fc4e6','#5b6b77','#b9c6cf','#f0a35e','#c9d3da'];
  const NIV = {rojo:'#d9534f', ambar:'#f0a35e', verde:'#8fb31f'};
  const nivel = r => r < .8 ? 'rojo' : r < .9 ? 'ambar' : 'verde';

  /* ---------- Estado y agregación ---------- */
  let P = 'acum', SEG = null, CANAL = null;
  const trimestre = m => 'T' + Math.ceil(+m.slice(5,7)/3);
  const mesesDe = p => p==='acum' ? D.meses.map(m=>m.mes) : p.startsWith('T') ? D.meses.map(m=>m.mes).filter(m=>trimestre(m)===p) : [p];
  const enPeriodo = mes => mesesDe(P).includes(mes);
  const sumar = (objs) => { const o = {}; objs.forEach(x => { for (const k in x) o[k] = (o[k]||0) + x[k]; }); return o; };
  function periodo(){
    const ms = D.meses.filter(m => enPeriodo(m.mes));
    const num = k => ms.reduce((s,m)=>s+m[k],0);
    const listas = k => { const c = {}; ms.forEach(m => m[k].forEach(([n,v]) => c[n]=(c[n]||0)+v)); return Object.entries(c).sort((a,b)=>b[1]-a[1]); };
    const catGrupos = {}, catProd = {};
    ms.forEach(m => {
      for (const c in m.cat_grupos){ catGrupos[c] = sumar([catGrupos[c]||{}, m.cat_grupos[c]]); }
      for (const c in m.cat_productos){ catProd[c] = catProd[c]||{}; m.cat_productos[c].forEach(([p,v]) => catProd[c][p]=(catProd[c][p]||0)+v); }
    });
    const segCat = {}; ms.forEach(m => { for (const s in m.seg_cat) segCat[s] = sumar([segCat[s]||{}, m.seg_cat[s]]); });
    return {
      ms, n: ms.length, sinCompras: ms.filter(m=>!m.con_compras).length,
      bruto: num('bruto'), notas: num('notas'), neta: num('neta'), envios: num('envios'), apoyo: num('apoyo'), meta: num('venta_meta'),
      compras: num('compras_total'), gastos: num('gastos_total'),
      fp: sumar(ms.map(m=>m.formas_pago)), sfp: sumar(ms.map(m=>m.salidas_fp)),
      cat: sumar(ms.map(m=>m.categorias)), seg: sumar(ms.map(m=>m.segmentos)), canal: sumar(ms.map(m=>m.canales)),
      marcas: sumar(ms.map(m=>m.marcas)), cmarcas: sumar(ms.map(m=>m.compras_grupo)), gastosC: sumar(ms.map(m=>m.gastos)),
      prov: listas('proveedores'), cred: listas('credito_clientes'), catGrupos, catProd, segCat,
      cubo: (()=>{ const c={}; ms.forEach(m=>m.cubo.forEach(([a,b,k,v])=>{ const key=a+'|'+b+'|'+k; c[key]=(c[key]||0)+v; })); return Object.entries(c).map(([k,v])=>[...k.split('|'),v]); })()
    };
  }
  const ordenar = o => Object.entries(o).filter(([,v]) => Math.abs(v) >= 1).sort((a,b)=>b[1]-a[1]);

  /* ---------- SVG base ---------- */
  const NS='http://www.w3.org/2000/svg';
  function el(tag, attrs, parent){ const e=document.createElementNS(NS,tag); for(const k in attrs) e.setAttribute(k,attrs[k]); if(parent) parent.appendChild(e); return e; }
  function lienzo(id){
    const c=document.getElementById(id); c.innerHTML='';
    const w=c.clientWidth, h=c.clientHeight;
    const svg=el('svg',{viewBox:`0 0 ${w} ${h}`,width:w,height:h},c);
    const tip=document.createElement('div'); tip.className='tip'; c.appendChild(tip);
    const fs=parseFloat(getComputedStyle(document.documentElement).fontSize);
    return {c,svg,w,h,tip,fs};
  }
  function conTip(nodo, L, html, alClic){
    const mover=e=>{const r=L.c.getBoundingClientRect(); const x=(e.touches?e.touches[0].clientX:e.clientX)-r.left, y=(e.touches?e.touches[0].clientY:e.clientY)-r.top;
      L.tip.innerHTML=html; L.tip.style.opacity=1;
      const tw=L.tip.offsetWidth; L.tip.style.left=Math.max(0,Math.min(L.w-tw,x-tw/2))+'px'; L.tip.style.top=Math.max(0,y-L.tip.offsetHeight-10)+'px';};
    nodo.addEventListener('mousemove',mover); nodo.addEventListener('touchstart',mover,{passive:true});
    nodo.addEventListener('mouseleave',()=>L.tip.style.opacity=0);
    nodo.style.cursor='pointer';
    if (alClic) nodo.addEventListener('click', alClic);
  }
  function txt(svg, x, y, s, o){ const t=el('text',Object.assign({x,y,'font-size':12,fill:'#1b2a35'},o||{}),svg); t.textContent=s; return t; }

  /* Barras horizontales genéricas */
  function barrasH(id, datos, o){
    o = o || {};
    const L=lienzo(id); const {svg,w,h,fs}=L;
    if (!datos.length){ txt(svg, w/2, h/2, 'Sin datos', {'text-anchor':'middle','font-size':fs*.85,fill:'#8a98a3'}); return; }
    const fmt = o.fmt || (([,v]) => corto(v));
    const n=datos.length, gap=fs*.3;
    const lw=Math.min(w*.45, fs*(o.lw||11));
    const vw=Math.max(fs*4.4, Math.max(...datos.map(d=>fmt(d).length))*fs*.48+fs*.6);
    const bh=Math.min(fs*2.6,Math.max(fs*.95,(h-gap*(n-1))/n));
    const y0=Math.max(0,(h-(n*bh+(n-1)*gap))/2);
    const max=Math.max(...datos.map(d=>Math.max(0,d[1])))||1;
    datos.forEach((d,i)=>{
      const [nom,v]=d, y=y0+i*(bh+gap);
      const maxc=Math.floor((lw-fs*.5)/(fs*.78*.55));
      txt(svg, 0, y+bh/2+fs*.32, nom.length>maxc ? nom.slice(0,Math.max(4,maxc-1))+'…' : nom, {'font-size':fs*.78, 'font-weight': o.activo===nom?700:400});
      const bw=Math.max(2,(w-lw-vw)*Math.max(0,v)/max);
      const col = o.color ? o.color(d,i) : (i===0?'#0b4f7a':COLORES[i%2===0?0:2]);
      const r=el('rect',{x:lw,y:y+bh*.14,width:bw,height:bh*.72,rx:4,fill:col,opacity:(o.activo && o.activo!==nom)?.35:1},svg);
      conTip(r,L,o.tip?o.tip(d):`<b>${esc(nom)}</b><br>${pesos(v)}`, o.clic ? ()=>o.clic(d) : null);
      txt(svg, lw+bw+fs*.4, y+bh/2+fs*.32, fmt(d), {'font-size':fs*.78,'font-weight':700});
    });
  }

  /* ---------- Gráficos ---------- */
  function gMeses(){
    const L=lienzo('g-meses'); const {svg,w,h,fs}=L;
    const m={l:fs*3.8,r:fs*3.2,t:fs*1.8,b:fs*2.2};
    const iw=w-m.l-m.r, ih=h-m.t-m.b, ms=D.meses, n=ms.length, bw=iw/n;
    const max=Math.max(D.meta*1.08, ...ms.map(x=>x.venta_meta))*1.05;
    const Y=v=>m.t+ih-ih*v/max;
    for(let i=0;i<=4;i++){ const v=max*i/4; el('line',{x1:m.l,x2:w-m.r,y1:Y(v),y2:Y(v),stroke:'#eef1f4'},svg);
      txt(svg,m.l-fs*.4,Y(v)+fs*.3,corto(v).replace(' M','M'),{'text-anchor':'end','font-size':fs*.7,fill:'#8a98a3'}); }
    [[1,'100 %','#0b4f7a','0'],[.9,'90 %','#9aa7b1','5 4'],[.8,'80 %','#9aa7b1','5 4']].forEach(([f,l,c,da])=>{
      el('line',{x1:m.l,x2:w-m.r,y1:Y(D.meta*f),y2:Y(D.meta*f),stroke:c,'stroke-width':f===1?2:1.2,'stroke-dasharray':da},svg);
      txt(svg,w-m.r+fs*.4,Y(D.meta*f)+fs*.3,l,{'font-size':fs*.72,fill:c,'font-weight':700});
    });
    ms.forEach((x,i)=>{
      const r=x.venta_meta/D.meta, cx=m.l+i*bw, bh=ih*x.venta_meta/max, sel=P!=='acum'&&enPeriodo(x.mes);
      const rect=el('rect',{x:cx+bw*.2,y:Y(x.venta_meta),width:bw*.6,height:bh,rx:6,fill:NIV[nivel(r)],opacity:(P==='acum'||sel)?1:.4,stroke:sel?'#1b2a35':'none','stroke-width':2},svg);
      conTip(rect,L,`<b>${cap(nomMes(x.mes))}</b><br>Venta para la meta ${pesos(x.venta_meta)}<br>${pct(x.venta_meta,D.meta)} de la meta`, ()=>elegir(P===x.mes?'acum':x.mes));
      txt(svg,cx+bw/2,Y(x.venta_meta)-fs*.45,pct(x.venta_meta,D.meta).replace(' %',bw>fs*5?' %':'%'),{'text-anchor':'middle','font-size':bw>fs*5?fs*.82:fs*.68,'font-weight':700,fill:'#1b2a35'});
      if(bw>fs*5) txt(svg,cx+bw/2,Y(x.venta_meta)+fs*1.25,corto(x.venta_meta),{'text-anchor':'middle','font-size':fs*.72,fill:'#fff','font-weight':600});
      txt(svg,cx+bw/2,h-fs*.6,cap(corMes(x.mes)),{'text-anchor':'middle','font-size':fs*.8,fill:'#5b6b77'});
    });
  }

  function gFormasPago(A){
    const items=ordenar(A.fp); const orden=['Crédito']; items.sort((a,b)=>(orden.includes(b[0])-orden.includes(a[0]))||b[1]-a[1]);
    const tot=items.reduce((s,d)=>s+d[1],0), cr=A.fp['Crédito']||0;
    dona('g-fp', items, {col:(n,i)=>n==='Crédito'?'#f0a35e':null, centro:pct(cr,tot), centroColor:'#c2700c', centroSub:'a crédito',
      corto:n=>n.replace('Financieras (Addi, Sistecrédito, Vanti)','Financieras').replace('Anticipos aplicados','Anticipos').replace('Transferencia ','Transf. ')});
  }
  function gProveedores(A){
    const top=A.prov.slice(0,7); const resto=A.compras-top.reduce((s,d)=>s+d[1],0);
    const tc=t=>t.toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase()).replace(/\bC I\b/,'C.I.');
    const items=[...top.map(([n,v])=>[tc(n.replace(/ S\.?A\.?S\.?$| LTDA$| S\.A\.?$/i,'').replace(/\s+/g,' ').trim()),v]), ...(resto>1?[['Otros proveedores',resto]]:[])];
    dona('g-prov', items, {col:(n)=>n==='Otros proveedores'?'#c9d3da':null, centro:corto(A.compras), centroColor:'#0b4f7a', centroSub:'compras sin IVA', corto:n=>n.length>22?n.slice(0,21)+'…':n});
  }
  function dona(id, items, o){
    const L=lienzo(id); const {svg,w,h,fs}=L;
    const tot=items.reduce((s,d)=>s+d[1],0);
    if (!items.length || !tot){ txt(svg, w/2, h/2, 'Sin datos para este periodo', {'text-anchor':'middle','font-size':fs*.85,fill:'#8a98a3'}); return; }
    const PAL=['#0679b0','#36a3d6','#0b4f7a','#a9b81f','#7fc4e6','#d3dd73','#5b6b77','#b9c6cf'];
    let j=0; const cols=items.map(([n])=>{ const c=o.col&&o.col(n); return c||PAL[(j++)%PAL.length]; });
    const col=(n,i)=>cols[i];
    const legH=Math.ceil(items.length/2)*fs*1.35+fs*1.3; const R=Math.max(fs*3,Math.min((h-legH-fs*.6)/2,w*.3)), cx=w/2, cy=R+fs*.3, r0=R*.62;
    let a=-Math.PI/2;
    items.forEach(([n,v],i)=>{
      const ang=2*Math.PI*v/tot, a2=a+ang, big=ang>Math.PI?1:0;
      const p=(r,t)=>[cx+r*Math.cos(t), cy+r*Math.sin(t)];
      const [x1,y1]=p(R,a),[x2,y2]=p(R,a2),[x3,y3]=p(r0,a2),[x4,y4]=p(r0,a);
      const path=el('path',{d:`M${x1},${y1}A${R},${R} 0 ${big} 1 ${x2},${y2}L${x3},${y3}A${r0},${r0} 0 ${big} 0 ${x4},${y4}Z`,fill:col(n,i),stroke:'#fff','stroke-width':2},svg);
      conTip(path,L,`<b>${esc(n)}</b><br>${pesos(v)} · ${pct(v,tot)}`);
      a=a2;
    });
    txt(svg,cx,cy-fs*.05,o.centro,{'text-anchor':'middle','font-size':Math.min(fs*1.3, r0*3/Math.max(4,o.centro.length)),'font-weight':700,fill:o.centroColor});
    txt(svg,cx,cy+fs*1.05,o.centroSub,{'text-anchor':'middle','font-size':fs*.75,fill:'#8a98a3'});
    const y0=cy+R+fs*1.0, colw=w/2, filas=Math.ceil(items.length/2);
    items.forEach(([n,v],i)=>{
      const c=Math.floor(i/filas), f=i%filas, x=c*colw+fs*.2, y=y0+f*fs*1.35;
      el('rect',{x,y,width:fs*.7,height:fs*.7,rx:2,fill:col(n,i)},svg);
      txt(svg,x+fs*1,y+fs*.62,`${o.corto(n)}  ${pct(v,tot)}`,{'font-size':fs*.72});
    });
  }

  function gFlujo(){
    const L=lienzo('g-flujo'); const {svg,w,h,fs}=L;
    /* Entradas (cobros con IVA): contado y a crédito. Salidas (compras y gastos con IVA) en tres partes:
       contado real (transferencias, tarjeta, efectivo y sin forma de pago), otras cuentas por pagar y crédito con proveedores. */
    const ley=[['#0679b0','Entradas de contado'],['#7fc4e6','Ventas a crédito (por cobrar)'],
      ['#7d8a12','Salidas de contado'],['#a9b81f','Otras cuentas por pagar'],['#d3dd73','Compras a crédito con proveedores']];
    const cols=w<fs*48?2:(w<fs*75?3:5), filasLey=Math.ceil(ley.length/cols);
    const m={l:fs*3.8,r:fs*.6,t:fs*(1+filasLey*1.3),b:fs*2.2};
    const iw=w-m.l-m.r, ih=h-m.t-m.b, ms=D.meses, n=ms.length, gw=iw/n;
    const filas=ms.map(x=>{
      const fp=x.formas_pago, cred=fp['Crédito']||0;
      const contado=Object.entries(fp).filter(([k])=>k!=='Crédito'&&k!=='Anticipos aplicados').reduce((s,[,v])=>s+v,0);
      const sf=x.salidas_fp||{}, sco=sf['Contado']||0, sot=sf['Otras cuentas por pagar']||0, scp=sf['Crédito proveedores']||0;
      return {mes:x.mes, contado, cred, sco, sot, scp};
    });
    const max=Math.max(1,...filas.map(f=>Math.max(f.contado+f.cred,f.sco+f.sot+f.scp)))*1.08;
    const Y=v=>m.t+ih-ih*v/max;
    for(let i=0;i<=4;i++){ const v=max*i/4; el('line',{x1:m.l,x2:w-m.r,y1:Y(v),y2:Y(v),stroke:'#eef1f4'},svg);
      txt(svg,m.l-fs*.4,Y(v)+fs*.3,corto(v).replace(' M','M'),{'text-anchor':'end','font-size':fs*.7,fill:'#8a98a3'}); }
    const cw=(w-fs*.2)/cols; ley.forEach(([c,t],i)=>{ const lx=fs*.2+(i%cols)*cw, ly=fs*.2+Math.floor(i/cols)*fs*1.3; el('rect',{x:lx,y:ly,width:fs*.7,height:fs*.7,rx:2,fill:c},svg); txt(svg,lx+fs*.95,ly+fs*.62,cols<5?t.replace(' (por cobrar)','').replace(' con proveedores',''):t,{'font-size':fs*.7,fill:'#5b6b77'}); });
    filas.forEach((f,i)=>{
      const x0=m.l+i*gw, bw=gw*.3, sel=P!=='acum'&&enPeriodo(f.mes), op=(P==='acum'||sel)?1:.35;
      const mesT=`<b>${cap(nomMes(f.mes))}</b><br>`;
      /* barra apilada: partes [valor, color, tooltip] de abajo hacia arriba */
      const barra=(x,partes)=>{ let base=0;
        partes.forEach(([v,c,t])=>{ const r=el('rect',{x,y:Y(base+v),width:bw,height:ih*v/max,fill:c,opacity:op},svg);
          conTip(r,L,t,()=>elegir(P===f.mes?'acum':f.mes)); base+=v; }); };
      barra(x0+gw*.17,[[f.contado,'#0679b0',`${mesT}Entradas de contado ${pesos(f.contado)}`],[f.cred,'#7fc4e6',`${mesT}Ventas a crédito ${pesos(f.cred)}`]]);
      const totS=f.sco+f.sot+f.scp, pieS=`<br><small>Salidas del mes ${pesos(totS)}</small>`;
      barra(x0+gw*.53,[[f.sco,'#7d8a12',`${mesT}Salidas de contado ${pesos(f.sco)}<br><small>transferencias, tarjeta, efectivo y sin forma de pago</small>${pieS}`],
        [f.sot,'#a9b81f',`${mesT}Otras cuentas por pagar ${pesos(f.sot)}<br><small>sobre todo gastos</small>${pieS}`],
        [f.scp,'#d3dd73',`${mesT}Compras a crédito con proveedores ${pesos(f.scp)}${pieS}`]]);
      txt(svg,x0+gw/2,h-fs*.6,cap(corMes(f.mes)),{'text-anchor':'middle','font-size':fs*.8,fill:'#5b6b77','font-weight':sel?700:400});
    });
  }

  function gMarcas(A){
    const L=lienzo('g-marcas'); const {svg,w,h,fs}=L;
    const nombres=[...new Set([...Object.keys(A.marcas),...Object.keys(A.cmarcas)])].filter(n=>!['Servicios y otros','Sin grupo','Envíos'].includes(n));
    if (!nombres.length){ txt(svg, w/2, h/2, 'Sin datos para este periodo', {'text-anchor':'middle','font-size':fs*.85,fill:'#8a98a3'}); return; }
    const datos=nombres.map(n=>[n,A.marcas[n]||0,A.cmarcas[n]||0]).sort((a,b)=>(b[1]+b[2])-(a[1]+a[2])).slice(0,10);
    const n=datos.length, lw=Math.min(w*.3,fs*9), vw=fs*4.4, gap=fs*.45;
    const bh=Math.min(fs*2.6,(h-gap*(n-1))/n), max=Math.max(...datos.map(d=>Math.max(d[1],d[2])))||1;
    const y0=Math.max(0,(h-(n*bh+(n-1)*gap))/2);
    datos.forEach(([nom,v,c],i)=>{
      const y=y0+i*(bh+gap);
      txt(svg,0,y+bh/2+fs*.3,nom.length>16?nom.slice(0,15)+'…':nom,{'font-size':fs*.78});
      const b1=Math.max(2,(w-lw-vw)*v/max), b2=Math.max(2,(w-lw-vw)*c/max);
      const r1=el('rect',{x:lw,y:y+bh*.06,width:b1,height:bh*.42,rx:3,fill:'#0679b0'},svg);
      const r2=el('rect',{x:lw,y:y+bh*.52,width:b2,height:bh*.42,rx:3,fill:'#a9b81f'},svg);
      const t=`<b>${esc(nom)}</b><br>Ventas ${pesos(v)}<br>Compras ${pesos(c)}${v?`<br>Compras / ventas ${pct(c,v)}`:''}`;
      conTip(r1,L,t); conTip(r2,L,t);
      txt(svg,lw+b1+fs*.3,y+bh*.06+bh*.42-fs*.08,corto(v),{'font-size':fs*.68,'font-weight':700});
      txt(svg,lw+b2+fs*.3,y+bh*.52+bh*.42-fs*.08,corto(c),{'font-size':fs*.68,fill:'#6f7c0e','font-weight':700});
    });
  }

  const sumaCubo=(A,f,idx)=>{ const o={}; A.cubo.forEach(r=>{ if(f(r)) o[r[idx]]=(o[r[idx]]||0)+r[3]; }); return o; };
  function gSeg(A){
    const base=sumaCubo(A,r=>!CANAL||r[0]===CANAL,1);
    const tot=Object.values(base).reduce((a,b)=>a+b,0);
    const datos=ordenar(base);
    const sub=document.getElementById('sub-seg');
    sub.innerHTML = CANAL ? `<span class="filtro-activo" id="quitar-canal">Origen: ${esc(CANAL)} ×</span>` : 'clic para filtrar categorías';
    if (CANAL) document.getElementById('quitar-canal').onclick=()=>{ CANAL=null; SEG=null; gCanal(A); gSeg(A); gCat(A); };
    barrasH('g-seg', datos, {activo:SEG, lw:10, fmt:([,v])=>corto(v)+' · '+pct(v,tot),
      tip:([n,v])=>`<b>${esc(n)}</b><br>${pesos(v)}<br>Clic para ver sus categorías`,
      clic:([n])=>{ SEG = SEG===n ? null : n; gSeg(A); gCat(A); }});
  }
  function gCat(A){
    const base = sumaCubo(A,r=>(!CANAL||r[0]===CANAL)&&(!SEG||r[1]===SEG),2);
    const datos=ordenar(base).filter(([k])=>!['Envíos','Apoyo publicitario'].includes(k));
    const sub=document.getElementById('sub-cat');
    sub.innerHTML = SEG||CANAL ? `<span class="filtro-activo" id="quitar-seg">${esc([CANAL,SEG].filter(Boolean).join(' · '))} ×</span>` : 'clic para ver qué hay adentro';
    if (SEG||CANAL) document.getElementById('quitar-seg').onclick=()=>{ SEG=null; CANAL=null; gCanal(A); gSeg(A); gCat(A); };
    barrasH('g-cat', datos, {lw:11, tip:([n,v])=>`<b>${esc(n)}</b><br>${pesos(v)}<br>Clic para ver el detalle`, clic:([n])=>detalleCategoria(A,n)});
  }
  function gCanal(A){
    const datos=ordenar(sumaCubo(A,()=>true,0));
    barrasH('g-canal', datos, {lw:11, activo:CANAL, color:([n],i)=>n.startsWith('Código anterior')||n.startsWith('Sin dato')?'#b9c6cf':(i%2?'#36a3d6':'#0679b0'),
      fmt:([,v])=>corto(v), tip:([n,v])=>`<b>${esc(n)}</b><br>${pesos(v)}<br>Clic para ver sus segmentos`,
      clic:([n])=>{ CANAL = CANAL===n ? null : n; SEG=null; gCanal(A); gSeg(A); gCat(A); }});
  }
  function gGastos(A){
    barrasH('g-gastos', ordenar(A.gastosC), {lw:12, color:(d,i)=>i===0?'#5b6b77':(i%2?'#b9c6cf':'#8a98a3')});
  }
  function listas(A){
    const li=(arr)=>arr.slice(0,8).map(([n,v],i)=>`<li><span class="n">${i+1}</span><span class="nom">${esc(n)}</span><span class="v">${corto(v)}</span></li>`).join('');
    document.getElementById('l-cred').innerHTML=A.cred.length ? li(A.cred) : '<li><span class="nom" style="color:#8a98a3">Sin ventas a crédito en este periodo</span></li>';
  }

  /* ---------- Detalle de categoría ---------- */
  function detalleCategoria(A, cat){
    const grupos=ordenar(A.catGrupos[cat]||{});
    const prods=Object.entries(A.catProd[cat]||{}).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const tot=A.cat[cat]||0;
    document.getElementById('det-titulo').textContent=cat;
    document.getElementById('det-cuerpo').innerHTML=`
      <h4>Venta neta sin IVA · ${etiquetaPeriodo()}</h4><div class="tot">${pesos(tot)}</div>
      <h4>Grupos de inventario de Siigo</h4>
      <ul class="lista">${grupos.map(([g,v],i)=>`<li><span class="n">${i+1}</span><span class="nom">${esc(g)}</span><span class="v">${corto(v)} <small style="color:#8a98a3;font-weight:500">${pct(v,tot)}</small></span></li>`).join('')}</ul>
      <h4>Productos más vendidos</h4>
      <ul class="lista">${prods.map(([p,v],i)=>`<li><span class="n">${i+1}</span><span class="nom">${esc(p)}</span><span class="v">${corto(v)}</span></li>`).join('')}</ul>
      <p class="nota">Los productos se muestran con su venta antes de notas crédito.</p>`;
    document.getElementById('detalle').classList.add('on'); document.getElementById('velo').classList.add('on');
  }
  function cerrarDetalle(){ document.getElementById('detalle').classList.remove('on'); document.getElementById('velo').classList.remove('on'); }
  document.getElementById('det-cerrar').onclick=cerrarDetalle; document.getElementById('velo').onclick=cerrarDetalle;
  const alTecla=e=>{ if(e.key==='Escape') cerrarDetalle(); };
  document.addEventListener('keydown',alTecla);

  /* ---------- KPIs ---------- */
  function etiquetaPeriodo(){
    const ms=mesesDe(P), anio=D.meses.at(-1).mes.slice(0,4);
    if (ms.length===1) return `${nomMes(ms[0])} ${ms[0].slice(0,4)}`;
    const rango=`${corMes(ms[0]).toLowerCase()}–${corMes(ms.at(-1)).toLowerCase()} ${anio}`;
    return P==='acum' ? `acumulado ${rango}` : `trimestre ${P.slice(1)} · ${rango}`;
  }
  function kpis(A){
    const metaP=D.meta*A.n, r=A.meta/metaP;
    const totFp=Object.values(A.fp).reduce((s,v)=>s+v,0), cr=A.fp['Crédito']||0;
    const k=[
      {et:'Venta para la meta', val:pct(A.meta,metaP), cls:nivel(r), sub:`<b>${corto(A.meta)}</b> de ${corto(metaP)}${A.n>1?` (${A.n} meses)`:''}`},
      {et:'Venta neta sin IVA', val:corto(A.neta), sub:`Facturado ${corto(A.bruto)} − notas crédito ${corto(A.notas)}`},
      {et:'Notas crédito', val:corto(A.notas), sub:`${pct(A.notas,A.bruto)} de lo facturado`},
      A.compras ? {et:'Compras de mercancía', val:corto(A.compras), sub:`${pct(A.compras,A.neta)} de la venta neta · sin IVA${A.sinCompras?` · ${A.sinCompras} ${A.sinCompras>1?'meses':'mes'} sin datos`:''}`}
                : {et:'Compras de mercancía', val:'–', sub:'sin datos de compras para este periodo'},
      A.gastos ? {et:'Gastos', val:corto(A.gastos), sub:`${pct(A.gastos,A.neta)} de la venta neta${A.sinCompras?` · ${A.sinCompras} ${A.sinCompras>1?'meses':'mes'} sin datos`:''}`}
               : {et:'Gastos', val:'–', sub:'sin datos de gastos para este periodo'},
      {et:'Ventas a crédito', val:pct(cr,totFp), cls: cr/totFp>.4?'ambar':'', sub:`<b>${corto(cr)}</b> con IVA por cobrar`},
    ];
    document.getElementById('kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="et">${x.et}</div><div class="val ${x.cls||''}">${x.val}</div><div class="sub">${x.sub}</div></div>`).join('');
  }

  /* ---------- Periodos ---------- */
  function botones(){
    const anio=D.meses.at(-1).mes.slice(0,4);
    const tris=[...new Set(D.meses.map(m=>trimestre(m.mes)))];
    const grupo=(et,arr)=>`<span class="grupo-per"><small>${et}</small>${arr.map(([v,t,ti])=>`<button data-p="${esc(v)}" class="${P===v?'on':''}" ${ti?`title="${esc(ti)}"`:''}>${esc(t)}</button>`).join('')}</span>`;
    const nav=document.getElementById('periodos');
    nav.innerHTML=grupo('Año',[['acum',`${anio} acumulado`]])
      + grupo('Trimestre',tris.map(t=>{ const ms=mesesDe(t); return [t,t,ms.length<3?`Solo ${ms.map(nomMes).join(' y ')}`:'']; }))
      + grupo('Mes',D.meses.map(m=>[m.mes,cap(nomMes(m.mes))]));
    nav.querySelectorAll('button').forEach(x=>x.onclick=()=>elegir(x.dataset.p));
  }
  function elegir(p){ P=p; SEG=null; CANAL=null; dibujar(); }

  function dibujar(){
    const A=periodo();
    botones();
    document.getElementById('subtitulo').textContent=`Koratti · ${etiquetaPeriodo()} · datos de Siigo`;
    kpis(A); gMeses(); gFormasPago(A); gFlujo(); gMarcas(A); gCanal(A); gSeg(A); gCat(A); gGastos(A); gProveedores(A); listas(A);
  }
  document.getElementById('pie').textContent='Venta sin IVA de Siigo menos notas crédito, restadas en el mes de la nota. La meta excluye envíos y apoyo publicitario. Categorías según el catálogo de Koratti en Supabase. Compras, gastos y documentos soporte de Siigo.';


  let tm;
  const alRedimensionar = () => { clearTimeout(tm); tm = setTimeout(dibujar, 150); };
  window.addEventListener('resize', alRedimensionar);
  dibujar();
  return () => { clearTimeout(tm); window.removeEventListener('resize', alRedimensionar); document.removeEventListener('keydown', alTecla); };
}
