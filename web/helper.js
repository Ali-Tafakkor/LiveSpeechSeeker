// Worker-local stack and TLS, shared weight memory. The parent waits for every
// participant before releasing each temporary TinyASR task context.
onmessage=({data:{module,memory,control,top,tls}})=>{
  const api=new WebAssembly.Instance(module,{env:{memory,now:()=>performance.now()/1000,
    parallel_for(){throw Error('Nested parallel task');}}}).exports;
  api.__stack_pointer.value=top;
  api.__wasm_init_tls(tls);
  let epoch=0;
  postMessage(true);
  while(true) {
    let next;
    for(let spins=0; (next=Atomics.load(control,0))===epoch; spins++)
      if(spins>1500) Atomics.wait(control,0,epoch);
    epoch=next;
    const count=control[1],fn=control[2],ctx=control[3];
    for(let i; (i=Atomics.add(control,4,1))<count;) api.tinyasr_web_task(fn,ctx,i);
    Atomics.add(control,5,1);
    Atomics.notify(control,5);
  }
};
