// TinyASR ABI, revision 9511b372. One isolated model per language.
const utf8 = new TextDecoder();
const bytes = new TextEncoder();

export async function createEngine(wasm, weights, vad, language, threads=1) {
  const env={now:()=>performance.now()/1000};
  let control;
  if(threads>1) {
    env.memory=new WebAssembly.Memory({initial:1024,maximum:8192,shared:true});
    control=new Int32Array(new SharedArrayBuffer(64));
    env.parallel_for=(count,fn,ctx)=>{
      control.set([count,fn,ctx,0,0],1);
      Atomics.add(control,0,1);
      Atomics.notify(control,0);
      for(let i; (i=Atomics.add(control,4,1))<count;) api.tinyasr_web_task(fn,ctx,i);
      for(let spins=0;;spins++){
        const done=Atomics.load(control,5);
        if(done===threads-1) break;
        if(spins>1500 && Atomics.wait(control,5,done,4000)==='timed-out') throw Error("ASR worker timeout");
      }
    };
  }
  const {instance,module} = await WebAssembly.instantiate(wasm,{env});
  const api=instance.exports;
  const memory=env.memory||api.memory;
  if(control) {
    await Promise.all(Array.from({length:threads-1},()=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./helper.js',import.meta.url));
      const stack=api.tinyasr_alloc(1048576), tls=api.tinyasr_alloc(api.__tls_size.value);
      if(!stack || !tls) return reject(Error("Worker allocation failed"));
      worker.onmessage=resolve;
      worker.onerror=reject;
      worker.postMessage({module,memory,control,top:stack+1048576,tls});
    })));
  }
  const alloc = data => {
    const ptr=api.tinyasr_alloc(data.byteLength);
    if (!ptr) throw Error("Out of memory");
    new Uint8Array(memory.buffer,ptr,data.byteLength).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
    return ptr;
  };
  const read = ptr => {
    if(!ptr) throw Error("Empty ASR response");
    const buffer=new Uint8Array(memory.buffer,ptr), end=buffer.indexOf(0);
    if(end<0) throw Error("Invalid ASR response");
    return utf8.decode(buffer.slice(0,end));
  };
  const w=alloc(weights), v=alloc(vad), e=alloc(new Uint8Array(512));
  const model=api.tinyasr_load(w,weights.length,v,vad.length,e,512);
  if(!model) throw Error(read(e));
  if(control) api.tinyasr_set_parallel_for(model,api.tinyasr_web_parallel_for(),0,threads);
  api.tinyasr_dealloc(w,weights.length);
  api.tinyasr_dealloc(v,vad.length);
  api.tinyasr_dealloc(e,512);
  const lang=alloc(bytes.encode(language+"\0"));
  let session=0;
  return {
    begin(){
      if(session) api.tinyasr_session_free(session);
      session=api.tinyasr_session_new(model,lang,lang,api.tinyasr_clock(),2,1);
      if(!session) throw Error("Cannot open ASR session");
    },
    push(chunk){
      if(!session) throw Error("Inactive session");
      const p=alloc(chunk);
      try {return JSON.parse(read(api.tinyasr_session_push(session,p,chunk.length)));}
      finally {api.tinyasr_dealloc(p,chunk.byteLength);}
    },
    end(){
      try {return JSON.parse(read(api.tinyasr_session_finish(session)));}
      finally {api.tinyasr_session_free(session); session=0;}
    }
  };
}

export function joinWords(words){
  return words.map((w,i)=> (i && !w.join ? ' ' : '')+w.text).join('').trim();
}
export function combine(state, events) {
  for(const evt of events) {
    if(evt.type==='commit') {state.words.push(...evt.words);state.partial=[];}
    if(evt.type==='replace') {state.words=evt.words;state.partial=[];}
    if(evt.type==='partial') state.partial=[...evt.open,...evt.tail];
  }
  return state;
}
