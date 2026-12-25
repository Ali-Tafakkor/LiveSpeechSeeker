import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {indexCorpus,normal,reviewEvidence} from '../web/search.mjs';
const bytes=readFileSync(new URL('../web/assets/hafs.json',import.meta.url));
const {rows,names}=JSON.parse(bytes);
const {search,verses}=indexCorpus(rows);
const ids=(s,live=false)=>search(s,{live}).map(m=>rows[m.id].slice(0,2).join(':'));
test('pinned reference, chapter indexes and non-destructive presentation',()=>{
  assert.equal(rows.length,6236);assert.equal(names.length,114);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'258e98730df993e14b3e492214b3e9d40c903aac75eb3692422360b6e66f3f9e');
  for(const v of verses){assert.equal(v.tokens.join(' '),rows[v.id][2]);assert.ok(v.key.length);}
});
test('a short distinctive word and a common word have different outcomes',()=>{
  assert.deepEqual(ids('فسیکفیکهم',true),['2:137']);
  assert.deepEqual(ids('کوثر',true),['108:1']);
  assert.equal(ids('الله',true).length,0);
  assert.ok(ids('الله').length>500);
});
test('excerpt in the middle of a long verse preserves full text and phrase',()=>{
  const [m]=search('لا تاخذه سنه ولا نوم');
  assert.deepEqual(rows[m.id].slice(0,2),[2,255]);
  assert.equal(normal(verses[m.id].tokens.slice(m.start,m.end).join(' ')),'لا تاخذه سنه ولا نوم');
  assert.ok(m.start>0 && m.end<verses[m.id].tokens.length);
});
test('repetition remains ambiguous',()=>{
  assert.equal(ids('فبای الاء ربکما تکذبان').length,31);
  assert.deepEqual(ids('مع العسر یسرا'),['94:5','94:6']);
  assert.deepEqual(ids('ان الله مع الصابرین'),['2:153','8:46']);
  assert.deepEqual(ids('در این آیه می‌خوانیم که ان الله معصابرین و باید صبور باشیم',true),['2:153','8:46']);
});
test('Persian spelling and phonetic confusion, spacing and ASR mistakes',()=>{
  for(const [phrase,id] of [['بذکرالله تطمئن القلوب','13:28'],['الله نور السماوات والارض','24:35'],
    ['قل هو الله اهد','112:1'],['ایاک نعبد و ایاک نستعین','1:5'],['الا به ذکرالله حتما القلوب','13:28'],
    ['لاتأخوزهی سن ولانا وام','2:255'],['انا اعطیناک الکوثر','108:1']]) assert.equal(ids(phrase,true)[0],id,phrase);
});
test('ordinary speech, silence and garbage should not cause verse selection',()=>{
  for(const s of ['','؟','۱ ۲ ۳','می‌خواهیم درباره برنامه هفته آینده با هم صحبت کنیم','برای جلسه هفته بعد بهتر است امروز هماهنگ کنیم','در مورد سوره بقره صحبت کنیم','امروز هوا خیلی خوب است','به نظر شما چه کار کنیم','سلام دوستان عزیز وقت شما بخیر','جلسه را با نام خدا آغاز می کنیم'])assert.deepEqual(ids(s,true),[],s);
});
test('Persian review recovers a stable phrase lost at finalization, never a lone draft',()=>{
  const weak='آن معلوصر یسرا پیش';
  assert.deepEqual(ids(weak,true),[]);
  const once=reviewEvidence(search);
  once.draft('آن مع العصر یسراء');
  assert.deepEqual(once.finish(weak),[]);
  const stable=reviewEvidence(search);
  stable.draft('آن مع العصر یسراء');
  stable.draft('آن مع العصر یسرا');
  assert.deepEqual(stable.finish(weak).map(m=>rows[m.id].slice(0,2).join(':')).sort(),['94:5','94:6']);
  assert.deepEqual(stable.finish('لا تاخذه سنه ولا نوم').map(m=>rows[m.id].slice(0,2)),[[2,255]]);
});
