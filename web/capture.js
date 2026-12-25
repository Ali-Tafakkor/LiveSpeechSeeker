class LocalCapture extends AudioWorkletProcessor {
  constructor(){
    super();
    this.on=true;
    this.block=new Float32Array(3200);
    this.used=0;
    this.port.onmessage=()=>{
      this.on=false;
      if(this.used) this.port.postMessage(this.block.slice(0,this.used));
      this.port.postMessage(null);
    };
  }
  process(inputs){
    if(!this.on) return false;
    const samples=inputs[0]?.[0];
    if(samples) for(const f of samples){
      this.block[this.used++]=f;
      if(this.used===this.block.length){
        this.port.postMessage(this.block,[this.block.buffer]);
        this.block=new Float32Array(3200);
        this.used=0;
      }
    }
    return true;
  }
}
registerProcessor('local-capture',LocalCapture);
