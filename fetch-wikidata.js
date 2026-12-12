// يجلب لاعبي كرة قدم حقيقيين من Wikidata ويكتب data/players.json (يعمل وقت البناء على Render).
// متغيرات اختيارية: MIN_SITELINKS (الافتراضي 6، اخفضه للحصول على لاعبين أكثر) و MAX_PLAYERS (12000).
const fs=require('fs'),path=require('path');
const MIN=+process.env.MIN_SITELINKS||6,LIMIT=+process.env.MAX_PLAYERS||12000,EP='https://query.wikidata.org/sparql';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),v=x=>x&&x.value,id=u=>v(u).split('/').pop(),isQ=s=>/^Q\d+$/.test(s);
const posOf=t=>!t?null:/goalkeeper/i.test(t)?'حارس':/back|defender|sweeper|libero/i.test(t)?'مدافع':/midfield/i.test(t)?'وسط':/forward|striker|winger|attacker/i.test(t)?'مهاجم':null;
async function q(sparql,tries=4){for(let i=0;i<tries;i++){try{
 const r=await fetch(EP+'?format=json&query='+encodeURIComponent(sparql),{headers:{'User-Agent':'GuessPlayerGame/1.0 (educational project)',Accept:'application/sparql-results+json'}});
 if(r.ok)return(await r.json()).results.bindings;console.log('  HTTP',r.status)}catch(e){console.log('  خطأ شبكة:',e.message)}await sleep(3000*(i+1))}return null}
(async()=>{const P=new Map();let failed=0;
 for(let a=1930;a<2009;a+=3){
  const rows=await q(`SELECT ?p ?pl ?by ?sl ?nl ?pe ?cl WHERE{?p wdt:P106 wd:Q937857;wdt:P569 ?d;wikibase:sitelinks ?sl.
   FILTER(?sl>=${MIN}&&YEAR(?d)>=${a}&&YEAR(?d)<${a+3}) BIND(YEAR(?d) AS ?by)
   ?p wdt:P27 ?n;wdt:P413 ?pos;p:P54/ps:P54 ?c. ?c wdt:P31 wd:Q476028. ?pos rdfs:label ?pe. FILTER(lang(?pe)="en")
   SERVICE wikibase:label{bd:serviceParam wikibase:language "ar,en". ?p rdfs:label ?pl. ?n rdfs:label ?nl. ?c rdfs:label ?cl.}}`);
  if(!rows){failed++;console.log('فشلت الشريحة',a);continue}
  for(const r of rows){const k=id(r.p);let e=P.get(k);if(!e)P.set(k,e={n:v(r.pl),nat:v(r.nl),by:+v(r.by),sl:+v(r.sl),pos:new Set(),clubs:new Set()});
   const ps=posOf(v(r.pe));if(ps)e.pos.add(ps);const c=v(r.cl);if(c&&!isQ(c))e.clubs.add(c)}
  console.log(`شريحة ${a}-${a+2}: ${rows.length} صف، المجموع ${P.size} لاعب`);await sleep(1500)}
 const bd=new Set();const b=await q('SELECT ?p WHERE{?p wdt:P166 wd:Q166177}');if(b)b.forEach(r=>bd.add(id(r.p)));
 const out=[...P.entries()].filter(([k,e])=>e.n&&!isQ(e.n)&&e.nat&&!isQ(e.nat)&&e.pos.size&&e.clubs.size).sort((x,y)=>y[1].sl-x[1].sl).slice(0,LIMIT)
  .map(([k,e])=>({n:e.n,nat:e.nat,pos:[...e.pos][0],era:Math.min(2020,Math.max(1950,Math.floor((e.by+18)/10)*10))+'s',clubs:[...e.clubs].slice(0,8),tro:bd.has(k)?['الكرة الذهبية']:[]}));
 console.log(`النتيجة: ${out.length} لاعب حقيقي (شرائح فاشلة: ${failed})`);
 if(out.length<200){console.log('عدد قليل جداً — لن أستبدل البيانات الحالية.');return}
 fs.mkdirSync(path.join(__dirname,'..','data'),{recursive:true});fs.writeFileSync(path.join(__dirname,'..','data','players.json'),JSON.stringify(out));console.log('تم حفظ data/players.json')})();
