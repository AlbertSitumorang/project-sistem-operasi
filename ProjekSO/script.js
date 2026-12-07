const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
let procs=[{at:0,bt:7},{at:2,bt:4},{at:4,bt:1},{at:5,bt:4}],mode='np',sim=null,step=0,timer=null;
const nm=i=>'P'+(i+1),col=i=>`hsl(${(i*57+235)%360} 62% 46%)`;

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

/* algoritma */
function simulate(ps,md){
 const n=ps.length,rem=ps.map(p=>p.bt),ct=Array(n).fill(null),st=Array(n).fill(null),tl=[];
 let t=0,done=0,cur=-1;
 while(done<n&&t<2000){
  const ev=[];ps.forEach((p,i)=>{if(p.at===t)ev.push(`${nm(i)} tiba (BT=${p.bt})`)});
  const av=[];ps.forEach((p,i)=>{if(p.at<=t&&rem[i]>0)av.push(i)});
  let pick=-1;
  if(av.length){
   if(md==='np'&&cur>=0&&rem[cur]>0)pick=cur;
   else pick=av.reduce((a,b)=>rem[b]<rem[a]?b:rem[b]>rem[a]?a:b===cur?b:a===cur?a:ps[b].at<ps[a].at?b:a);
  }
  if(pick!==cur){
   if(pick>=0)ev.push(cur>=0&&rem[cur]>0?`${nm(pick)} (sisa ${rem[pick]}) lebih pendek dari ${nm(cur)} (sisa ${rem[cur]}) → ${nm(cur)} diinterupsi`:`${nm(pick)} dipilih: sisa ${rem[pick]} paling kecil di antrean`);
   else ev.push('Belum ada proses siap → CPU idle');
  }
  cur=pick;if(pick>=0&&st[pick]===null)st[pick]=t;
  const queue=av.filter(i=>i!==pick).map(i=>({i,r:rem[i]})).sort((a,b)=>a.r-b.r);
  tl.push({t,run:pick,queue,ev});
  if(pick>=0){rem[pick]--;if(rem[pick]===0){ct[pick]=t+1;done++;ev.push(`${nm(pick)} selesai pada t=${t+1}`);cur=-1}}
  t++;
 }
 return{tl,ct,st};
}

/* input */
function renderInput(){
 let h='<tr><th>Proses</th><th>Arrival (AT)</th><th>Burst (BT)</th><th></th></tr>';
 procs.forEach((p,i)=>h+=`<tr><td><span class="dot" style="background:${col(i)}"></span>${nm(i)}</td><td><input type="number" min="0" max="50" value="${p.at}" data-i="${i}" data-k="at"></td><td><input type="number" min="1" max="20" value="${p.bt}" data-i="${i}" data-k="bt"></td><td><button class="x" data-del="${i}" title="Hapus">✕</button></td></tr>`);
 $('#inp').innerHTML=h;
}
function pause(){clearInterval(timer);timer=null;$('#play').textContent='▶ Putar'}
function rebuild(){
 pause();sim=simulate(procs,mode);step=0;
 const g=$('#gantt');g.innerHTML='';
 sim.tl.forEach((e,k)=>{
  const c=document.createElement('div');c.className='cell';const idle=e.run<0;
  c.innerHTML=`<div class="box ${idle?'idle':''}" style="${idle?'':'background:'+col(e.run)}">${idle?'idle':nm(e.run)}</div><div class="tick">${k}</div>`;g.appendChild(c);
 });
 const end=document.createElement('div');end.className='cell';end.style.width='20px';end.innerHTML=`<div style="height:44px"></div><div class="tick">${sim.tl.length}</div>`;g.appendChild(end);
 draw();
}
function draw(){
 $$('#gantt .cell').forEach((c,k)=>{if(k<sim.tl.length){c.classList.toggle('on',k<step);c.classList.toggle('now',k===step-1&&step<sim.tl.length)}});
 const e=sim.tl[step-1];
 $('#s-t').textContent=step;
 $('#s-r').innerHTML=e&&e.run>=0?`<span style="color:${col(e.run)}">${nm(e.run)}</span>`:'–';
 $('#s-q').innerHTML=e?(e.queue.length?e.queue.map(q=>`<span class="chip" style="background:${col(q.i)}">${nm(q.i)} (${q.r})</span>`).join(''):'<span style="color:var(--mut)">kosong</span>'):'';
 let l='';for(let k=0;k<step;k++)sim.tl[k].ev.forEach(t=>l+=`<div><span class="t">t=${k}</span> ${t}</div>`);
 $('#log').innerHTML=l||'<div style="color:var(--mut)">Tekan Putar atau Langkah untuk memulai.</div>';$('#log').scrollTop=1e5;
}
function next(){if(step<sim.tl.length){step++;draw()}if(step>=sim.tl.length)pause()}
const speed=()=>1100-$('#spd').value*100;
$('#play').onclick=()=>{if(timer){pause();return}if(step>=sim.tl.length)step=0;$('#play').textContent='⏸ Jeda';timer=setInterval(next,speed())};
$('#spd').oninput=()=>{if(timer){clearInterval(timer);timer=setInterval(next,speed())}};
$('#stp').onclick=()=>{pause();next()};$('#rst').onclick=rebuild;
$('#fin').onclick=()=>{pause();step=sim.tl.length;draw()};
function setMode(m){mode=m;$$('.mt').forEach(b=>b.classList.toggle('on',b.dataset.m===m));rebuild();if(!$('#p-hasil').hidden)renderHasil()}
$$('.mt').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$('#inp').addEventListener('change',e=>{const t=e.target;if(t.dataset.k){let v=parseInt(t.value);const bt=t.dataset.k==='bt';if(isNaN(v))v=bt?1:0;procs[t.dataset.i][t.dataset.k]=Math.max(bt?1:0,v);renderInput();rebuild()}});
$('#inp').addEventListener('click',e=>{const d=e.target.dataset.del;if(d!==undefined&&procs.length>1){procs.splice(+d,1);renderInput();rebuild()}});
$('#add').onclick=()=>{if(procs.length<8){procs.push({at:procs[procs.length-1].at+1,bt:3});renderInput();rebuild()}};
const load=a=>{procs=a.map(([at,bt])=>({at,bt}));renderInput();rebuild()};
$('#ex1').onclick=()=>load([[0,7],[2,4],[4,1],[5,4]]);$('#ex2').onclick=()=>load([[0,8],[1,4],[2,9],[3,5]]);
$('#rnd').onclick=()=>load(Array.from({length:3+Math.floor(Math.random()*3)},()=>[Math.floor(Math.random()*8),1+Math.floor(Math.random()*8)]));

/* hasil */
function stats(md){
 const s=simulate(procs,md);let T=0,W=0,R=0;
 const rows=procs.map((p,i)=>{const c=s.ct[i],st=s.st[i],rt=st-p.at,tat=c-p.at,wt=tat-p.bt;T+=tat;W+=wt;R+=rt;return{i,at:p.at,bt:p.bt,st,c,tat,wt,rt}});
 return{rows,aT:T/procs.length,aW:W/procs.length,aR:R/procs.length};
}
function renderHasil(){
 const s=stats(mode);
 let h='<tr><th>Proses</th><th>AT</th><th>BT</th><th>ST</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th></tr>';
 s.rows.forEach(r=>h+=`<tr><td><span class="dot" style="background:${col(r.i)}"></span>${nm(r.i)}</td><td>${r.at}</td><td>${r.bt}</td><td>${r.st}</td><td>${r.c}</td><td>${r.tat}</td><td>${r.wt}</td><td>${r.rt}</td></tr>`);
 h+=`<tr style="font-weight:700"><td colspan="5" style="text-align:right">Rata-rata</td><td>${s.aT.toFixed(2)}</td><td>${s.aW.toFixed(2)}</td><td>${s.aR.toFixed(2)}</td></tr>`;
 $('#res').innerHTML=h;
 $('#detail').innerHTML=s.rows.map(r=>`<p style="margin:6px 0"><b style="color:${col(r.i)}">${nm(r.i)}</b>: ST = ${r.st}; RT = ${r.st} − ${r.at} = ${r.rt}; TAT = ${r.c} − ${r.at} = ${r.tat}; WT = ${r.tat} − ${r.bt} = ${r.wt}</p>`).join('')+`<p style="margin:6px 0"><b>Rata-rata WT</b> = ${s.rows.map(r=>r.wt).join(' + ')} = ${s.rows.reduce((a,r)=>a+r.wt,0)} ÷ ${s.rows.length} = <b>${s.aW.toFixed(2)}</b></p>`;
 const a=stats('np'),b=stats('p'),mx=Math.max(a.aW,a.aT,a.aR,b.aW,b.aT,b.aR)||1;
 const bar=(l,v,c)=>`<div class="cmp"><span>${l}</span><i class="${c}" style="width:${v/mx*100}%"></i><b>${v.toFixed(2)}</b></div>`;
 $('#cmp').innerHTML=bar('WT Non-Pre.',a.aW,'')+bar('WT SRTF',b.aW,'p')+bar('TAT Non-Pre.',a.aT,'')+bar('TAT SRTF',b.aT,'p')+bar('RT Non-Pre.',a.aR,'')+bar('RT SRTF',b.aR,'p');
 const d=a.aW-b.aW;
 $('#verdict').innerHTML=Math.abs(d)<1e-9?'Kedua algoritma menghasilkan rata-rata waktu tunggu yang sama untuk data ini.':`Untuk data ini, <span class="win">${d>0?'SRTF':'Non-Preemptive SJF'}</span> memberi rata-rata waktu tunggu lebih kecil (selisih ${Math.abs(d).toFixed(2)}).`;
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