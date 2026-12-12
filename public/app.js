const s=io(),$=i=>document.getElementById(i),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let META=null,M=null,CUP=null,cur='home',pool='real',picked=null;
const show=i=>{cur=i;document.querySelectorAll('.scr').forEach(e=>e.hidden=e.id!==i)},nm=()=>$('name').value.trim()||'لاعب';
function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(e.h);e.h=setTimeout(()=>e.style.display='none',2400)}
s.on('msg',toast);
const opts=(l,all)=>(all?`<option value="">${all}</option>`:'')+l.map(v=>`<option>${esc(v)}</option>`).join('');
s.on('meta',m=>{META=m;$('pAll').parentNode.hidden=m.counts.all===m.counts.real;$('pReal').textContent=`⭐ لاعبون حقيقيون (${m.counts.real.toLocaleString('en')})`;$('pReal').className='on';$('pAll').className='';$('pAll').textContent=`🌍 الجميع (${m.counts.all.toLocaleString('en')})`;fillQv()});
function fillQv(){if(META)$('qv').innerHTML=opts(META.menu[$('qc').value])}$('qc').onchange=fillQv;
$('pAll').onclick=()=>{pool='all';$('pAll').className='on';$('pReal').className=''};$('pReal').onclick=()=>{pool='real';$('pReal').className='on';$('pAll').className=''};
const link=(k,c)=>`${location.origin}/?${k}=${c}`;
function wait(title,code,k){$('wTitle').textContent=title;$('wCode').textContent=code||'';$('wCopy').hidden=$('wShare').hidden=!code;$('wCopy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(link(k,code));toast('تم نسخ الرابط')};
 $('wShare').onclick=()=>navigator.share?navigator.share({title:'تحدي تخمين اللاعبين',url:link(k,code)}):$('wCopy').click();show('wait')}
$('bBot').onclick=()=>s.emit('bot:start',{name:nm(),pool});
$('bMm').onclick=()=>{s.emit('mm:join',{name:nm(),pool});wait('جارٍ البحث عن خصم...','','');$('wCancel').onclick=()=>{s.emit('mm:leave');show('home')}};
$('bRoom').onclick=()=>s.emit('room:create',{name:nm(),pool},r=>{wait('أرسل الكود لصديقك وانتظر دخوله',r.code,'room');$('wCancel').onclick=()=>{s.emit('room:cancel');show('home')}});
$('jRoom').onclick=()=>s.emit('room:join',{name:nm(),code:$('cRoom').value},r=>r&&r.err&&toast(r.err));
$('bCup').onclick=()=>{const n=prompt('عدد اللاعبين في البطولة (2 إلى 8)؟','4');if(n)s.emit('cup:create',{name:nm(),pool,max:+n})};
$('jCup').onclick=()=>s.emit('cup:join',{name:nm(),code:$('cCup').value},r=>r&&r.err&&toast(r.err));
const q=new URLSearchParams(location.search);if(q.get('room'))$('cRoom').value=q.get('room');if(q.get('cup'))$('cCup').value=q.get('cup');
// ===== مكوّن البحث السريع (بحث وفلترة من الخادم) =====
function mkSearch(root,getPool,onPick,filters){root.innerHTML=`<input class="q" placeholder="🔎 ابحث عن اسم لاعب...">`+(filters?`<div class="flt"><select class="fn">${opts(META.menu.nat,'كل الجنسيات')}</select><select class="fp">${opts(META.menu.pos,'كل المراكز')}</select><select class="fe">${opts(META.menu.era,'كل الحقب')}</select></div>`:'')+'<div class="res"></div>';
 const g=c=>(root.querySelector(c)||{}).value||'',res=root.querySelector('.res');let tm,seq=0;
 const run=()=>{const id=++seq;s.emit('search',{q:g('.q'),nat:g('.fn'),pos:g('.fp'),era:g('.fe'),pool:getPool()},l=>{if(id!==seq)return;res.innerHTML=l.map(p=>`<button data-i="${p.id}"><b>${esc(p.n)}${p.r?' ⭐':''}</b><small>${esc(p.nat)} • ${p.pos} • ${p.era}</small></button>`).join('')||'<p class="muted">لا توجد نتائج</p>'})};
 root.oninput=()=>{clearTimeout(tm);tm=setTimeout(run,150)};root.onchange=run;root.onclick=e=>{const b=e.target.closest('button[data-i]');if(b){res.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');onPick(+b.dataset.i,b.querySelector('b').textContent)}};run()}
// ===== المباراة =====
s.on('m:state',st=>{const first=!M||M.id!==st.id;M=st;if(st.phase==='pick')return rPick(first);rMatch(first)});
function rPick(first){if(first||cur!=='pick'){picked=null;show('pick');$('pickOk').disabled=true;mkSearch($('pickSearch'),()=>M.pool,(id,n)=>{picked=id;$('pickOk').disabled=false;$('pickInfo').textContent='اخترت: '+n},true)}
 const done=!!M.mine;if(done){$('pickInfo').textContent=`لاعبك السري: ${M.mine.n} — بانتظار الخصم...`;$('pickSearch').hidden=true}else $('pickSearch').hidden=false;$('pickOk').disabled=done||picked==null;$('pickRand').disabled=done}
$('pickOk').onclick=()=>s.emit('m:pick',{id:picked});$('pickRand').onclick=()=>s.emit('m:pick',{rand:1});
function rMatch(first){if(cur!=='match'){show('match');$('gPanel').hidden=true;$('gSearch').innerHTML='';fillQv()}
 const my=M.me,mine=M.turn===my&&!M.over,op=1-my;
 $('bar').innerHTML=`<span>🤫 ${esc(M.mine?M.mine.n:'')}</span><span>❤️ ${M.lives[my]} | ضدك ${M.lives[op]}</span><span>❓ ${M.q[my]}</span><span class="turn ${mine?'me':''}">${M.over?'انتهت':mine?'دورك!':'دور '+esc(M.names[op])}</span>`;
 $('log').innerHTML=M.log.map(e=>{if(e.t==='sys')return`<div class="b sys">${esc(e.x)}</div>`;const c=e.s===my?'me':'op',who=e.s===my?'أنت':esc(M.names[e.s]);
  if(e.t==='q')return`<div class="b ${c}"><small>${who}</small><br>${esc(e.x)}<em class="${e.a?'yes':'no'}">${e.a?'✅ نعم':'❌ لا'}</em></div>`;
  if(e.t==='g')return`<div class="b ${c}"><small>${who}</small><br>🎯 خمّن: ${esc(e.x)}<em class="${e.ok?'yes':'no'}">${e.ok?'✅ صحيح!':'❌ خطأ'}</em></div>`;
  return`<div class="b ${c}"><small>${who}</small><br>${esc(e.x)}</div>`}).join('');$('log').scrollTop=1e6;
 $('ctl').className=mine?'':'off';$('qAsk').disabled=M.q[my]<=0;
 if(M.over){$('res').hidden=false;const w=M.winner===my;$('rT').textContent=w?'🏆 مبروك، فزت!':'😢 خسرت هذه المرة';$('rP').textContent=`لاعبك: ${M.reveal[my].n} • لاعب ${M.names[op]}: ${M.reveal[op].n}`}else $('res').hidden=true}
$('qAsk').onclick=()=>s.emit('m:ask',{k:$('qc').value,v:$('qv').value});
const sendSay=()=>{const t=$('say').value.trim();if(t){s.emit('m:say',{text:t});$('say').value=''}};$('sayB').onclick=sendSay;$('say').onkeydown=e=>{if(e.key==='Enter')sendSay()};
$('gBtn').onclick=()=>{const p=$('gPanel');p.hidden=!p.hidden;if(!p.hidden)mkSearch($('gSearch'),()=>M.pool,(id,n)=>{if(confirm('تأكيد التخمين: '+n+'؟')){s.emit('m:guess',{id});$('gPanel').hidden=true}},true)};
$('rOk').onclick=()=>{$('res').hidden=true;const c=M.mode==='cup';M=null;show(c&&CUP?'cup':'home')};
// ===== البطولة =====
s.on('cup:state',c=>{CUP=c;if(['home','wait','cup'].includes(cur))rCup()});
function rCup(){show('cup');$('cInfo').innerHTML=`<p class="muted">الكود: <b>${CUP.code}</b> — اللاعبون ${CUP.players.length}/${CUP.max}: ${CUP.players.map(esc).join('، ')}</p>`+(CUP.status==='end'?`<h2>🥇 البطل: ${esc(CUP.winner)}</h2>`:'');
 $('cBr').innerHTML=CUP.rounds.map((R,i)=>`<div class="br"><b>${i===CUP.rounds.length-1&&R.length===1?'النهائي':'الدور '+(i+1)}</b>${R.map(x=>`<div><span>${esc(x.a)} ⚔ ${x.b?esc(x.b):'(إعفاء)'}</span><span>${x.w?'✅ '+esc(x.w):'⏳'}</span></div>`).join('')}</div>`).join('');
 $('cStart').hidden=!(CUP.me===0&&CUP.status==='wait'&&CUP.players.length>=2)}
$('cStart').onclick=()=>s.emit('cup:start');$('cCopy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(link('cup',CUP.code));toast('تم نسخ رابط البطولة')};$('cHome').onclick=()=>{show('home')};
