// Count all within-verse windows, including duplicates. This is lexical
// ambiguity of the reference only, independent of the speech models.
import {readFileSync} from 'node:fs';
import {normal} from '../web/search.mjs';
const {rows}=JSON.parse(readFileSync(new URL('../web/assets/hafs.json',import.meta.url)));
const verses=rows.map(([, ,text])=>normal(text).split(' ').filter(Boolean));
for(const n of [1,2,3,4,5]){
  const phrases=new Map();
  for(const [id,words] of verses.entries()){
    for(let i=0;i<=words.length-n;i++){
      const key=words.slice(i,i+n).join('');
      if(!phrases.has(key))phrases.set(key,{id,count:0,shared:false});
      const stat=phrases.get(key);
      stat.count++;
      if(id!==stat.id)stat.shared=true;
    }
  }
  let windows=0,unique=0;
  for(const p of phrases.values()){
    windows+=p.count;
    if(!p.shared)unique+=p.count;
  }
  console.log(JSON.stringify({words:n,windows,unique,percent:+(100*unique/windows).toFixed(2)}));
}
