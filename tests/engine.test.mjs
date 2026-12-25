import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createEngine,combine,joinWords} from '../web/recognizer.mjs';
const asset=name=>readFileSync(new URL('../web/assets/'+name,import.meta.url));
test('partial text is revised, not appended to final words',()=>{
  const s={words:[],partial:[]};
  combine(s,[{type:'partial',open:[{text:'یک'}],tail:[]},{type:'partial',open:[{text:'دو'}],tail:[]}]);
  assert.equal(joinWords(s.partial),'دو');
  combine(s,[{type:'commit',words:[{text:'سه'},{text:'.',join:true}]}]);
  assert.equal(joinWords(s.words),'سه.');assert.deepEqual(s.partial,[]);
});
for(const weight of ['ar','en-fa','fa'])test('real WASM loads '+weight+' and can finish two silent sessions',async()=>{
  const engine=await createEngine(asset('tinyasr.wasm'),gunzipSync(asset(weight+'.tzf.gz')),gunzipSync(asset('vad.gz')),weight==='ar'?'ar':'fa');
  for(let run=0;run<2;run++){
    engine.begin();
    const transcript={words:[],partial:[]};
    for(let i=0;i<5;i++)combine(transcript,engine.push(new Float32Array(3200)));
    combine(transcript,engine.end());
    assert.equal(joinWords(transcript.words),'');
  }
});
