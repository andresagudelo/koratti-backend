/* eslint-disable */
// @ts-nocheck -- código de dibujo portado del prototipo HTML (sin tipos internos). La entrada sí
// está tipada: montarVentas recibe DatosVentas y quien la llama lo verifica.
// Dibujo del tablero de ventas, portado del prototipo ventas/index.html (especificación v1.0, sección 4).
// Se mantiene casi igual al prototipo para conservar el diseño aprobado por Koratti.
//
// SEGURIDAD: todo texto que venga de los datos (ítems, marcas, vendedores…) y se meta en innerHTML
// o en un tooltip debe pasar por esc(). Con textContent no hace falta.
import type { DatosVentas } from "@/lib/tablero-ventas";
import { esc } from "./esc";

export function montarVentas(D: DatosVentas): () => void {
  /* ---------- Formatos ---------- */
  const nf = new Intl.NumberFormat('es-CO');
  const pesos = v => '$' + nf.format(Math.round(v));
  function corto(v){
    const a = Math.abs(v);
    if (a >= 1e9) return '$' + (v/1e9).toLocaleString('es-CO',{maximumFractionDigits:2}) + ' mil M';
    if (a >= 1e6) return '$' + (v/1e6).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' M';
    if (a >= 1e3) return '$' + Math.round(v/1e3).toLocaleString('es-CO') + ' mil';
    return '$' + nf.format(Math.round(v));
  }
  const pct = (a,b) => (100*a/b).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' %';
  function titulo(s){
    return s.toLowerCase().replace(/(^|\s)\S/g, t => t.toUpperCase()).replace(/\bDe\b/g,'de').replace(/\bY\b/g,'y');
  }
  const DIAS = ['','lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
  const DIAS_C = ['','Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  function fechaLarga(iso){ const d = new Date(iso+'T12:00:00'); return DIAS[(d.getDay()+6)%7+1] + ' ' + d.getDate(); }
  const COLORES = ['#0679b0','#a9b81f','#36a3d6','#0b4f7a','#d3dd73','#7fc4e6','#5b6b77','#b9c6cf','#e3e8ec','#f0a35e','#c9d3da'];

  /* ---------- Derivados ---------- */
  const K = D.kpi, M = D.meta;
  const mesNombre = MESES[+D.mes.slice(5,7)-1];
  const ticket = K.sin_iva / K.facturas;
  const promDia = K.sin_iva / M.dias_transcurridos;
  const ritmoNecesario = M.meta / M.dias_habiles;
  const avance = K.sin_iva / M.meta;
  const NIV = {rojo:'#d9534f', ambar:'#f0a35e', verde:'#8fb31f'};
  const nivelColor = r => r < .8 ? 'rojo' : r < .9 ? 'ambar' : 'verde';
  /* días hábiles del mes (lunes a sábado, sin festivos) */
  const ultimoDiaMes = new Date(D.mes_fin+'T12:00:00').getDate();
  const HABILES = []; for(let dd=1; dd<=ultimoDiaMes; dd++){ const f=new Date(D.mes+'-'+String(dd).padStart(2,'0')+'T12:00:00'); if(f.getDay()!==0 && !M.festivos.includes(dd)) HABILES.push(dd); }
  const ultimoDato = new Date(D.dias[D.dias.length-1].fecha+'T12:00:00').getDate();
  const habilesHastaHoy = M.mes_cerrado ? HABILES.length : HABILES.filter(x=>x<=ultimoDato).length;
  const esperado = M.meta * habilesHastaHoy / HABILES.length;
  const vsRitmo = K.sin_iva / esperado - 1;
  const signo = v => (v>=0?'+':'−') + Math.abs(100*v).toLocaleString('es-CO',{maximumFractionDigits:1}) + ' %';
  const falta = Math.max(0, M.meta - K.sin_iva);
  const semana = D.semana.map(s=>({...s, prom: s.venta/s.dias}));
  const semOrd = [...semana].sort((a,b)=>b.prom-a.prom);
  const mejorDia = [...D.dias].sort((a,b)=>b.venta-a.venta)[0];

  document.getElementById('subtitulo').textContent = `Koratti · ${nf.format(K.facturas)} facturas de venta · ${M.mes_cerrado ? 'mes cerrado' : `día ${M.dias_transcurridos} de ${M.dias_habiles} hábiles`}`;
  document.getElementById('pie').textContent = `Venta sin IVA de Siigo menos notas crédito, restadas en el mes de la nota. No incluye envíos ni apoyo publicitario. Marcas según grupos de inventario de Siigo.`;

  /* ---------- Meta ---------- */
  (function(){
    const nivel = [...M.niveles].reverse().find(n => avance >= n);
    const tope = Math.max(1.05, avance + .03);
    const marcas = M.niveles.map(n => `<i class="marca ${avance>=n?'ok':''}" style="left:${100*n/tope}%"><b>${Math.round(n*100)} %</b><small>${corto(M.meta*n)}</small></i>`).join('');
    const estado = avance >= 1 ? `<b class="ok">Meta cumplida</b> · ${corto(K.sin_iva - M.meta)} por encima`
      : M.mes_cerrado ? `Faltaron <b>${corto(falta)}</b> para el 100 %`
      : `Faltan <b>${corto(falta)}</b> · ${corto(falta/Math.max(1,M.dias_habiles-M.dias_transcurridos))} por día`;
    document.getElementById('meta').innerHTML = `
      <div class="et">Meta de ${mesNombre} · ${corto(M.meta)}</div>
      <div class="meta-fila">
        <div class="val" style="color:${NIV[nivelColor(avance)]}">${pct(K.sin_iva, M.meta)}</div>
        <div class="meta-txt">Venta del mes <b>${corto(K.sin_iva)}</b>${K.notas?`<br><small>Facturado ${corto(K.bruto)} − notas crédito ${corto(K.notas)} − envíos y apoyo ${corto(K.envios_excl+K.apoyo_excl)}</small>`:''}<br>${estado}${nivel ? `<br><span class="nivel">Nivel ${Math.round(nivel*100)} % alcanzado</span>` : ''}</div>
      </div>
      <div class="barra"><div class="relleno" style="width:${Math.min(100,100*avance/tope)}%;background:${NIV[nivelColor(avance)]}"></div>${marcas}</div>`;
  })();

  /* ---------- KPIs ---------- */
  const kpis = [
    ['Frente al ritmo', `<span style="color:${NIV[nivelColor(1+vsRitmo)]}">${signo(vsRitmo)}</span>`, `${vsRitmo<0?'Por debajo':'Por encima'} de lo que se debía llevar ${M.mes_cerrado?'al cierre':'a hoy'} (${corto(esperado)})`],
    ['Venta promedio por día', corto(promDia), `Necesario para el 100 %: <b>${corto(ritmoNecesario)}</b>`],
    ['Ticket promedio', pesos(ticket), 'venta sin IVA por factura'],
    ['Envíos cobrados', corto(D.envios.venta), `${nf.format(D.envios.facturas)} facturas con envío`],
  ];
  document.getElementById('kpis').innerHTML = kpis.map(k=>`<div class="kpi"><div class="et">${k[0]}</div><div class="val">${k[1]}</div><div class="sub">${k[2]}</div></div>`).join('');
  document.getElementById('sub-avance').textContent = `acumulado sin IVA · promedio ${corto(promDia)}/día · necesario ${corto(ritmoNecesario)}/día` + (innerWidth < 700 ? ' · línea azul = vendido, punteada = ritmo para el 100 %' : '');

  /* ---------- Productos ---------- */
  document.getElementById('l-prod').innerHTML = D.productos.slice(0,10).map((p,i)=>
    `<li><span class="n">${i+1}</span><span class="nom">${esc(p.item)}<small>${esc(p.marca)} · ${nf.format(p.unidades)} und.</small></span><span class="v">${corto(p.venta)}</span></li>`).join('');

  /* ---------- Gráficos SVG ---------- */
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
  function conTip(nodo, L, html){
    const mover=e=>{const r=L.c.getBoundingClientRect(); const x=(e.touches?e.touches[0].clientX:e.clientX)-r.left, y=(e.touches?e.touches[0].clientY:e.clientY)-r.top;
      L.tip.innerHTML=html; L.tip.style.opacity=1;
      const tw=L.tip.offsetWidth; L.tip.style.left=Math.max(0,Math.min(L.w-tw,x-tw/2))+'px'; L.tip.style.top=Math.max(0,y-L.tip.offsetHeight-10)+'px';};
    nodo.addEventListener('mousemove',mover); nodo.addEventListener('touchstart',mover,{passive:true});
    nodo.addEventListener('mouseleave',()=>L.tip.style.opacity=0);
    nodo.style.cursor='pointer';
  }

  function barrasH(id, datos, etiqueta, valor, extra, fmt){
    fmt = fmt || (d=>corto(valor(d)));
    const L=lienzo(id); const {svg,w,h,fs}=L;
    const n=datos.length, gap=fs*.35;
    const lw=Math.min(w*.42, fs*11);
    const vw=Math.max(fs*4.6, Math.max(...datos.map(d=>fmt(d).length))*fs*.5+fs*.6);
    const bh=Math.min(fs*3.2,Math.max(fs*.9,(h-gap*(n-1))/n));
    const y0=Math.max(0,(h-(n*bh+(n-1)*gap))/2);
    const max=Math.max(...datos.map(valor));
    datos.forEach((d,i)=>{
      const y=y0+i*(bh+gap);
      const lab=etiqueta(d);
      const t=el('text',{x:0,y:y+bh/2+fs*.32,'font-size':fs*.78,fill:'#1b2a35'},svg);
      const maxc=Math.floor((lw-fs*.5)/(fs*.78*.56));
      t.textContent = lab.length>maxc ? lab.slice(0,Math.max(4,maxc-1))+'…' : lab;
      const bw=Math.max(2,(w-lw-vw)*valor(d)/max);
      const r=el('rect',{x:lw,y:y+bh*.12,width:bw,height:bh*.76,rx:4,fill:COLORES[i%2===0?0:2]},svg);
      if(i===0) r.setAttribute('fill','#0b4f7a');
      conTip(r,L,extra(d));
      el('text',{x:lw+bw+fs*.4,y:y+bh/2+fs*.32,'font-size':fs*.78,'font-weight':700,fill:'#1b2a35'},svg).textContent=fmt(d);
    });
  }

  function columnasSemana(){
    const L=lienzo('g-sem'); const {svg,w,h,fs}=L;
    const m={l:fs*.5,r:fs*.5,t:fs*1.6,b:fs*2};
    const iw=w-m.l-m.r, ih=h-m.t-m.b, n=semana.length, bw=iw/n;
    const max=Math.max(...semana.map(s=>s.prom));
    semana.forEach((s,i)=>{
      const bh=ih*s.prom/max, x=m.l+i*bw;
      /* sábado en lima, el mejor día en azul oscuro, el resto en azul */
      const r=el('rect',{x:x+bw*.2,y:m.t+ih-bh,width:bw*.6,height:bh,rx:6,fill:s.dow===6?'#d3dd73':(s===semOrd[0]?'#0b4f7a':'#0679b0')},svg);
      conTip(r,L,`<b>${titulo(DIAS[s.dow])}</b><br>Promedio ${pesos(s.prom)} · ${s.dias} días`);
      el('text',{x:x+bw/2,y:m.t+ih-bh-fs*.4,'text-anchor':'middle','font-size':fs*.78,'font-weight':700,fill:'#1b2a35'},svg).textContent=corto(s.prom);
      el('text',{x:x+bw/2,y:h-fs*.5,'text-anchor':'middle','font-size':fs*.78,fill:'#5b6b77'},svg).textContent=DIAS_C[s.dow];
    });
  }

  function ajustarLista(){
    const ul=document.getElementById('l-prod'); const lis=[...ul.children];
    lis.forEach(li=>li.style.display='');
    if(getComputedStyle(ul).overflow!=='hidden') return;
    const fondo=ul.getBoundingClientRect().bottom;
    lis.forEach(li=>{ if(li.getBoundingClientRect().bottom>fondo+1) li.style.display='none'; });
  }


  function graficoAvance(){
    const L=lienzo('g-avance'); const {svg,w,h,fs}=L;
    const m={l:fs*3.8,r:fs*5.2,t:fs*.8,b:fs*2};
    const iw=w-m.l-m.r, ih=h-m.t-m.b;
    const ultimoDia = new Date(D.mes_fin+'T12:00:00').getDate();
    const X = dia => m.l + iw*(dia-0.5)/ultimoDia;
    let acc=0; const pts=D.dias.map(d=>{acc+=d.venta; return {dia:new Date(d.fecha+'T12:00:00').getDate(), acc, d};});
    const max=Math.max(M.meta*1.08, acc*1.05);
    const Y = v => m.t + ih - ih*v/max;
    for(let i=0;i<=4;i++){ const v=max*i/4;
      el('line',{x1:m.l,x2:w-m.r,y1:Y(v),y2:Y(v),stroke:'#eef1f4'},svg);
      el('text',{x:m.l-fs*.4,y:Y(v)+fs*.3,'text-anchor':'end','font-size':fs*.72,fill:'#8a98a3'},svg).textContent=corto(v).replace(' M','M');
    }
    M.niveles.forEach(n=>{
      const y=Y(M.meta*n), ok=acc>=M.meta*n;
      el('line',{x1:m.l,x2:w-m.r,y1:y,y2:y,stroke:n===1?'#0b4f7a':'#9aa7b1','stroke-dasharray':n===1?'0':'5 4','stroke-width':n===1?2:1.2},svg);
      el('text',{x:w-m.r+fs*.4,y:y+fs*.3,'font-size':fs*.74,'font-weight':700,fill:ok?'#7d8a12':(n===1?'#0b4f7a':'#5b6b77')},svg).textContent=Math.round(n*100)+' %';
    });
    /* ritmo necesario: recta por días hábiles */
    const habiles=[]; for(let dd=1; dd<=ultimoDia; dd++){ const f=new Date(D.mes+'-'+String(dd).padStart(2,'0')+'T12:00:00'); if(f.getDay()!==0 && !M.festivos.includes(dd)) habiles.push(dd); }
    let p='M'+X(.5)+','+Y(0);
    habiles.forEach((dd,i)=>{ p+='L'+X(dd)+','+Y(M.meta*(i+1)/habiles.length); });
    el('path',{d:p,fill:'none',stroke:'#a9b81f','stroke-width':2,'stroke-dasharray':'6 5'},svg);
    /* barras diarias tenues */
    const maxD=Math.max(...D.dias.map(d=>d.venta)); const bw=iw/ultimoDia;
    D.dias.forEach(d=>{ const dd=new Date(d.fecha+'T12:00:00').getDate(); const bh=ih*.28*d.venta/maxD;
      const r=el('rect',{x:X(dd)-bw*.32,y:m.t+ih-bh,width:bw*.64,height:bh,rx:2,fill:'#cfe6f3'},svg);
      conTip(r,L,`<b>${titulo(fechaLarga(d.fecha))}</b><br>Venta del día ${pesos(d.venta)} · ${d.facturas} facturas`);
    });
    /* área acumulada */
    let area='M'+X(pts[0].dia)+','+Y(0); pts.forEach(q=>area+='L'+X(q.dia)+','+Y(q.acc)); area+='L'+X(pts[pts.length-1].dia)+','+Y(0)+'Z';
    el('path',{d:area,fill:'rgba(6,121,176,.12)'},svg);
    el('path',{d:'M'+pts.map(q=>X(q.dia)+','+Y(q.acc)).join('L'),fill:'none',stroke:'#0679b0','stroke-width':3,'stroke-linejoin':'round'},svg);
    pts.forEach(q=>{ const c=el('circle',{cx:X(q.dia),cy:Y(q.acc),r:Math.max(3,fs*.22),fill:'#fff',stroke:'#0679b0','stroke-width':2},svg);
      const esp=M.meta*HABILES.filter(x=>x<=q.dia).length/HABILES.length; conTip(c,L,`<b>${titulo(fechaLarga(q.d.fecha))}</b><br>Acumulado ${pesos(q.acc)} · ${pct(q.acc,M.meta)} de la meta<br>Frente al ritmo: ${signo(q.acc/esp-1)}`); });
    const u=pts[pts.length-1];
    el('text',{x:X(u.dia)-fs*.5,y:Y(u.acc)-fs*.7,'text-anchor':'end','font-size':fs*.9,'font-weight':700,fill:'#0b4f7a'},svg).textContent=corto(u.acc)+(w>fs*34?' · '+signo(vsRitmo)+' vs ritmo':'');
    for(let dd=1; dd<=ultimoDia; dd++){ if(bw>fs*1.6 || dd%2===1) el('text',{x:X(dd),y:h-m.b+fs*1.2,'text-anchor':'middle','font-size':fs*.68,fill:'#8a98a3'},svg).textContent=dd; }
    /* leyenda */
    if (w < fs*34) return;
    const ly=m.t+fs*.6;
    el('line',{x1:m.l+fs*.6,x2:m.l+fs*2,y1:ly,y2:ly,stroke:'#0679b0','stroke-width':3},svg);
    el('text',{x:m.l+fs*2.4,y:ly+fs*.3,'font-size':fs*.72,fill:'#5b6b77'},svg).textContent='Venta acumulada';
    el('line',{x1:m.l+fs*10,x2:m.l+fs*11.4,y1:ly,y2:ly,stroke:'#a9b81f','stroke-width':2,'stroke-dasharray':'6 5'},svg);
    el('text',{x:m.l+fs*11.8,y:ly+fs*.3,'font-size':fs*.72,fill:'#5b6b77'},svg).textContent='Ritmo para llegar al 100 %';
  }

  function graficoSemanas(){
    const L=lienzo('g-sprint'); const {svg,w,h,fs}=L;
    /* semanas de lunes a sábado */
    const sem=[]; HABILES.forEach(dd=>{ const f=new Date(D.mes+'-'+String(dd).padStart(2,'0')+'T12:00:00'); const lunes=dd-((f.getDay()+6)%7);
      let s=sem.find(x=>x.lunes===lunes); if(!s){ s={lunes,dias:[]}; sem.push(s);} s.dias.push(dd); });
    const ventaDia={}; D.dias.forEach(d=>ventaDia[new Date(d.fecha+'T12:00:00').getDate()]=d.venta);
    sem.forEach((s,i)=>{ s.n=i+1; s.meta=M.meta*s.dias.length/HABILES.length; s.venta=s.dias.reduce((a,dd)=>a+(ventaDia[dd]||0),0);
      s.cerrada = M.mes_cerrado || s.dias[s.dias.length-1] <= ultimoDato; s.r=s.venta/s.meta;
      s.futura = !M.mes_cerrado && s.dias[0] > ultimoDato; });
    const m={l:fs*.5,r:fs*.5,t:fs*2.4,b:fs*3.2};
    const iw=w-m.l-m.r, ih=h-m.t-m.b, n=sem.length, bw=iw/n;
    const max=Math.max(...sem.map(s=>Math.max(s.venta,s.meta)))*1.1;
    sem.forEach((s,i)=>{
      const x=m.l+i*bw, bh=ih*s.venta/max, yMeta=m.t+ih-ih*s.meta/max;
      /* cerrada: color del nivel · en curso: gris oscuro · por venir: gris claro y sin porcentaje */
      const col=s.futura?'#8a98a3':(s.cerrada?NIV[nivelColor(s.r)]:'#5b6b77');
      const estadoSem=s.futura?'por venir':(!s.cerrada?'en curso':(s.r>=1?'cumplida':'no cumplida'));
      const r=el('rect',{x:x+bw*.22,y:m.t+ih-bh,width:bw*.56,height:Math.max(1,bh),rx:6,fill:s.cerrada?col:'#b9c6cf'},svg);
      el('line',{x1:x+bw*.14,x2:x+bw*.86,y1:yMeta,y2:yMeta,stroke:'#1b2a35','stroke-width':2,'stroke-dasharray':'5 3'},svg);
      const d0=s.dias[0], d1=s.dias[s.dias.length-1];
      conTip(r,L,`<b>Semana ${s.n}</b> · ${d0} al ${d1}<br>Vendido ${pesos(s.venta)}<br>Meta de la semana ${pesos(s.meta)} (${s.dias.length} días hábiles)<br>${pct(s.venta,s.meta)} de la meta semanal`);
      el('text',{x:x+bw/2,y:Math.min(m.t+ih-bh,yMeta)-fs*.5,'text-anchor':'middle','font-size':fs*.95,'font-weight':700,fill:col},svg).textContent=s.futura?'—':pct(s.venta,s.meta);
      el('text',{x:x+bw/2,y:h-fs*1.75,'text-anchor':'middle','font-size':fs*.8,'font-weight':700,fill:'#1b2a35'},svg).textContent=bw<fs*7?`S${s.n}`:`Semana ${s.n}`;
      el('text',{x:x+bw/2,y:h-fs*.5,'text-anchor':'middle','font-size':fs*.7,fill:'#8a98a3'},svg).textContent=bw<fs*7?`${d0}–${d1}`:`${d0}–${d1} · ${estadoSem}`;
    });
    el('line',{x1:w-fs*11,x2:w-fs*9.6,y1:fs*.6,y2:fs*.6,stroke:'#1b2a35','stroke-width':2,'stroke-dasharray':'5 3'},svg);
    el('text',{x:w-fs*9.2,y:fs*.9,'font-size':fs*.72,fill:'#5b6b77'},svg).textContent='Meta de la semana';
  }

  function graficoVendedores(){
    const L=lienzo('g-vend'); const {svg,w,h,fs}=L;
    const MV=M.metas_vendedor||{}; const datos=D.vendedores;
    const n=datos.length, lw=Math.min(w*.3,fs*8.5), vw=fs*7.2, gap=fs*1.1;
    const fila=Math.min(fs*4.6,(h-gap*(n-1))/n), y0=Math.max(0,(h-(n*fila+(n-1)*gap))/2);
    const max=Math.max(...datos.map(d=>Math.max(d.venta, MV[d.vendedor]||0)))*1.02;
    const bw=w-lw-vw;
    datos.forEach((d,i)=>{
      const y=y0+i*(fila+gap), meta=MV[d.vendedor], r=meta?d.venta/meta:null;
      const col=meta?NIV[nivelColor(r)]:'#7fc4e6';
      const bh=fila*.42, by=y+fila*.18;
      el('text',{x:0,y:by+bh*.72,'font-size':fs*.85,'font-weight':600,fill:'#1b2a35'},svg).textContent=d.vendedor;
      if(meta){
        el('rect',{x:lw,y:by,width:bw*meta/max,height:bh,rx:5,fill:'#eef1f4'},svg);
        const mx=lw+bw*meta/max;
        el('line',{x1:mx,x2:mx,y1:by-fs*.35,y2:by+bh+fs*.35,stroke:'#1b2a35','stroke-width':2,'stroke-dasharray':'4 3'},svg);
      }
      const r1=el('rect',{x:lw,y:by,width:Math.max(3,bw*d.venta/max),height:bh,rx:5,fill:col},svg);
      conTip(r1,L,`<b>${esc(d.vendedor)}</b><br>Vendido ${pesos(d.venta)}${meta?`<br>Meta ${pesos(meta)} · ${pct(d.venta,meta)}<br>${d.venta>=meta?'Meta cumplida':(M.mes_cerrado?'Faltó ':'Falta ')+pesos(meta-d.venta)}`:'<br>Meta por definir'}<br>${d.facturas} facturas${d.incluye?'<br><small>Incluye: '+esc(d.incluye)+'</small>':''}`);
      el('text',{x:w-vw+fs*.6,y:by+bh*.72,'font-size':fs*1.05,'font-weight':700,fill:meta?col:'#5b6b77'},svg).textContent=meta?pct(d.venta,meta):'Sin meta';
      el('text',{x:lw,y:by+bh+fs*1.15,'font-size':fs*.72,fill:'#5b6b77'},svg).textContent = meta ? `${corto(d.venta)} de ${corto(meta)}` : `${corto(d.venta)} · ${/^e-?commerce$/i.test(d.vendedor)?'meta de e-commerce':'meta'} por definir`;
    });
  }

  function dibujar(){
    ajustarLista();
    graficoAvance();
    graficoVendedores();
    barrasH('g-marca', D.marcas, d=>d.marca, d=>d.venta, d=>`<b>${esc(d.marca)}</b><br>${pesos(d.venta)} · ${pct(d.venta,K.sin_iva)}${d.detalle?'<br><small>'+esc(d.detalle)+'</small>':'<br>'+nf.format(d.unidades)+' unidades'}`, d=>corto(d.venta)+' · '+pct(d.venta,K.sin_iva));
    graficoSemanas();
    columnasSemana();
  }


  let t;
  const alRedimensionar = () => { clearTimeout(t); t = setTimeout(dibujar, 120); };
  window.addEventListener('resize', alRedimensionar);
  dibujar();
  return () => { clearTimeout(t); window.removeEventListener('resize', alRedimensionar); };
}
