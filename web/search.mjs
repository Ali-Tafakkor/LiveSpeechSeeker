// The reference is immutable. All transformations below apply to search keys only.
export function normal(s) {
  return s.normalize('NFC').replace(/(?:ـ|\u00a0)ٰ/g,'ا').replace(/وٰ/g,'ا')
    .replace(/[\p{M}ـ۞۩ۥۦ]/gu,'').replace(/[أآإٱ]/g,'ا')
    .replace(/[یىئ]/g,'ي').replace(/ک/g,'ك').replace(/ة/g,'ه').replace(/ؤ/g,'و')
    .replace(/ءا/g,'ا').replace(/[^ابتثجحخدذرزسشصضطظعغفقكلمنهويءپچژگ ]/gu,' ')
    .trim().replace(/ +/g,' ').replace(/الرحمان/g,'الرحمن').replace(/الاه(?= |$)/g,'اله')
    .replace(/ذالك/g,'ذلك').replace(/هاذا/g,'هذا').replace(/لاكن/g,'لكن');
}
function sounds(s) {
  return s.replace(/[ثص]/g,'س').replace(/[ذضظ]/g,'ز').replace(/ط/g,'ت')
    .replace(/ح/g,'ه').replace(/غ/g,'ق').replace(/ع/g,'ا').replace(/ء/g,'ا');
}
function splitText(s) {
  const tokens=s.split(/ +/);
  const offsets=[0];
  let key='';
  for(const token of tokens){
    key+=normal(token).replaceAll(' ','');
    offsets.push(key.length);
  }
  return {tokens,offsets,key,phon:sounds(key)};
}
const grams=s=>{const a=new Set();for(let i=2;i<s.length;i++) a.add(s.slice(i-2,i+1));return a;};
function edges(text,l,r) {
  let start=0,end=text.offsets.length-1;
  while(start<end-1 && text.offsets[start+1]<=l) start++;
  while(end>start+1 && text.offsets[end-1]>=r) end--;
  return [start,end];
}
function hit(v,q,l,r,a,b,score,quality,kind){
  const [start,end]=edges(v,l,r),[from,to]=edges(q,a,b);
  return {id:v.id,start,end,from,to,matched:q.tokens.slice(from,to).join(' '),score,quality,kind};
}
function exact(v,q) {
  let at=-1;
  while((at=v.key.indexOf(q.key,at+1))>=0){
    if(v.offsets.includes(at) && v.offsets.includes(at+q.key.length))
      return hit(v,q,at,at+q.key.length,0,q.key.length,2*q.key.length,1,'exact');
  }
}
// Local alignment with free ends. The query may start inside a verse, or include
// conversational speech before and after the quotation. Preserve both source spans.
function align(v,q,scratch) {
  const width=v.key.length+1;
  const {row,origin}=scratch;
  row.fill(0,0,width);
  let high=0,end=0,last=0,first=0;
  for(let i=1;i<=q.key.length;i++){
    let diag=0,diagFrom=0;
    const code=q.key.charCodeAt(i-1),sound=q.phon.charCodeAt(i-1);
    for(let j=1;j<width;j++){
      const above=row[j], left=row[j-1],upFrom=origin[j];
      const pair=code===v.key.charCodeAt(j-1)?10:sound===v.phon.charCodeAt(j-1)?8:-9;
      let value=diag+pair,source=diag>0?diagFrom:(i-1)*width+j-1;
      if(above-8>value) {value=above-8;source=upFrom;}
      if(left-8>value) {value=left-8;source=origin[j-1];}
      row[j]=Math.max(0,value);origin[j]=source;
      diag=above;diagFrom=upFrom;
      if(value>=high) {high=value;end=j;last=i;first=source;}
    }
  }
  const begin=first%width, at=Math.floor(first/width);
  const size=Math.max(end-begin,last-at),quality=high/(size*10);
  if(size<7 || quality<(size>=15?.54:size>=11?.66:.82)) return;
  const [s,t]=edges(v,begin,end),[a,b]=edges(q,at,last);
  const overhang=(end===v.offsets[t]?0:v.offsets[t]-end)+(begin-v.offsets[s]);
  const extra=q.offsets[b]-last+at-q.offsets[a];
  if(t-s<2 || (size<10 && (overhang+extra>1 || b-a<2)) ||
     (size<12 && overhang+extra>3) || (overhang+extra>size*.46)) return;
  const score=high/5-(overhang+extra)*1.2 - Math.min(5,(q.key.length-last)*.24);
  if(score<14) return;
  const kind=high===size*10 && !overhang && !extra ? 'fragment':'fuzzy';
  return hit(v,q,begin,end,at,last,score,quality,kind);
}

export function indexCorpus(rows){
  const verses=rows.map(([s,n,text],id)=>({...splitText(text),id,s,n,text}));
  const inverted=new Map(),scratch={row:new Int32Array(2048),origin:new Int32Array(2048)};
  for(const v of verses){
    if(v.key.length>=scratch.row.length) throw Error("Verse exceeds alignment buffer");
    for(const g of grams(v.phon)){
      if(!inverted.has(g)) inverted.set(g,[]);
      inverted.get(g).push(v.id);
    }
  }
  function search(raw,{live=false}={}){
    const cleaned=normal(raw).split(' ').slice(-16).join(' ').slice(-110);
    const q=splitText(cleaned);
    if(!q.key || (live && q.key.length<4)) return [];
    const found=[];
    for(const v of verses){
      const match=exact(v,q);
      if(match) found.push(match);
    }
    // A speaker may omit the article in a single-word query, e.g. کوثر.
    if(!found.length && q.tokens.length===1 && q.key.length>=4){
      const prefixed=splitText('ال'+q.key);
      for(const v of verses){
        const match=exact(v,prefixed);
        if(match)found.push({...match,matched:cleaned,score:q.key.length*2});
      }
    }
    if(found.length){
      if(live && q.tokens.length===1 && (found.length>4 || (q.key.length<5 && found.length!==1))) return [];
      if(live && q.key.length<8 && found.length>5) return [];
      if(q.tokens.length===1) for(const m of found) m.kind='word';
      return found;
    }
    if(q.key.length<7) return [];
    const scores=new Float32Array(verses.length), candidates=[];
    for(const gram of grams(q.phon)){
      const list=inverted.get(gram);
      if(!list) continue;
      const weight=Math.log(1+verses.length/list.length);
      for(const id of list){
        if(scores[id]===0) candidates.push(id);
        scores[id]+=weight;
      }
    }
    candidates.sort((a,b)=>scores[b]-scores[a]);
    for(const id of candidates.slice(0,115)){
      const match=align(verses[id],q,scratch);
      if(!match) continue;
      if(live && match.kind==='fuzzy' && (match.score<17 || (match.quality<.77 && match.score<20))) continue;
      found.push(match);
    }
    found.sort((a,b)=>b.score-a.score||a.id-b.id);
    if(!found.length) return [];
    const best=found[0];
    const close=found.filter(m=>m.score>=best.score-Math.min(3,best.score*.1));
    // Outside context can accidentally break ties. Recover every occurrence of
    // the same bounded passage, including occurrences outside the shortlist.
    const v=verses[best.id];
    const segment=splitText(v.tokens.slice(best.start,best.end).join(' '));
    const included=new Set(close.map(x=>x.id));
    for(const other of verses){
      if(included.has(other.id))continue;
      const same=exact(other,segment);
      if(same) close.push({...best,id:other.id,start:same.start,end:same.end});
    }
    return close.sort((a,b)=>b.score-a.score||a.id-b.id);
  }
  return {verses,search};
}

// Streaming decoders may rewrite recognizable words on the final pass.
// A single partial prediction is never sufficient for a fallback.
export function reviewEvidence(search){
  let previous,stable=[];
  return {
    draft(text){
      const matches=search(text,{live:true});
      if(matches[0]?.score>=20 && matches[0].id===previous)stable=matches;
      previous=matches[0]?.id;
    },
    finish(text){
      const matches=search(text,{live:true});
      return matches.length?matches:stable;
    }
  };
}
