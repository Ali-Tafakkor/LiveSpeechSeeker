import { createEngine } from './recognizer.mjs';
let engine;
async function resource(name,gzip=false){
  const response=await fetch('./assets/'+name);
  if(!response.ok) throw Error("Missing "+name);
  const out=gzip? new Response(response.body.pipeThrough(new DecompressionStream('gzip'))) : response;
  return new Uint8Array(await out.arrayBuffer());
}
self.onmessage=async ({data})=>{
  try {
    if(data.op==='init'){
      const threads=self.crossOriginIsolated ? data.threads : 1;
      const inputs=await Promise.all([resource(threads>1?'tinyasr-mt.wasm':'tinyasr.wasm'),resource(data.weight+'.tzf.gz',true),resource('vad.gz',true)]);
      engine=await createEngine(...inputs,data.language,threads);
      postMessage({op:'ready'});
    }
    if(data.op==='begin') engine.begin();
    if(data.op==='pcm') postMessage({op:'events',events:engine.push(data.pcm),seq:data.seq});
    if(data.op==='finish') postMessage({op:'done',events:engine.end()});
  }catch(err){postMessage({op:'failure',message:err.message});}
};
