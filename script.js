const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
let procs=[{at:0,bt:7,pr:3},{at:2,bt:4,pr:1},{at:4,bt:1,pr:4},{at:5,bt:4,pr:2}],mode='np',sim=null,step=0,timer=null;
const nm=i=>'P'+(i+1),col=i=>`hsl(${(i*57+235)%360} 62% 46%)`;
/* bilangan desimal: input boleh pakai koma (0,1) atau titik (0.1); tampilan memakai koma */
const r3=x=>Math.round(x*1000)/1000;
const fmt=v=>String(r3(v)).replace('.',',');
const f2=v=>v.toFixed(2).replace('.',',');
function parseNum(s){s=String(s).trim().replace(/\s+/g,'').replace(',','.');const v=parseFloat(s);return isNaN(v)?NaN:r3(v)}

/* tema */
function setTheme(t){document.documentElement.dataset.theme=t;$('#th').textContent=t==='dark'?'☀️':'🌙';try{localStorage.setItem('sjf-th',t)}catch(e){}}
let t0=null;try{t0=localStorage.getItem('sjf-th')}catch(e){}
setTheme(t0||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
$('#th').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');

/* router */
const pages=['beranda','materi','simulator','hasil','kuis'];
function route(){
 let h=location.hash.slice(1);if(!pages.includes(h))h='beranda';
 $$('.page').forEach(p=>p.hidden=p.id!=='p-'+h);
 $$('nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+h));
 window.scrollTo(0,0);
 if(h!=='simulator')pause();
 if(h==='materi')replayMini();
 if(h==='hasil')renderHasil();
}
addEventListener('hashchange',route);

/* mini gantt di materi */
const SEG={np:[[0,0,7],[2,7,8],[1,8,12],[3,12,16]],p:[[0,0,2],[1,2,4],[2,4,5],[1,5,7],[3,7,11],[0,11,16]]};
function mini(id,segs){
 const u=20;let h='';
 segs.forEach(([p,a,b],k)=>{h+=`<rect class="bar" style="animation-delay:${k*.5}s" x="${a*u}" y="6" width="${(b-a)*u}" height="34" fill="${col(p)}" stroke="var(--card)" stroke-width="1.5"/><text class="lb" style="animation-delay:${k*.5+.3}s" x="${(a+b)*u/2}" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">P${p+1}</text>`});
 for(let t=0;t<=16;t+=2)h+=`<text x="${t*u}" y="62" font-size="10" text-anchor="middle" fill="var(--mut)">${t}</text>`;
 $(id).innerHTML=h;
}
mini('#g-np',SEG.np);mini('#g-p',SEG.p);
function replayMini(){$$('.mg').forEach(s=>{s.classList.add('rp');void s.getBBox();setTimeout(()=>s.classList.remove('rp'),30)})}

/* mode: np = SJF, p = SRTF, npp = SJF+Priority (non-preemptive), pp = SJF+Priority (preemptive)
   prRule: 'pri' = Priority dulu (angka kecil = prioritas tinggi), BT/sisa sebagai pembanding
           'bt'  = BT/sisa dulu, Priority sebagai pembanding */
let prRule='pri';
const isPri=m=>m==='npp'||m==='pp',isPre=m=>m==='p'||m==='pp';
const MODE_NAME={np:'Non-Preemptive SJF',p:'Preemptive SJF (SRTF)',npp:'SJF + Priority (Non-Preemptive)',pp:'SJF + Priority (Preemptive)'};

/* algoritma (berbasis kejadian, mendukung waktu desimal) */
function simulate(ps,md){
 const n=ps.length,rem=ps.map(p=>p.bt),ct=Array(n).fill(null),st=Array(n).fill(null),ann=Array(n).fill(false),tl=[];
 let t=0,done=0,cur=-1,guard=0;
 const pri=isPri(md),pre=isPre(md);
 const key=i=>!pri?[rem[i]]:prRule==='pri'?[ps[i].pr,rem[i]]:[rem[i],ps[i].pr];
 const cmp=(a,b)=>{const x=key(a),y=key(b);for(let k=0;k<x.length;k++)if(x[k]!==y[k])return x[k]-y[k];return a===cur?-1:b===cur?1:(ps[a].at-ps[b].at||a-b)};
 const why=i=>!pri?`sisa ${fmt(rem[i])} paling kecil di antrean`:prRule==='pri'?`prioritas ${ps[i].pr} paling tinggi (angka terkecil)${av.some(j=>j!==i&&ps[j].pr===ps[i].pr)?`, seri → sisa ${fmt(rem[i])} paling pendek`:''}`:`sisa ${fmt(rem[i])} paling pendek${av.some(j=>j!==i&&rem[j]===rem[i])?`, seri → prioritas ${ps[i].pr} lebih tinggi`:''}`;
 const lab=i=>pri?`${nm(i)} (sisa ${fmt(rem[i])}, P=${ps[i].pr})`:`${nm(i)} (sisa ${fmt(rem[i])})`;
 let av=[];
 const announce=(lim,strict,ev)=>ps.forEach((p,i)=>{if(!ann[i]&&(strict?p.at<lim:p.at<=lim)){ann[i]=true;ev.push({t:p.at,x:`${nm(i)} tiba (BT=${fmt(p.bt)}${pri?`, P=${p.pr}`:''})`})}});
 while(done<n&&guard++<5000){
  const ev=[];announce(t,false,ev);
  av=[];ps.forEach((p,i)=>{if(p.at<=t&&rem[i]>0)av.push(i)});
  if(!av.length){
   const nx=Math.min(...ps.filter((p,i)=>rem[i]>0&&p.at>t).map(p=>p.at));
   if(!tl.length||tl[tl.length-1].run>=0)ev.push({t,x:'Belum ada proses siap → CPU idle'});
   tl.push({t,end:nx,run:-1,queue:[],ev});t=nx;cur=-1;continue;
  }
  const pick=av.slice().sort(cmp)[0];
  if(pick!==cur)ev.push({t,x:cur>=0&&rem[cur]>0?`${lab(pick)} lebih diutamakan dari ${lab(cur)}: ${why(pick)} → ${nm(cur)} diinterupsi`:`${nm(pick)} dipilih: ${why(pick)}`});
  if(st[pick]===null)st[pick]=t;
  const nxA=ps.reduce((m,p)=>p.at>t&&p.at<m?p.at:m,Infinity);
  const d=pre?Math.min(rem[pick],r3(nxA-t)):rem[pick];
  const end=r3(t+d);
  announce(end,true,ev);
  const queue=ps.map((p,i)=>({i,r:rem[i],at:p.at})).filter(q=>q.i!==pick&&q.at<end&&q.r>0).map(q=>({i:q.i,r:q.r,pr:ps[q.i].pr})).sort((a,b)=>cmp(a.i,b.i));
  rem[pick]=r3(rem[pick]-d);
  if(rem[pick]<=0){rem[pick]=0;ct[pick]=end;done++;ev.push({t:end,x:`${nm(pick)} selesai pada t=${fmt(end)}`});cur=-1}else cur=pick;
  tl.push({t,end,run:pick,queue,ev});t=end;
 }
 return{tl,ct,st};
}

/* input */
function renderInput(){
 const P=isPri(mode);
 let h=`<tr><th>Proses</th><th>Arrival (AT)</th><th>Burst (BT)</th>${P?'<th>Priority</th>':''}<th></th></tr>`;
 procs.forEach((p,i)=>h+=`<tr><td><span class="dot" style="background:${col(i)}"></span>${nm(i)}</td><td><input type="text" inputmode="decimal" autocomplete="off" value="${fmt(p.at)}" data-i="${i}" data-k="at" aria-label="Arrival ${nm(i)}"></td><td><input type="text" inputmode="decimal" autocomplete="off" value="${fmt(p.bt)}" data-i="${i}" data-k="bt" aria-label="Burst ${nm(i)}"></td>${P?`<td><input type="text" inputmode="numeric" autocomplete="off" value="${p.pr}" data-i="${i}" data-k="pr" aria-label="Priority ${nm(i)}"></td>`:''}<td><button class="x" data-del="${i}" title="Hapus">✕</button></td></tr>`);
 $('#inp').innerHTML=h;
}
function pause(){clearInterval(timer);timer=null;$('#play').textContent='▶ Putar'}
function rebuild(){
 pause();sim=simulate(procs,mode);step=0;
 const g=$('#gantt');g.innerHTML='';
 sim.tl.forEach((e,k)=>{
  const c=document.createElement('div');c.className='cell';c.style.width=Math.max((e.end-e.t)*42,40)+'px';const idle=e.run<0;
  c.innerHTML=`<div class="box ${idle?'idle':''}" style="${idle?'':'background:'+col(e.run)}">${idle?'idle':nm(e.run)}</div><div class="tick">${fmt(e.t)}</div>`;g.appendChild(c);
 });
 const end=document.createElement('div');end.className='cell';end.style.width='20px';end.innerHTML=`<div style="height:44px"></div><div class="tick">${fmt(sim.tl.length?sim.tl[sim.tl.length-1].end:0)}</div>`;g.appendChild(end);
 draw();
}
function draw(){
 $$('#gantt .cell').forEach((c,k)=>{if(k<sim.tl.length){c.classList.toggle('on',k<step);c.classList.toggle('now',k===step-1&&step<sim.tl.length)}});
 const e=sim.tl[step-1];
 $('#s-t').textContent=fmt(e?e.end:0);
 $('#s-r').innerHTML=e&&e.run>=0?`<span style="color:${col(e.run)}">${nm(e.run)}</span>`:'–';
 $('#s-q').innerHTML=e?(e.queue.length?e.queue.map(q=>`<span class="chip" style="background:${col(q.i)}">${nm(q.i)} (${fmt(q.r)}${isPri(mode)?' · P'+q.pr:''})</span>`).join(''):'<span style="color:var(--mut)">kosong</span>'):'';
 let l='';for(let k=0;k<step;k++)sim.tl[k].ev.forEach(o=>l+=`<div><span class="t">t=${fmt(o.t)}</span> ${o.x}</div>`);
 $('#log').innerHTML=l||'<div style="color:var(--mut)">Tekan Putar atau Langkah untuk memulai.</div>';$('#log').scrollTop=1e5;
}
function next(){if(step<sim.tl.length){step++;draw()}if(step>=sim.tl.length)pause()}
const speed=()=>1100-$('#spd').value*100;
$('#play').onclick=()=>{if(timer){pause();return}if(step>=sim.tl.length)step=0;$('#play').textContent='⏸ Jeda';timer=setInterval(next,speed())};
$('#spd').oninput=()=>{if(timer){clearInterval(timer);timer=setInterval(next,speed())}};
$('#stp').onclick=()=>{pause();next()};$('#rst').onclick=rebuild;
$('#fin').onclick=()=>{pause();step=sim.tl.length;draw()};
function setMode(m){mode=m;$$('.mt').forEach(b=>b.classList.toggle('on',b.dataset.m===m));$$('.rulebox').forEach(x=>x.hidden=!isPri(m));renderInput();rebuild();if(!$('#p-hasil').hidden)renderHasil()}
$$('.prrule').forEach(sel=>sel.onchange=()=>{prRule=sel.value;$$('.prrule').forEach(o=>o.value=prRule);rebuild();if(!$('#p-hasil').hidden)renderHasil()});
$$('.mt').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$('#inp').addEventListener('change',e=>{const t=e.target;if(t.dataset.k){const k=t.dataset.k,bt=k==='bt';let v=parseNum(t.value);if(k==='pr'){v=isNaN(v)?1:Math.round(v);procs[t.dataset.i].pr=Math.min(99,Math.max(1,v))}else{if(isNaN(v))v=bt?1:0;procs[t.dataset.i][k]=Math.min(bt?20:50,Math.max(bt?0.001:0,v))}renderInput();rebuild()}});
$('#inp').addEventListener('click',e=>{const d=e.target.dataset.del;if(d!==undefined&&procs.length>1){procs.splice(+d,1);renderInput();rebuild()}});
$('#add').onclick=()=>{if(procs.length<8){procs.push({at:Math.min(50,r3(procs[procs.length-1].at+1)),bt:3,pr:3});renderInput();rebuild()}};
const load=a=>{procs=a.map(([at,bt,pr])=>({at,bt,pr:pr||1}));renderInput();rebuild()};
$('#ex1').onclick=()=>load([[0,7,3],[2,4,1],[4,1,4],[5,4,2]]);$('#ex2').onclick=()=>load([[0,8,2],[1,4,1],[2,9,3],[3,5,1]]);
$('#rnd').onclick=()=>load(Array.from({length:3+Math.floor(Math.random()*3)},()=>[Math.floor(Math.random()*8),1+Math.floor(Math.random()*8),1+Math.floor(Math.random()*5)]));

/* hasil */
function stats(md){
 const s=simulate(procs,md);let T=0,W=0,R=0;
 const rows=procs.map((p,i)=>{const c=s.ct[i],st=s.st[i],rt=r3(st-p.at),tat=r3(c-p.at),wt=r3(tat-p.bt);T+=tat;W+=wt;R+=rt;return{i,at:p.at,bt:p.bt,pr:p.pr,st,c,tat,wt,rt}});
 return{rows,aT:T/procs.length,aW:W/procs.length,aR:R/procs.length};
}
function renderHasil(){
 const s=stats(mode);
 const P=isPri(mode);
 let h=`<tr><th>Proses</th><th>AT</th><th>BT</th>${P?'<th>Priority</th>':''}<th>ST</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th></tr>`;
 s.rows.forEach(r=>h+=`<tr><td><span class="dot" style="background:${col(r.i)}"></span>${nm(r.i)}</td><td>${fmt(r.at)}</td><td>${fmt(r.bt)}</td>${P?`<td>${r.pr}</td>`:''}<td>${fmt(r.st)}</td><td>${fmt(r.c)}</td><td>${fmt(r.tat)}</td><td>${fmt(r.wt)}</td><td>${fmt(r.rt)}</td></tr>`);
 h+=`<tr style="font-weight:700"><td colspan="${P?6:5}" style="text-align:right">Rata-rata</td><td>${f2(s.aT)}</td><td>${f2(s.aW)}</td><td>${f2(s.aR)}</td></tr>`;
 $('#res').innerHTML=h;
 $('#detail').innerHTML=s.rows.map(r=>`<p style="margin:6px 0"><b style="color:${col(r.i)}">${nm(r.i)}</b>: ST = ${fmt(r.st)}; RT = ${fmt(r.st)} − ${fmt(r.at)} = ${fmt(r.rt)}; TAT = ${fmt(r.c)} − ${fmt(r.at)} = ${fmt(r.tat)}; WT = ${fmt(r.tat)} − ${fmt(r.bt)} = ${fmt(r.wt)}</p>`).join('')+`<p style="margin:6px 0"><b>Rata-rata WT</b> = ${s.rows.map(r=>fmt(r.wt)).join(' + ')} = ${fmt(s.rows.reduce((a,r)=>a+r.wt,0))} ÷ ${s.rows.length} = <b>${f2(s.aW)}</b></p>`;
 const M=[['np','NP','' ],['p','SRTF','p'],['npp','Pri-NP','q'],['pp','Pri-P','r']].map(([m,l,c])=>({m,l,c,s:stats(m)}));
 const mx=Math.max(...M.flatMap(x=>[x.s.aW,x.s.aT,x.s.aR]))||1;
 const bar=(l,v,c)=>`<div class="cmp"><span>${l}</span><i class="${c}" style="width:${v/mx*100}%"></i><b>${f2(v)}</b></div>`;
 $('#cmp').innerHTML=[['WT','aW'],['TAT','aT'],['RT','aR']].map(([n,k])=>M.map(x=>bar(n+' '+x.l,x.s[k],x.c)).join('')).join('<div style="height:8px"></div>');
 const best=Math.min(...M.map(x=>x.s.aW)),w=M.filter(x=>Math.abs(x.s.aW-best)<1e-9);
 $('#verdict').innerHTML=w.length===M.length?'Keempat mode menghasilkan rata-rata waktu tunggu yang sama untuk data ini.':`Untuk data ini, rata-rata waktu tunggu paling kecil dicapai oleh <span class="win">${w.map(x=>MODE_NAME[x.m]).join(' & ')}</span> (${f2(best)}).`+(M.some(x=>isPri(x.m))?` Mode Priority memakai aturan: ${prRule==='pri'?'Priority dulu, BT sebagai pembanding':'BT dulu, Priority sebagai pembanding'} (angka priority kecil = prioritas tinggi).`:'');
}

/* kuis */
const Q=[
 {q:'Pada Non-Preemptive SJF, kapan CPU memilih proses berikutnya?',o:['Setiap 1 satuan waktu','Saat proses yang berjalan selesai','Saat ada proses baru tiba'],a:1,e:'Proses yang sudah berjalan tidak boleh diinterupsi sampai selesai.'},
 {q:'Rumus Waiting Time (WT) adalah...',o:['CT − AT','TAT − BT','CT + BT'],a:1,e:'WT = TAT − BT, sedangkan TAT = CT − AT.'},
 {q:'P1 berjalan dengan sisa 5. P2 tiba dengan BT 2. Pada SRTF, apa yang terjadi?',o:['P1 lanjut sampai selesai','P2 menginterupsi P1','P2 menunggu P1 selesai'],a:1,e:'Sisa waktu P2 (2) lebih kecil dari P1 (5), jadi P1 di-preempt.'},
 {q:'Kekurangan utama SJF adalah...',o:['Rata-rata waktu tunggu tinggi','Proses panjang bisa starvation','CT tidak bisa dihitung'],a:1,e:'Proses pendek yang terus datang membuat proses panjang menunggu sangat lama.'}
];
let sc=0;
function buildQuiz(){sc=0;$('#score').textContent='Skor: 0 / '+Q.length;
 $('#quiz').innerHTML=Q.map((x,i)=>`<div class="qq"><b>${i+1}. ${x.q}</b>${x.o.map((o,j)=>`<button class="opt" data-q="${i}" data-j="${j}">${o}</button>`).join('')}<div class="exp" id="e${i}"></div></div>`).join('')}
$('#quiz').onclick=e=>{
 const b=e.target.closest('.opt');if(!b||b.parentNode.dataset.done)return;
 const i=+b.dataset.q,j=+b.dataset.j;b.parentNode.dataset.done=1;
 b.parentNode.querySelectorAll('.opt').forEach(o=>{if(+o.dataset.j===Q[i].a)o.classList.add('ok')});
 if(j===Q[i].a){sc++;$('#score').textContent=`Skor: ${sc} / ${Q.length}`+(sc===Q.length?' 🎉':'')}else b.classList.add('no');
 $('#e'+i).textContent=(j===Q[i].a?'Benar! ':'Belum tepat. ')+Q[i].e;
};
$('#qreset').onclick=buildQuiz;

renderInput();buildQuiz();setMode('np');route();