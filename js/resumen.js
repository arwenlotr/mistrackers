// Vistas "Semana" y "Mes".
import {LEVELS, MORNING, NIGHT, ENERGY, MOOD, DOW, MES} from "./config.js";
import {$, key, addDays, monday, status, get} from "./util.js";
import {api, configured} from "./api.js";

let weekStart = monday(new Date());
let monthD = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let rangeDocs = {}, rangeSeq = 0;

async function loadRange(a, b, render){
  rangeDocs = {}; render();
  if(!configured()) return;
  const seq = ++rangeSeq;
  try{ const docs = await api.range(a, b); if(seq===rangeSeq){ rangeDocs = docs; render(); } }
  catch(_){ status("No se pueden leer los días guardados ahora."); }
}
const colorLevel = v => { const l=LEVELS.find(x=>x.v===v); return l? l.c : "transparent"; };

function renderWeek(){
  const days = Array.from({length:7},(_,i)=>addDays(weekStart,i));
  $("#weekTitle").textContent = `${days[0].getDate()} ${MES[days[0].getMonth()].slice(0,3)} – ${days[6].getDate()} ${MES[days[6].getMonth()].slice(0,3)}`;
  const head = `<thead><tr><th></th>${days.map((d,i)=>`<th>${DOW[i]} ${d.getDate()}</th>`).join("")}</tr></thead>`;
  const cell = fill => `<span class="cell" style="background:${fill}"></span>`;
  const rows = [];
  rows.push(["☀ rutina mañana", d=>cell(colorLevel(get(d,"morning.level")))]);
  MORNING.forEach(([k,t])=>rows.push(["&nbsp;&nbsp;"+t, d=>cell(get(d,"morning.items."+k)?colorLevel(get(d,"morning.level")||3):"transparent")]));
  rows.push(["☾ rutina noche", d=>cell(colorLevel(get(d,"night.level")))]);
  NIGHT.forEach(([k,t])=>rows.push(["&nbsp;&nbsp;"+t, d=>cell(get(d,"night.items."+k)?colorLevel(get(d,"night.level")||3):"transparent")]));
  rows.push(["energía", d=>{ const e=ENERGY.find(x=>x[0]===d.energy); return cell(e?e[2]:"transparent"); }]);
  rows.push(["ánimo", d=>{ const m=MOOD.find(x=>x[0]===d.mood); return cell(m?m[1]:"transparent"); }]);
  rows.push(["sueño (h)", d=>d.sleepH!=null? String(d.sleepH).replace(".",","):"·"]);
  rows.push(["coMoon (h)", d=>d.cmHours? String(d.cmHours).replace(".",","):"·"]);
  rows.push(["deporte", d=>d.sportDone? "✓".repeat(Math.min(3,d.sportDone)):"·"]);
  rows.push(["suburis", d=>d.suburis||"·"]);
  rows.push(["tazas", d=>d.water||"·"]);
  rows.push(["vasos", d=>d.drinks||"·"]);
  const body = rows.map(([lab,f])=>`<tr><td>${lab}</td>${days.map(dd=>`<td>${f(rangeDocs[key(dd)]||{})}</td>`).join("")}</tr>`).join("");
  $("#weekTable").innerHTML = head + `<tbody>${body}</tbody>`;
}

function ring(svg, n, colorFor){
  const cx=120, cy=120, R=104, r=70; let s="";
  for(let i=0;i<n;i++){
    const a1=-Math.PI/2+i*2*Math.PI/n+0.012, a2=-Math.PI/2+(i+1)*2*Math.PI/n-0.012;
    const p=`M${cx+R*Math.cos(a1)},${cy+R*Math.sin(a1)} A${R},${R} 0 0 1 ${cx+R*Math.cos(a2)},${cy+R*Math.sin(a2)} L${cx+r*Math.cos(a2)},${cy+r*Math.sin(a2)} A${r},${r} 0 0 0 ${cx+r*Math.cos(a1)},${cy+r*Math.sin(a1)} Z`;
    s+=`<path d="${p}" fill="${colorFor(i)}" stroke="currentColor" stroke-width="1.2"/>`;
    const am=-Math.PI/2+(i+.5)*2*Math.PI/n; s+=`<text x="${cx+(R+9)*Math.cos(am)}" y="${cy+(R+9)*Math.sin(am)+3.5}" font-size="9" text-anchor="middle" fill="currentColor" font-family="Caveat">${i+1}</text>`;
  }
  svg.innerHTML = s;
}
function bars(el, lab, n, val, max, color){
  el.innerHTML = Array.from({length:n},(_,i)=>{ const v=val(i); return v? `<div style="height:${Math.min(100,v/max*100)}%;background:${color}" title="${i+1}: ${v}"></div>` : `<div class="empty" style="height:4%"></div>`; }).join("");
  lab.innerHTML = Array.from({length:n},(_,i)=>`<span>${(i+1)%5===0||i===0?i+1:""}</span>`).join("");
}

function renderMonth(){
  const y=monthD.getFullYear(), m=monthD.getMonth(), n=new Date(y,m+1,0).getDate();
  $("#monthTitle").textContent = `${MES[m]} ${y}`;
  const d = i => rangeDocs[key(new Date(y,m,i+1))]||{};
  ring($("#ringE"), n, i=>{ const e=ENERGY.find(x=>x[0]===d(i).energy); return e?e[2]:"none"; });
  ring($("#ringM"), n, i=>{ const mo=MOOD.find(x=>x[0]===d(i).mood); return mo?mo[1]:"none"; });
  $("#legE").innerHTML = ENERGY.map(([,t,c])=>`<span><i style="background:${c}"></i>${t}</span>`).join("");
  $("#legM").innerHTML = MOOD.map(([t,c])=>`<span><i style="background:${c}"></i>${t}</span>`).join("");
  bars($("#barsS"), $("#labS"), n, i=>d(i).sleepH, 10, "#9db4e3");
  bars($("#barsK"), $("#labK"), n, i=>d(i).suburis, 100, "#a7d3c0");
  const filled = Array.from({length:n},(_,i)=>d(i)).filter(x=>x.date);
  const avg = a => a.length? Math.round(a.reduce((s,v)=>s+v,0)/a.length*10)/10 : "–";
  const sl = filled.map(x=>x.sleepH).filter(v=>v!=null);
  const sum = f => filled.reduce((s,x)=>s+(x[f]||0),0);
  const k = [
    [filled.length, "días registrados"],
    [String(avg(sl)).replace(".",","), "horas de sueño de media"],
    [sum("cmBlocks"), "bloques de coMoon"],
    [String(sum("cmHours")).replace(".",","), "horas de coMoon"],
    [sum("suburis"), "suburis"],
    [sum("sportDone"), "entrenos hechos"],
    [filled.filter(x=>x.morning&&x.morning.level).length, "rutinas de mañana"],
    [filled.filter(x=>x.night&&x.night.level).length, "rutinas de noche"],
  ];
  $("#kpis").innerHTML = k.map(([v,t])=>`<p><span class="big">${v}</span> ${t}</p>`).join("");
}

export function showWeek(){ loadRange(key(weekStart), key(addDays(weekStart,6)), renderWeek); }
export function showMonth(){ const y=monthD.getFullYear(), m=monthD.getMonth(); loadRange(key(new Date(y,m,1)), key(new Date(y,m+1,0)), renderMonth); }

export function buildSummary(){
  $("#wprev").onclick=()=>{ weekStart=addDays(weekStart,-7); showWeek(); };
  $("#wnext").onclick=()=>{ weekStart=addDays(weekStart,7); showWeek(); };
  $("#mprev").onclick=()=>{ monthD=new Date(monthD.getFullYear(), monthD.getMonth()-1, 1); showMonth(); };
  $("#mnext").onclick=()=>{ monthD=new Date(monthD.getFullYear(), monthD.getMonth()+1, 1); showMonth(); };
}
