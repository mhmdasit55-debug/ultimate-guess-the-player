// خادم "تحدي تخمين اللاعبين": Express + Socket.io. الخادم هو الحكم (يجيب عن الأسئلة من بيانات اللاعب السري).
const express=require('express'),http=require('http'),path=require('path'),{Server}=require('socket.io');
const{PLAYERS,META,norm}=require('./players.js');
const app=express();app.use(express.static(path.join(__dirname,'public')));
const srv=http.createServer(app),io=new Server(srv);
const POOLS={real:PLAYERS.filter(p=>p.r),all:PLAYERS},rnd=n=>Math.floor(Math.random()*n),code=()=>Math.random().toString(36).slice(2,6).toUpperCase();
const QL=15,LIVES=2;
// ===== الأسئلة =====
const QT={nat:v=>`هل جنسيته ${v}؟`,pos:v=>`هل يلعب مركز ${v}؟`,club:v=>`هل لعب لنادي ${v}؟`,era:v=>`هل برز في عقد ${v}؟`,tro:v=>`هل فاز بـ ${v}؟`};
const has=(p,k,v)=>k==='nat'?p.nat===v:k==='pos'?p.pos===v:k==='era'?p.era===v:k==='club'?p.clubs.includes(v):p.tro.includes(v);
const DEC={'الخمسينات':'1950s','الستينات':'1960s','السبعينات':'1970s','الثمانينات':'1980s','التسعينات':'1990s','الألفينات':'2000s'};
const NL=[['nat',META.nats],['pos',META.pos],['club',META.clubs],['tro',META.tros]].map(([k,l])=>[k,l.map(v=>[v,norm(v).replace(/^ال/,'')])]);
function parse(t){t=norm(t);let b=null;for(const[k,l]of NL)for(const[v,n]of l)if(t.includes(n)&&(!b||v.length>b[1].length))b=[k,v];
 if(b)return b;for(const[w,v]of Object.entries(DEC))if(t.includes(norm(w)))return['era',v];const m=t.match(/(19|20)(\d)\d/);return m?['era',m[1]+m[2]+'0s']:null}
// ===== المباريات =====
const matches={},emit=(p,e,d)=>p&&p.sock&&p.sock.emit(e,d),short=id=>id==null?null:{id,n:PLAYERS[id].n,nat:PLAYERS[id].nat,pos:PLAYERS[id].pos,era:PLAYERS[id].era};
function mk(mode,A,B,pool,cb){const m={id:code()+Date.now()%1000,mode,pool,P:[A,B],names:[A.name,B.name],secret:[null,null],turn:0,q:[QL,QL],lives:[LIVES,LIVES],log:[],phase:'pick',over:false,winner:-1,cb};
 matches[m.id]=m;[A,B].forEach((p,i)=>{if(p.sock){p.sock.mid=m.id;p.sock.side=i}});
 if(!B.sock){const ids=POOLS[pool].map(p=>p.id);m.secret[1]=ids[rnd(ids.length)];m.bot={cand:ids,asked:new Set()}}
 push(m);return m}
function push(m){[0,1].forEach(i=>emit(m.P[i],'m:state',{id:m.id,mode:m.mode,pool:m.pool,phase:m.phase,turn:m.turn,me:i,names:m.names,q:m.q,lives:m.lives,log:m.log.slice(-80),mine:short(m.secret[i]),oppReady:m.secret[1-i]!=null,over:m.over,winner:m.winner,reveal:m.over?[short(m.secret[0]),short(m.secret[1])]:null}))}
function after(m){if(m.bot&&!m.over&&m.phase==='play'&&m.turn===1)setTimeout(()=>botMove(m),1000+rnd(900))}
function pick(m,i,id){if(m.phase!=='pick'||m.secret[i]!=null)return;const p=PLAYERS[id];if(!p||(m.pool==='real'&&!p.r))return;m.secret[i]=id;
 if(m.secret[0]!=null&&m.secret[1]!=null){m.phase='play';m.turn=rnd(2);m.log.push({t:'sys',x:`بدأت المباراة! الدور على ${m.names[m.turn]}`})}push(m);after(m)}
function ask(m,i,k,v){if(m.phase!=='play'||m.turn!==i||m.q[i]<=0||!QT[k])return false;
 const a=has(PLAYERS[m.secret[1-i]],k,v);m.log.push({t:'q',s:i,x:QT[k](v),a});m.q[i]--;m.turn=1-i;push(m);after(m);return true}
function guess(m,i,id){if(m.phase!=='play'||m.turn!==i||!PLAYERS[id])return false;
 if(id===m.secret[1-i]){m.log.push({t:'g',s:i,x:PLAYERS[id].n,ok:true});end(m,i);return true}
 m.log.push({t:'g',s:i,x:PLAYERS[id].n,ok:false});m.lives[i]--;if(m.lives[i]<=0){end(m,1-i);return true}m.turn=1-i;push(m);after(m);return true}
function say(m,i,text){text=String(text||'').trim().slice(0,140);if(!text)return;const q=/[؟?]/.test(text)&&m.phase==='play'?parse(text):null;
 if(q){if(m.turn!==i)return emit(m.P[i],'msg','ليس دورك الآن');if(m.q[i]<=0)return emit(m.P[i],'msg','انتهت أسئلتك، خمّن الآن');m.log.push({t:'c',s:i,x:text});return ask(m,i,q[0],q[1])}
 m.log.push({t:'c',s:i,x:text});if(/[؟?]/.test(text)&&m.phase==='play')emit(m.P[i],'msg','لم أفهم السؤال — استخدم قائمة الأسئلة بالأسفل');push(m)}
function end(m,w){if(m.over)return;m.over=true;m.phase='end';m.winner=w;m.log.push({t:'sys',x:`🏆 فاز ${m.names[w]}`});push(m);setTimeout(()=>delete matches[m.id],60000);m.cb&&m.cb(w)}
function botMove(m){if(m.over||m.phase!=='play'||m.turn!==1)return;const b=m.bot,n=b.cand.length;let best=null;
 if(n>2&&m.q[1]>0){const c=new Map(),add=k=>c.set(k,(c.get(k)||0)+1);
  for(const id of b.cand){const p=PLAYERS[id];add('nat|'+p.nat);add('pos|'+p.pos);add('era|'+p.era);p.clubs.forEach(x=>add('club|'+x));p.tro.forEach(x=>add('tro|'+x))}
  let bd=1e9;for(const[k,v]of c){if(b.asked.has(k))continue;const d=Math.abs(v-n/2);if(d<bd){bd=d;best=k}}}
 if(!best){const id=n?b.cand[rnd(n)]:rnd(PLAYERS.length);b.cand=b.cand.filter(x=>x!==id);return guess(m,1,id)}
 b.asked.add(best);const i=best.indexOf('|'),k=best.slice(0,i),v=best.slice(i+1);ask(m,1,k,v);
 const a=m.log[m.log.length-1].a;b.cand=b.cand.filter(id=>has(PLAYERS[id],k,v)===a)}
// ===== الغرف والبحث السريع والبطولات =====
const rooms={},queue={real:[],all:[]},cups={},nm=x=>String(x||'لاعب').slice(0,14).trim()||'لاعب';
function cupView(c,i){return{code:c.code,pool:c.pool,status:c.status,max:c.max,players:c.players.map(p=>p.name),me:i,winner:c.winner,rounds:c.rounds.map(R=>R.map(x=>({a:x.a,b:x.b,w:x.w})))}}
function bc(c){c.players.forEach((p,i)=>emit(p,'cup:state',cupView(c,i)))}
function nextRound(c,list){if(list.length===1){c.status='end';c.winner=list[0].name;return bc(c)}
 const R=[];for(let i=0;i<list.length;i+=2){const a=list[i],b=list[i+1];R.push({a:a.name,b:b?b.name:null,w:b?null:a.name,p:[a,b]})}
 c.rounds.push(R);bc(c);
 R.forEach(x=>{if(x.w)return;const[a,b]=x.p;mk('cup',a,b,c.pool,w=>{x.w=w===0?a.name:b.name;x.win=w===0?a:b;bc(c);if(R.every(y=>y.w))nextRound(c,R.map(y=>y.win||y.p[0]))})})}
io.on('connection',s=>{
 s.emit('meta',{menu:{nat:META.nats,pos:META.pos,club:META.menuClubs,era:META.eras,tro:META.tros},counts:{real:POOLS.real.length,all:PLAYERS.length}});
 const me=name=>({name:nm(name),sock:s}),M=()=>matches[s.mid];
 s.on('search',(f,cb)=>{if(typeof cb!=='function')return;f=f||{};const P=POOLS[f.pool]||PLAYERS,q=norm(f.q||'').trim(),out=[];
  for(const p of P){if(f.nat&&p.nat!==f.nat||f.pos&&p.pos!==f.pos||f.era&&p.era!==f.era)continue;if(q&&!p.k.includes(q))continue;out.push({id:p.id,n:p.n,nat:p.nat,pos:p.pos,era:p.era,r:p.r});if(out.length>=40)break}cb(out)});
 s.on('bot:start',d=>{const pool=POOLS[d&&d.pool]?d.pool:'all';mk('bot',me(d&&d.name),{name:'البوت 🤖',sock:null},pool)});
 s.on('room:create',(d,cb)=>{const c=code(),pool=POOLS[d&&d.pool]?d.pool:'all';rooms[c]={host:me(d&&d.name),pool};s.room=c;cb&&cb({code:c})});
 s.on('room:cancel',()=>{if(s.room)delete rooms[s.room]});
 s.on('room:join',(d,cb)=>{const r=rooms[String(d&&d.code||'').toUpperCase()];if(!r||!r.host.sock.connected)return cb&&cb({err:'الغرفة غير موجودة'});
  delete rooms[String(d.code).toUpperCase()];mk('duel',r.host,me(d.name),r.pool)});
 const leaveQ=()=>{for(const k in queue)queue[k]=queue[k].filter(x=>x.sock!==s)};
 s.on('mm:join',d=>{const pool=POOLS[d&&d.pool]?d.pool:'all';leaveQ();const q=queue[pool],o=q.findIndex(x=>x.sock.connected);
  if(o>=0){const A=q.splice(o,1)[0];mk('mm',A,me(d&&d.name),pool)}else q.push(me(d&&d.name))});
 s.on('mm:leave',leaveQ);
 s.on('cup:create',(d,cb)=>{const c={code:code(),pool:POOLS[d&&d.pool]?d.pool:'all',max:Math.min(8,Math.max(2,+(d&&d.max)||4)),status:'wait',players:[me(d&&d.name)],rounds:[],winner:null};cups[c.code]=c;s.cup=c.code;bc(c);cb&&cb({code:c.code})});
 s.on('cup:join',(d,cb)=>{const c=cups[String(d&&d.code||'').toUpperCase()];if(!c||c.status!=='wait')return cb&&cb({err:'البطولة غير موجودة أو بدأت'});
  if(c.players.length>=c.max)return cb&&cb({err:'البطولة ممتلئة'});c.players.push(me(d.name));s.cup=c.code;bc(c);cb&&cb({code:c.code})});
 s.on('cup:start',()=>{const c=cups[s.cup];if(!c||c.status!=='wait'||c.players[0].sock!==s||c.players.length<2)return;c.status='play';nextRound(c,c.players.slice().sort(()=>Math.random()-.5))});
 s.on('m:pick',d=>{const m=M();if(!m)return;const ids=POOLS[m.pool].map(p=>p.id);pick(m,s.side,d&&d.rand?ids[rnd(ids.length)]:+d.id)});
 s.on('m:ask',d=>{const m=M();if(m&&d)ask(m,s.side,d.k,String(d.v))});
 s.on('m:guess',d=>{const m=M();if(m&&d)guess(m,s.side,+d.id)});
 s.on('m:say',d=>{const m=M();if(m&&d)say(m,s.side,d.text)});
 s.on('disconnect',()=>{leaveQ();if(s.room)delete rooms[s.room];
  const m=M();if(m&&!m.over)end(m,1-s.side);
  const c=cups[s.cup];if(c&&c.status==='wait'){c.players=c.players.filter(p=>p.sock!==s);if(!c.players.length)delete cups[c.code];else bc(c)}});
});
srv.listen(process.env.PORT||3000,()=>console.log('Guess game on http://localhost:'+(process.env.PORT||3000)));
