import {indexCorpus,reviewEvidence} from './search.mjs';
import {joinWords,combine} from './recognizer.mjs';
const $=s=>document.querySelector(s);
const num=n=>String(n).replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c]);
const glyphs={
  voice:'M2 10v4M6 6v12M10 3v18M14 8v8M18 5v14M22 10v4',
  bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
  history:'M3 12a9 9 0 1 1 2.2 6M3 5v7h6M12 7v5l3 2',
  settings:'M9.5 3 10 1.8h4l.6 2.4 2 .9 2.3-1.2 2.8 3-1.3 2.2.8 2.1 1.3.4v3.2l-2.4.9-.9 1.8.9 2-2.8 2.5-2.1-1.1-2 .7-.4 1.2H9.5L9 20.6l-2-.9-2 1-2.8-2.9 1.1-2-.8-2L1.3 13V10l2.2-.8.9-2.1-1-2.1 2.8-2.5 2.1 1.1 1.2-.6ZM15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2M12 17h.01',
  moon:'M21 13a9 9 0 0 1-10-10 9.3 9.3 0 1 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5 20 20M20 4l-1.5 1.5M5.5 18.5 4 20',
  mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 1 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
  stop:'M5 5h14v14H5z',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  shield:'M12 2 3.5 5v6q.2 7 8.5 11 8.3-4 8.5-11V5ZM8.5 12l2.5 2.5 5-5',
  copy:'M9 8h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM16 5V4q0-1-1-1H4q-1 0-1 1v11q0 1 1 1h1',
  book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  lock:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  close:'M5 5l14 14M19 5 5 19',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'
};
function icon(el,key){el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[key]+'"/></svg>';}
document.querySelectorAll('[data-icon]').forEach(e=>icon(e,e.dataset.icon));
function readPref(key,fallback){try{return JSON.parse(localStorage.getItem('lss.'+key))??fallback;}catch{return fallback;}}
function pref(k,v){try{localStorage.setItem('lss.'+k,JSON.stringify(v));}catch{toast('ذخیره روی این مرورگر ممکن نیست.');}}
let toastTimer;
function toast(msg){$('#toast').textContent=msg;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,2700);}
function notice(msg=''){$('#notice').textContent=msg;$('#notice').hidden=!msg;}
function status(msg,ready=false){$('#status span').textContent=msg;$('#status').classList.toggle('ready',ready);}
function theme(dark){
  document.documentElement.classList.toggle('dark',dark);
  const title=dark?'حالت روشن':'حالت تیره';
  $('#theme').title=title;$('#theme').setAttribute('aria-label',title);
  icon($('#theme i'),dark?'sun':'moon');wave();
}
$('#theme').onclick=()=>{const d=!document.documentElement.classList.contains('dark');pref('dark',d);theme(d);};
let size=readPref('size',31),base=readPref('base','auto'),simulate=false;
const saved=new Set(readPref('saved',[])),history=[];
let corpus,names,current=null,group=[],cursor=0,source='',manual=false;
function wave(pcm){
  const canvas=$('canvas'),ctx=canvas.getContext('2d'),css=getComputedStyle(document.documentElement);
  ctx.clearRect(0,0,600,130);
  ctx.lineWidth=6;ctx.lineCap='round';
  for(let i=0;i<61;i++){
    let h=2+Math.pow(Math.abs(Math.sin(i*1.77)*Math.sin(i*.24)+.17*Math.cos(i*.7)),1.5)*(1-Math.abs(i-30)/31)*43;
    if(pcm){
      let peak=0;
      for(let j=Math.floor(i*pcm.length/61);j<(i+1)*pcm.length/61;j++) peak=Math.max(peak,Math.abs(pcm[j]));
      h=Math.min(60,3+peak*185);
    }
    ctx.strokeStyle=css.getPropertyValue(pcm?'--accent':'--soft');
    ctx.globalAlpha=pcm?.88:.50+.42*(1-Math.abs(i-30)/30);
    ctx.beginPath();ctx.moveTo(6+9.8*i,65-h);ctx.lineTo(6+9.8*i,65+h);ctx.stroke();
  }
}
theme(readPref('dark',false));
const resize=()=>document.documentElement.style.setProperty('--size',size+'px');
resize();
function reference(v){return 'سوره '+names[v.s-1]+'  ·  آیه '+num(v.n);}
function render(){
  const m=group[cursor],v=corpus.verses[m?.id],multiple=group.length>1;
  current=v;
  $('#verse').replaceChildren();
  $('#citation').textContent=v?reference(v):'';
  $('#citation').hidden=!v;
  $('#copyVerse').disabled=$('#pin').disabled=!v;
  $('#pin').setAttribute('aria-pressed',String(saved.has(v?.id)));
  $('#pin').title=saved.has(v?.id)?'حذف نشان':'نشان کردن آیه';
  $('#pin').setAttribute('aria-label',$('#pin').title);
  $('#paging').hidden=!v;
  const sample=source==='sample',suggested=m?.kind==='fuzzy'||m?.kind==='word';
  $('#type').textContent=sample?'نمونه':!v?'':multiple?num(group.length)+' جایگاه':suggested?'پیشنهاد احتمالی':m.kind?'تطابق متنی':'';
  $('#type').className='tag '+(sample?'':suggested||multiple?'maybe':'found');
  $('#type').hidden=!$('#type').textContent;
  $('#resultTitle').textContent=source==='search'?'نتیجه جست‌وجو':source==='live'?'آیه پیشنهادی':'متن آیه';
  let hint='';
  if(!v) hint=source==='search'?'عبارت مشابهی پیدا نشد. چند واژهٔ دیگر از آیه را امتحان کنید.':'با شنیدن عبارت قرآنی، آیهٔ پیشنهادی اینجا نمایش داده می‌شود.';
  else {
    const parts=v.tokens;
    if(m.end>m.start){
      const mark=document.createElement('mark');mark.textContent=parts.slice(m.start,m.end).join(' ');
      $('#verse').append(m.start?parts.slice(0,m.start).join(' ')+' ':'',mark,m.end<parts.length?' '+parts.slice(m.end).join(' '):'');
    }else $('#verse').textContent=v.text;
    $('#prev span').textContent=multiple?'گزینه قبلی':'آیه قبلی';
    $('#next span').textContent=multiple?'گزینه بعدی':'آیه بعدی';
    $('#prev').disabled=(multiple?cursor:v.id)===0;
    $('#next').disabled=multiple?cursor===group.length-1:v.id===corpus.verses.length-1;
    $('#position').textContent=multiple?num(cursor+1)+' از '+num(group.length):'';
    if(multiple) hint='این عبارت چند پاسخ دارد. برای تشخیص دقیق‌تر، بخش بیشتری از آیه را '+(source==='search'?'بنویسید.':'بخوانید.');
    else if(m.kind==='word') hint='یک واژه برای تأیید تلاوت کافی نیست.';
    else if(m.kind==='fuzzy') hint='تطابق تقریبی است. بخش رنگی را با گفتار مقایسه کنید.';
  }
  $('#hint').textContent=hint;$('#hint').hidden=!hint;
}
function display(matches,origin){
  group=matches;cursor=0;source=origin;render();
}
function example(){const v=corpus.verses.find(v=>v.s===13&&v.n===28);display([{id:v.id,start:v.tokens.length-5,end:v.tokens.length}],'sample');}
function page(delta){
  if(!current)return;
  if(group.length>1){cursor+=delta;render();}
  else display([{id:current.id+delta}],'browse');
}
$('#prev').onclick=()=>page(-1);$('#next').onclick=()=>page(1);
$('#pin').onclick=()=>{
  if(!current)return;
  if(saved.has(current.id))saved.delete(current.id);else saved.add(current.id);
  pref('saved',[...saved]);render();toast(saved.has(current.id)?'آیه نشان شد':'نشان برداشته شد');
};
async function copy(text){try{await navigator.clipboard.writeText(text);toast('کپی شد');}catch{toast('اجازهٔ کپی نداریم. متن را انتخاب کنید.');}}
$('#copyVerse').onclick=()=>copy(current.text+'\n'+reference(current));
$('#copyText').onclick=()=>copy($('#transcript').innerText);
$('#search').onsubmit=e=>{
  e.preventDefault();
  const q=$('#query').value.trim();
  if(!corpus || !q)return;
  manual=true;display(corpus.search(q),'search');
  if(running) toast('برای بازگشت به آیهٔ زنده، کادر جست‌وجو را پاک کنید.');
};
$('#query').oninput=()=>{
  if(!$('#query').value.trim() && manual){manual=false;restore();}
};
function restore(){
  if(!corpus)return;
  if(lastGroup.length)display(lastGroup,'live');
  else if(running||textPresent())display([],'live');
  else example();
}
$('#home').onclick=()=>{manual=false;$('#query').value='';restore();window.scrollTo({top:0,behavior:'smooth'});};

const modal=$('#modal'),content=$('#content');
function dialog(title,html){
  $('#modalTitle').textContent=title;content.innerHTML=html;modal.showModal();
}
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal && (e.clientX<modal.getBoundingClientRect().left||e.clientX>modal.getBoundingClientRect().right||e.clientY<modal.getBoundingClientRect().top||e.clientY>modal.getBoundingClientRect().bottom))modal.close();};
function collection(bookmarks){
  if(!corpus)return;
  const list=bookmarks?[...saved].reverse().map(id=>[{id}]):history;
  dialog(bookmarks?'آیه‌های نشان‌شده':'تاریخچه این صفحه',list.length?'':bookmarks?'برای نگه داشتن یک آیه، روی نشان کنار آن بزنید.':'پس از تشخیص گفتار، پیشنهادهای این جلسه اینجا می‌آیند.');
  for(const g of list){
    const v=corpus.verses[g[0].id];if(!v)continue;
    const item=document.createElement('button');item.className='entry';
    const text=document.createElement('span');text.lang='ar';text.textContent=v.text;
    item.append(reference(v)+(g.length>1?' و '+num(g.length-1)+' گزینه دیگر':''),text);
    item.onclick=()=>{modal.close();display(g,bookmarks?'browse':'live');};content.append(item);
  }
  if(!bookmarks && list.length){
    const clear=document.createElement('button');clear.className='textButton';clear.textContent='پاک کردن تاریخچه این جلسه';
    clear.onclick=()=>{history.length=0;modal.close();};content.append(clear);
  }
}
$('#saved').onclick=()=>collection(true);$('#history').onclick=()=>collection(false);
$('#help').onclick=()=>dialog('راهنمای آیه‌یاب',
  '<p>«شروع ضبط زنده» را بزنید و اجازهٔ میکروفون بدهید. در جمع، پیش از ضبط رضایت حاضران را بگیرید. چند واژهٔ پیوسته از هر جای آیه بخوانید و کمی مکث کنید.</p>'+
  '<p>دو مدل هم‌زمان صدا را می‌شنوند. در «متن گفتار» بین خروجی فارسی و عربی جابه‌جا شوید. نوشتهٔ کم‌رنگ موقت است. «توقف» میکروفون را می‌بندد و بخش پایانی را پردازش می‌کند.</p>'+
  '<p>عبارت رنگی بخشی از متن مرجع است. پیشنهاد تقریبی، برداشت معنایی از صحبت فارسی یا تأیید صحت قرائت نیست. برای عبارت‌های مشترک، گزینه‌های دیگر را هم ببینید.</p>'+
  '<p>برای جست‌وجوی تایپی، عبارت را بنویسید و جست‌وجو را بزنید. فایل صوتی کوتاه هم بدون ارسال به سرور قابل بررسی است. با شروع ضبط یا فایل جدید، متن قبلی جایگزین می‌شود.</p>'+
  '<p>در حالت خودکار، اگر عبارت پیدا نشد، با مکث یا پایان گفتار تا ۸ ثانیه از آخرین صدا در حافظهٔ موقت با مدل دوم فارسی بررسی می‌شود. این کار ممکن است چند ثانیه طول بکشد.</p>'+
  '<p>صوت روی دیسک ذخیره نمی‌شود. با بستن صفحه، متن و تاریخچه از دسترس خارج می‌شوند. نشان‌ها و تنظیمات در همین مرورگر می‌مانند.</p>');
$('#sources').onclick=()=>dialog('منابع و مدل‌ها',
  '<p>متن ۶۲۳۶ آیه به روایت حفص، بر پایهٔ نسخهٔ یونیکد <a href="assets/Hafs-README.md" target="_blank" rel="noopener">سعید حبیشان</a>، همراه با قلم <a href="assets/OFL-Amiri.txt" target="_blank" rel="noopener">امیری قرآن</a> و <a href="assets/OFL-Vazirmatn.txt" target="_blank" rel="noopener">وزیرمتن</a>.</p>'+
  '<p>موتور <a href="assets/TinyASR-LICENSE.txt" target="_blank" rel="noopener">TinyASR</a> و تشخیص گفتار Silero VAD در مرورگر اجرا می‌شوند. جست‌وجو بر اساس متن و شباهت تلفظ است.</p>'+
  '<p><a href="NOTICE.txt" target="_blank" rel="noopener">اطلاعیه‌های مجوز</a> · <a href="https://github.com/Ali-Tafakkor/LiveSpeechSeeker" target="_blank" rel="noopener noreferrer">کد منبع LiveSpeechSeeker</a></p>');
$('#settings').onclick=()=>{
  dialog('تنظیمات','<label for="base">مدل فارسی گویا</label><select id="base"><option value="auto">خودکار با بازبینی فارسی</option><option value="en-fa">دوزبانهٔ فارسی و انگلیسی</option><option value="fa">اختصاصی فارسی</option></select><small>مدل عربی هم‌زمان فعال است. در حالت خودکار، اگر تطابقی پیدا نشد، آخرین بخش در مکث با مدل اختصاصی هم بررسی می‌شود.</small><label for="size">اندازهٔ نوشتهٔ آیه</label><select id="size"><option value="26">کوچک</option><option value="31">معمولی</option><option value="39">درشت</option><option value="48">نمایش در جمع</option></select><label><input id="simulate" type="checkbox"> شبیه‌سازی ضبط زنده با فایل</label><small>فایل انتخابی با سرعت عادی از مسیر پردازش میکروفون می‌گذرد. صدا پخش نمی‌شود.</small>');
  $('#simulate').checked=simulate;$('#simulate').disabled=running||$('#record').disabled;
  $('#simulate').onchange=e=>simulate=e.target.checked;
  $('#size').value=size;$('#size').onchange=e=>{size=+e.target.value;resize();pref('size',size);};
  $('#base').value=base;$('#base').disabled=running||loading||$('#record').disabled;
  $('#base').onchange=e=>{base=e.target.value;pref('base',base);modal.close();loadModels();};
};
const empty=()=>({words:[],partial:[],ack:0});
let channels={fa:empty(),ar:empty()},language='fa',workers={},running=false,loading=false,stopping=false,
    seq=0,seconds=0,lastGroup=[],lastEvidence=null,stream,ctx,capture,reader,flush,cancelFile=false,serial=0;
const langs=['fa','ar'];
function textPresent(){return langs.some(l=>channels[l].words.length||channels[l].partial.length);}
function transcript(){
  const state=channels[language],box=$('#transcript');
  const visible=textPresent()||!!channels.review;
  $('#review').hidden=!channels.review;
  $('#tracks').hidden=!visible;$('#readout').classList.toggle('has-text',!!visible);
  const atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<55;
  const final=joinWords(state.words),draft=joinWords(state.partial);
  $('#transcript span').textContent=final;
  $('#transcript em').textContent=draft?' '+draft:final?'':'هنوز متنی در این زبان نیست.';
  $('#copyText').disabled=!(draft||final);
  if(atEnd)box.scrollTop=box.scrollHeight;
  for(const l of [...langs,'review']) $('#'+l).setAttribute('aria-pressed',String(language===l));
}
let follow=true;
for(const l of [...langs,'review']) $('#'+l).onclick=()=>{follow=false;language=l;transcript();};
function find(track,finished=false){
  const state=channels[track];
  const words=state.words.slice(-16).concat(state.partial).slice(-16);
  if(!words.length || !corpus)return;
  const text=joinWords(words),end=words.at(-1).end||state.ack*.2;
  if(text===state.seen && !finished)return;
  state.seen=text;
  const recent=joinWords(words.filter(w=>end-w.end<7).slice(-11));
  let results=corpus.search(recent,{live:true});
  const tail=words.slice(-5);
  if(words.length>5){
    const newer=corpus.search(joinWords(tail),{live:true});
    if(newer.length && newer[0].score>=17 && (!results.length||results[0].to<recent.split(/\s+/).length-2))results=newer;
  }
  if(!results.length)return;
  const best=results[0];
  const strength=best.score+(best.kind==='exact'?3:0)-(best.kind==='word'?7:0);
  const previous=lastEvidence;
  if(previous && (end<previous.end-1 || (end-previous.end<2.2 && strength<previous.strength-1))) return;
  if(!finished && state.partial.length && (strength<20 || results.length>1) && state.pending!==best.id){state.pending=best.id;return;}
  if(best.kind==='word' && (!finished && (words.length!==1 || state.partial.length)))return;
  // If the two recognizers disagree about the same time span, preserve both
  // plausible readings rather than letting worker completion order decide.
  if(previous && previous.track!==track && Math.abs(end-previous.end)<1.25 &&
     Math.abs(strength-previous.strength)<3 && !lastGroup.some(m=>m.id===best.id)){
    const ids=new Set(results.map(m=>m.id));
    results=results.concat(lastGroup.filter(m=>!ids.has(m.id))).sort((x,y)=>y.score-x.score||x.id-y.id);
  }
  lastEvidence={end,strength,track};lastGroup=results;
  if(follow && language!==track){
    language=track;transcript();
  }
  if(!manual) display(results,'live');
  if((finished || state.partial.length===0 || state.pending===best.id) && history[0]?.[0].id!==best.id){
    history.unshift(results);if(history.length>100)history.pop();
  }
  state.pending=best.id;
}
function clock(){
  const sec=Math.floor(seconds);
  $('time').textContent=num([Math.floor(sec/60),sec%60].map(x=>String(x).padStart(2,'0')).join(':'));
}
function reset(){
  rolling=[];checkedAt=lastSound=0;
  channels={fa:empty(),ar:empty()};seq=seconds=0;manual=false;lastGroup=[];lastEvidence=null;language='fa';follow=true;
  $('#query').value='';transcript();clock();wave();notice();
}
$('#clear').onclick=()=>{if(!running){reset();example();}};
function buttons(active){
  document.body.classList.toggle('running',active);
  $('#clear').disabled=active;
  $('#record').disabled=loading||stopping;
  $('#audioFile').disabled=active||loading;
  $('#record span').textContent=active?(stopping?'در حال تکمیل…':'توقف'):'شروع ضبط زنده';
  icon($('#record i'),active?'stop':'mic');
  $('#levels p').textContent=active?'در انتظار گفتار…':seconds?'گفتاری تشخیص داده نشد.':'منتظر شروع ضبط…';
}
function release(){
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  if(fileSource){fileSource.onended=null;fileSource.disconnect();fileSource=null;}
  capture?.disconnect();capture=null;
  ctx?.close().catch(()=>{});ctx=null;reader=null;
}
function ready(){
  loading=false;running=false;stopping=false;buttons(false);wave();
  status('مدل‌های فارسی و عربی آماده‌اند',true);
}
function failure(msg){
  cancelReview();
  serial++;release();cancelFile=true;running=loading=stopping=false;
  for(const w of Object.values(workers))w.terminate();
  workers={};buttons(false);notice(msg);status('مدل‌ها در دسترس نیستند. برای تلاش دوباره، ضبط را بزنید.');
}
async function loadModels(single=false){
  cancelReview();
  loading=true;notice();buttons(false);status('در حال آماده‌سازی مدل‌های گفتار…');
  const id=++serial;
  Object.values(workers).forEach(w=>w.terminate());workers={};
  const threads=single?1:Math.max(1,Math.min(3,Math.floor((navigator.hardwareConcurrency||4)/3)));
  try{
    await Promise.all(langs.map(l=>new Promise((resolve,reject)=>{
      const worker=workers[l]=new Worker('./speech.mjs',{type:'module'});
      const timeout=setTimeout(()=>reject(Error('Model load timeout')),45000);
      const err=e=>{
        if(id!==serial)return;
        console.error(e.message);clearTimeout(timeout);
        if(loading) reject(e);else failure('پردازش گفتار متوقف شد. برای بارگذاری دوباره، ضبط را بزنید.');
      };
      worker.onerror=err;
      worker.onmessage=({data})=>{
        if(id!==serial)return;
        if(data.op==='ready'){clearTimeout(timeout);resolve();return;}
        if(data.op==='failure'){err(data);return;}
        const s=channels[l];
        if(data.seq)s.ack=data.seq;
        if(data.events?.length || data.op==='done'){
          combine(s,data.events);
          if(data.op==='done'){s.partial=[];s.done=true;}
          if(follow && l==='fa' && language!=='fa' && (s.words.at(-1)?.end||0)>(lastEvidence?.end||0)+4) language='fa';
          transcript();find(l,s.done);
        }
        if(s.done && langs.every(k=>channels[k].done)) complete();
        else if(!stopping && (data.events?.some(e=>e.type==='commit') ||
          (l==='fa' && data.seq%5===0 && !channels.fa.partial.length && !channels.ar.partial.length))) review(false);
      };
      worker.postMessage({op:'init',language:l,weight:l==='fa'?(base==='fa'?'fa':'en-fa'):'ar',threads});
    })));
    if(id===serial) ready();
  }catch(e){
    if(id!==serial)return;
    if(threads>1)return loadModels(true);
    failure('بارگذاری مدل‌ها ناموفق بود. از نسخهٔ جدید مرورگر استفاده کنید و فایل‌های محلی را بررسی کنید.');
  }
}
// Keep only the last 40 200-ms packets. A slow verifier must never queue up
// or hold the microphone open after stop. No PCM is written to persistent storage.
let rolling=[],checkedAt=0,lastSound=0,reviewer=null,reviewBusy=false,reviewTimeout,fileSource=null;
function cancelReview(){
  reviewer?.terminate();reviewer=null;reviewBusy=false;clearTimeout(reviewTimeout);rolling=[];
}
function review(final){
  if(base!=='auto'||!rolling.length||cancelFile)return;
  if(reviewBusy)return true;
  const spoken=Math.max(...langs.map(l=>channels[l].words.at(-1)?.end||0));
  // If neither recognizer committed a word, let a short audible clip reach
  // the other acoustic model once. Never schedule retries on pure silence.
  const lastSpeech=spoken || (final ? lastSound : 0);
  if(!lastSpeech || seconds-lastSpeech>7.8 || lastSpeech<=checkedAt+.35 || (lastEvidence && lastSpeech-lastEvidence.end<3))return false;
  if(!final && ((reader && seconds<8) || backlog()>6 || lastSpeech<checkedAt+1.2 || seconds-lastSpeech<.4))return false;
  checkedAt=lastSpeech;
  const blocks=rolling.slice();
  reviewBusy=true;
  const id=serial;
  function finishReview(failed=false){
    if(id!==serial||!reviewBusy)return;
    clearTimeout(reviewTimeout);reviewBusy=false;
    if(failed){cancelReview();notice('بازبینی دوم در دسترس نبود. نتیجهٔ دو مدل زنده حفظ شد.');}
    if(langs.every(l=>channels[l].done))complete();
  }
  reviewTimeout=setTimeout(()=>finishReview(true),25000);
  try{
    const fresh=!reviewer;
    const w=reviewer??=new Worker('./speech.mjs',{type:'module'});
    const run=()=>{
      w.postMessage({op:'begin'});
      for(const pcm of blocks)w.postMessage({op:'pcm',pcm});
      w.postMessage({op:'finish'});
      blocks.length=0;
    };
    const state=empty();
    const evidence=reviewEvidence(corpus.search);
    w.onerror=()=>finishReview(true);
    w.onmessage=({data})=>{
      if(w!==reviewer||id!==serial)return;
      if(data.op==='ready')return run();
      if(data.op==='failure')return finishReview(true);
      combine(state,data.events);
      if(data.op!=='done'){
        if(data.events?.length && state.partial.length){
          const draft=joinWords(state.words.concat(state.partial).slice(-12));
          evidence.draft(draft);
        }
        return;
      }
      state.partial=[];
      if(state.words.length){channels.review=state;transcript();}
      const result=evidence.finish(joinWords(state.words.slice(-12)));
      if(result[0]?.score>=18 && (!lastEvidence||lastEvidence.end<lastSpeech-3)){
        lastEvidence={end:lastSpeech,strength:result[0].score,track:'review'};
        lastGroup=result;
        if(follow){language='review';transcript();}
        if(!manual)display(result,'live');
        if(history[0]?.[0].id!==result[0].id)history.unshift(result);
        if(history.length>100)history.pop();
        if(!manual)toast('پیشنهاد از بازبینی فارسی');
      }
      finishReview();
    };
    if(fresh)w.postMessage({op:'init',language:'fa',weight:'fa',threads:Math.max(1,Math.min(3,Math.floor((navigator.hardwareConcurrency||4)/3)))});
    else run();
    return true;
  }catch{finishReview(true);return false;}
}
function complete(){
  if(review(true)){status('بازبینی بخش پایانی با مدل اختصاصی فارسی…',true);return;}
  if(lastGroup.length && history[0]?.[0].id!==lastGroup[0].id)history.unshift(lastGroup);
  if(history.length>100)history.pop();
  rolling=[];release();ready();
  if(textPresent()&&!lastGroup.length&&!manual)$('#hint').textContent='تطابق روشنی پیدا نشد. چند واژهٔ دیگر بخوانید یا جست‌وجوی دستی را امتحان کنید.';
}
function begin(){
  reset();running=true;stopping=false;cancelFile=false;buttons(true);display([],'live');
  for(const l of langs)workers[l].postMessage({op:'begin'});
}
const backlog=()=>seq-Math.min(...langs.map(l=>channels[l].ack));
function feed(pcm){
  if(!pcm.length||!running)return;
  seq++;seconds+=pcm.length/16000;clock();wave(pcm);
  if(base==='auto'){
    rolling.push(pcm);if(rolling.length>40)rolling.shift();
    let energy=0;
    for(const value of pcm) energy+=value*value;
    if(energy>pcm.length*.0001)lastSound=seconds;
  }
  for(const l of langs) workers[l].postMessage({op:'pcm',pcm,seq});
  if(!reader&&!stopping){
    if(backlog()>80){notice('دستگاه از صدا عقب افتاد. برای حفظ متن، ضبط متوقف شد.');stop();}
    else status(backlog()>14?'پردازش از صدا عقب افتاده است…':fileSource?'شبیه‌سازی ضبط زنده با فایل…':reviewBusy?'شنیدن و بازبینی فارسی…':'در حال شنیدن با میکروفون…',true);
  }
}
function finish(){
  stopping=true;buttons(true);status('در حال تکمیل متن و جست‌وجوی آیه…');
  for(const l of langs)workers[l].postMessage({op:'finish'});
}
async function stop(){
  if(stopping||!running)return;
  stopping=true;buttons(true);
  if(reader){cancelFile=true;return;}
  const id=serial;
  if(capture){
    await new Promise(resolve=>{flush=resolve;capture.port.postMessage('flush');setTimeout(resolve,450);});
    flush=null;
  }
  if(id!==serial)return;
  release();finish();
}
async function attachCapture(input){
  if(ctx.sampleRate!==16000)throw Error('Unsupported sample rate');
  await ctx.audioWorklet.addModule('./capture.js');
  capture=new AudioWorkletNode(ctx,'local-capture',{channelCount:1,channelCountMode:'explicit'});
  capture.port.onmessage=({data})=>{if(data===null)flush?.();else feed(data);};
  capture.onprocessorerror=()=>failure('دریافت صدا متوقف شد. ضبط را دوباره شروع کنید.');
  begin();
  input.connect(capture).connect(ctx.destination);
}
async function record(){
  if(running)return stop();
  if(!workers.fa)return loadModels();
  if(!navigator.mediaDevices?.getUserMedia)return notice('میکروفون در این مرورگر فعال نیست. نشانی محلی را در مرورگر دارای مجوز میکروفون باز کنید.');
  $('#record').disabled=$('#audioFile').disabled=true;notice();
  status('در انتظار دسترسی به میکروفون…');
  try{
    ctx=new AudioContext({sampleRate:16000});
    await ctx.resume();
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,autoGainControl:true,noiseSuppression:true},video:false});
    stream.getAudioTracks()[0].onended=()=>{notice('ارتباط با میکروفون قطع شد.');stop();};
    await attachCapture(ctx.createMediaStreamSource(stream));
    status('در حال شنیدن با میکروفون…',true);
  }catch(e){
    release();ready();
    notice(e.name==='NotAllowedError'?'مجوز میکروفون داده نشد. در تنظیمات این صفحه دسترسی را فعال کنید یا فایل صوتی انتخاب کنید.':e.name==='NotFoundError'?'میکروفونی پیدا نشد. یک فایل صوتی را امتحان کنید.':'میکروفون در دسترس نیست. تنظیمات صدا را بررسی کنید یا فایل صوتی انتخاب کنید.');
  }
}
$('#record').onclick=record;
$('#audioFile').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||loading||running)return;
  if(file.size>32*1024*1024)return notice('برای این نسخه فایلی تا ۳۲ مگابایت انتخاب کنید.');
  $('#record').disabled=$('#audioFile').disabled=true;
  const id=serial;
  try{
    status('در حال خواندن فایل روی دستگاه…');
    if(simulate){ctx=new AudioContext({sampleRate:16000});await ctx.resume();}
    const decoder=new OfflineAudioContext(1,1,16000);
    const data=await decoder.decodeAudioData(await file.arrayBuffer());
    if(id!==serial)return;
    if(data.duration>600){release();ready();return notice('برای این نسخه، فایل تا ۱۰ دقیقه انتخاب کنید.');}
    if(simulate){
      fileSource=ctx.createBufferSource();fileSource.buffer=data;
      await attachCapture(fileSource);
      fileSource.onended=stop;fileSource.start();return;
    }
    const samples=new Float32Array(data.length);
    for(let c=0;c<data.numberOfChannels;c++){
      const chan=data.getChannelData(c);
      for(let i=0;i<samples.length;i++)samples[i]+=chan[i]/data.numberOfChannels;
    }
    reader=true;begin();
    for(let i=0;i<samples.length&&!cancelFile;i+=3200){
      while(backlog()>=5&&!cancelFile) await new Promise(r=>setTimeout(r,20));
      if(id!==serial||cancelFile)break;
      // A subarray would clone the entire decoded file on each postMessage.
      feed(samples.slice(i,i+3200));
      status('پردازش فایل صوتی روی دستگاه  ·  '+num(Math.floor(i*100/samples.length))+'٪',true);
    }
    if(id===serial)finish();
  } catch(e){release();ready();notice('این فایل خوانده نشد. فایل WAV یا MP3 دیگری را امتحان کنید.');}
};
window.addEventListener('pagehide',()=>{serial++;cancelFile=true;cancelReview();release();Object.values(workers).forEach(w=>w.terminate());});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
async function boot(){
  try{
    const data=await (await fetch('./assets/hafs.json')).json();
    if(data.rows.length!==6236 || data.names.length!==114)throw Error('Hafs data missing');
    names=data.names;corpus=indexCorpus(data.rows);
    example();$('#search button').disabled=false;
    await loadModels();
  }catch(e){notice('متن کامل قرآن بارگذاری نشد. فایل‌های محلی را بررسی کنید.');status('خطا در آماده‌سازی');}
}
boot();
