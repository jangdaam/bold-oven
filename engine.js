'use strict';
const Oven = (() => {
  const fields = [
    {name:'투입량',unit:'kg',source:'투입단위',factors:{g:.001,kg:1}},
    {name:'온도',unit:'°C',factors:{'°C':1}},
    {name:'시간',unit:'초',source:'시간단위',factors:{'초':1,'분':60}}
  ];
  function editions(o) {
    return KIT.standards.filter(s=>['품목','맛','설비'].every(k=>s[k]===o[k]));
  }
  function compare(o,logs) {
    const valid=editions(o).filter(s=>s.시작일<=o.생산일 && o.생산일<=s.종료일);
    const spec=valid.length===1?valid[0]:null;
    const records=logs.filter(r=>r.회차===o.회차);
    const metrics=fields.map(f=>{
      const base={name:f.name,unit:f.unit,raw:'—',value:null,delta:null,status:'보류',spec};
      if(records.length!==1)return {...base,reason:records.length?'운전 기록 중복':'운전 기록 없음'};
      const r=records[0], unit=f.source?r[f.source]:f.unit, raw=r[f.name]?.trim();
      base.raw=raw?raw+' '+unit:'미기록';
      if(!raw)return {...base,reason:f.name+' 누락'};
      if(!Object.hasOwn(f.factors,unit))return {...base,reason:f.name+' 단위 미상'};
      const value=Number(raw)*f.factors[unit];
      if(!Number.isFinite(value))return {...base,reason:'숫자 형식 확인'};
      base.value=+value.toFixed(6);
      if(!spec)return {...base,reason:valid.length?'적용 기간 중복':'기준 없음'};
      const lo=Number(spec[f.name+'하한']), hi=Number(spec[f.name+'상한']);
      const delta=+(value<lo?value-lo:value>hi?value-hi:0).toFixed(6);
      return {...base,lo,hi,delta,status:delta?'점검':'정상',reason:delta<0?'하한 미달':delta>0?'상한 초과':'범위 안'};
    });
    const status=metrics.some(m=>m.status==='보류')?'보류':metrics.some(m=>m.status==='점검')?'점검':'정상';
    return {metrics,spec,valid,status,records};
  }
  // Character pairs match Korean inflections; concept terms link the manual's wording to operator queries.
  const synonyms=[['시간','시각','타이머','분간'],['높','넘','초과','길','늦','오래','상한'],['낮','미달','짧','부족','하한'],['온도','열도'],['굽','가열','굽기'],['빠진','누락','비어'],['대조','비교','확인']];
  function tokens(text){
    const words=text.toLowerCase().match(/[가-힣a-z0-9]+/g)||[];
    const out=new Map();
    function add(k,w){out.set(k,(out.get(k)||0)+w)}
    for(const word of words){
      add(word,1);
      for(let i=1;i<word.length;i++)add(word.slice(i-1,i+1),.65);
    }
    synonyms.forEach((set,i)=>{if(set.some(t=>text.includes(t)))add('@'+i,2)});
    return out;
  }
  const indexed=KIT.documents.map(doc=>({doc,terms:tokens(doc.원문)}));
  function search(o,metric,query){
    const terms=tokens(query), matched=indexed.filter(({doc:d})=>d.품목===o.품목 && d.설비===o.설비 && d.항목===metric);
    const idf=t=>1+Math.log((indexed.length+1)/(1+indexed.filter(x=>x.terms.has(t)).length));
    function norm(v){return Math.sqrt([...v].reduce((s,[t,n])=>s+(n*idf(t))**2,0))}
    // Fold the query into the four-dimensional LSI space fitted on the kit paragraphs and sample expressions.
    const vector=[0,0,0,0];
    for(const [term,weight] of terms){
      const projection=Object.hasOwn(SEARCH_INDEX.terms,term)?SEARCH_INDEX.terms[term]:null;
      if(projection)projection.forEach((v,i)=>{vector[i]+=weight*v});
    }
    const length=Math.hypot(...vector)||1;
    return matched.map(({doc,terms:v})=>{
      const dot=[...terms].reduce((s,[t,n])=>s+n*(v.get(t)||0)*idf(t)**2,0);
      const lexical=dot/(norm(terms)*norm(v)||1);
      const latent=SEARCH_INDEX.docs[doc.문서].reduce((s,x,i)=>s+x*vector[i]/length,0);
      return {doc,score:lexical*.4+Math.max(0,latent)*.6};
    }).filter(x=>!query.trim()||x.score>0).sort((a,b)=>b.score-a.score);
  }
  return {fields,editions,compare,search};
})();
