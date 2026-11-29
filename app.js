'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='bold.oven.workbook.v1';
function read(){try{const s=JSON.parse(localStorage.getItem(key));if(s&&Array.isArray(s.added)&&Array.isArray(s.notes))return s}catch{}return {added:[],notes:[]}}
let db=read(), id='B03', product='에그롤', tab=0, filter='전체', metric='시간', query='', chosen='', trialDate='', decision='채택', draft='';
const tabs=['설비 운전관리','공정 조건설정','설비 이상대응'];
const orders=()=>[...KIT.orders,...db.added.map(x=>x.order)];
const logs=()=>[...KIT.logs,...db.added.map(x=>x.log)];
const current=()=>orders().find(o=>o.회차===id);
const result=o=>Oven.compare(o,logs());
const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:4});
const pick=(key,val,options)=>options.map(x=>`<button data-${key}="${esc(x)}" aria-pressed="${x===val}">${esc(x)}</button>`).join('');
const status=s=>`<span class="status ${{정상:'ok',점검:'check',보류:'hold'}[s]}">${s}</span>`;
function tell(msg){$('#notice').textContent=msg}
function persist(next){try{localStorage.setItem(key,JSON.stringify(next));db=next;return true}catch{tell('브라우저 저장 공간을 확인해 주세요.');return false}}
function choose(o){
  id=o.회차;product=o.품목;trialDate=o.생산일;
  const r=result(o);metric=(r.metrics.find(m=>m.status!=='정상')||r.metrics[2]).name;
  clearSearch();tell('');
}
function clearSearch(){query='';chosen='';draft='';decision='채택'}
function draw(){
  const o=current(), r=result(o);
  $('#tabs').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${t}</button>`).join('');
  for(const el of $('#products').children)el.setAttribute('aria-pressed',String(el.dataset.product===product));
  $('#filter').value=filter;
  const group=orders().filter(x=>x.품목===product).map(x=>[x,result(x).status]).filter(([,s])=>filter==='전체'||s===filter);
  $('#queue').innerHTML=group.map(([x,s])=>`<button class="lot" data-lot="${esc(x.회차)}" aria-pressed="${x.회차===id}"><b>${esc(x.회차)}</b>${status(s)}<small>${esc(x.맛)}　 ${esc(x.생산일.slice(5))}</small></button>`).join('')||'<p>해당 상태의 회차가 없습니다.</p>';
  if(!group.some(([x])=>x.회차===id)){$('#workspace').innerHTML='<h2>표시할 생산 회차가 없습니다.</h2><p>표시 상태를 변경해 주세요.</p>';return}
  $('#workspace').innerHTML=`<div class="workhead"><div><p class="eyebrow">${esc(o.회차)}　/　${esc(o.설비)}</p><h2>${esc(o.품목)} <span>${esc(o.맛)}</span></h2></div><div class="dated">${status(r.status)}<small>생산일 ${esc(o.생산일)}</small></div></div>`+
    [operation,standards,response][tab](o,r);
}
function boundary(m){
  if(m.value==null||m.lo==null)return '<div class="inactive"></div>';
  const span=m.hi-m.lo||1, a=Math.min(m.lo-span*.35,m.value-span*.10), b=Math.max(m.hi+span*.35,m.value+span*.10);
  const pct=v=>100*(v-a)/(b-a);
  return `<div class="rail" aria-hidden="true"><i style="left:${pct(m.lo)}%;width:${pct(m.hi)-pct(m.lo)}%"></i><b style="left:${pct(m.value)}%"></b></div>`;
}
function operation(o,r){
  const rows=r.records.map(l=>[l.회차,l.투입량?l.투입량+' '+l.투입단위:'미기록',l.온도?l.온도+' °C':'미기록',l.시간?l.시간+' '+l.시간단위:'미기록']);
  const focus=r.metrics.find(x=>x.name===metric);
  return `<div class="sectiontitle"><h3>운전값 대조</h3><span>적용 기준　${esc(r.spec?.버전||'확인 필요')}</span></div><div class="gauges">${r.metrics.map(m=>`<button class="gauge" data-metric="${m.name}" aria-pressed="${metric===m.name}"><div class="spread"><b>${m.name}</b>${status(m.status)}</div><strong>${fmt(m.value)} <em>${m.unit}</em></strong>${boundary(m)}<small>${m.lo===undefined?esc(m.reason):'허용 '+fmt(m.lo)+' – '+fmt(m.hi)+' '+m.unit}</small></button>`).join('')}</div>
    <div class="finding"><b>${metric} 점검 근거</b><span>${esc(focus.raw)} → ${fmt(focus.value)} ${focus.unit}　|　${esc(focus.reason)}${focus.delta?' '+fmt(Math.abs(focus.delta))+' '+focus.unit:''}</span></div>
    <div class="panel"><h3>회차 원기록</h3>${table(['회차','투입량','온도','가열시간'],rows)}</div>`;
}
function table(head,rows){return `<div class="scroll"><table><thead><tr>${head.map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;}
function standards(o,r){
  const date=trialDate||o.생산일, test=result({...o,생산일:date}), m=test.metrics.find(m=>m.name===metric);
  const specs=Oven.editions(o);
  return `<div class="sectiontitle"><h3>작업기준 적용일 비교</h3><span>${esc(o.맛)} / ${esc(o.설비)}</span></div>
  <section class="panel"><div class="spread wrap"><label>비교 기준일 <input id="trial" type="date" value="${esc(date)}"></label><div class="buttons"><button data-date="2026-12-09">12월 9일</button><button data-date="2026-12-10">12월 10일</button><button data-date="${o.생산일}">생산일 복귀</button></div></div>
  <p class="sub">원기록을 고정하고 날짜만 바꿔 적용되는 기준을 비교합니다.</p><div class="versions">${specs.map(s=>`<div class="${test.valid.includes(s)?'inrange':''}"><strong>${esc(s.버전)}</strong><span>${s.시작일} — ${s.종료일}</span><small>${test.valid.includes(s)?'비교일 포함':'적용 기간 밖'}</small></div>`).join('')||'<p>품목·맛·설비가 일치하는 작업기준이 없습니다.</p>'}</div></section>
  <section class="panel"><div class="spread wrap"><h3>기준일별 판정</h3><div class="buttons">${pick('metric',metric,Oven.fields.map(x=>x.name))}</div></div>
  ${table(['대조 대상','날짜','버전','허용 범위','환산값','결과'],[[o.생산일,r,'생산일'],[date,test,'비교일']].map(([day,res,label])=>{const v=res.metrics.find(x=>x.name===metric);return [label,day,res.spec?.버전||'—',v.lo==null?'—':v.lo+' – '+v.hi+' '+v.unit,fmt(v.value)+' '+v.unit,v.status+' / '+v.reason]}))}
  <p class="sub">${test.valid.length>1?'적용 기간이 겹쳐 기준을 하나로 정할 수 없습니다.':m.status==='점검'?'같은 기록이라도 적용 기준이 바뀌면 상하한과의 차이가 달라집니다.':'비교일은 이 화면의 대조에만 사용합니다.'}</p></section>`;
}
function response(o,r){
 const m=r.metrics.find(v=>v.name===metric), matches=Oven.search(o,metric,query);
 if(!matches.some(x=>x.doc.문서===chosen))chosen=matches[0]?.doc.문서||'';
 const doc=matches.find(x=>x.doc.문서===chosen)?.doc;
 const canAdopt=!!doc && m.status!=='보류';
 if(!canAdopt)decision='보류';
 const notes=db.notes.filter(n=>n.id===id);
 return `<div class="sectiontitle"><h3>매뉴얼과 과거 조치</h3><div class="buttons">${pick('metric',metric,Oven.fields.map(f=>f.name))}</div></div>
 <div class="finding"><b>${metric} · ${m.reason}</b><span>${esc(m.raw)}　 /　기준 ${esc(r.spec?.버전||'미확정')}</span></div>
 <section class="panel"><form id="search"><label for="query">점검 근거 검색</label><div class="searchrow"><input id="query" value="${esc(query)}" placeholder="예: 굽는 시간이 길었음"><button class="primary">검색</button><button type="button" data-query="">전체</button></div></form>
 <div class="buttons prompts"><button data-query="굽는 시간이 길었음">굽는 시간이 길었음</button><button data-query="작업 시작 누락">작업 시작 누락</button></div>
 <div class="doclist">${matches.map(({doc:d})=>`<button data-doc="${esc(d.문서)}" aria-pressed="${chosen===d.문서}"><b>${esc(d.문서)}　${esc(d.구분)}</b><small>${esc(d.버전)} / ${esc(d.절)}</small><span>${esc(d.원문)}</span></button>`).join('')||'<p>이 품목과 설비, 항목에 맞는 검색 결과가 없습니다. 보류 사유를 남길 수 있습니다.</p>'}</div></section>
 <section class="panel"><h3>회차별 판단 기록</h3><form id="record"><label>판단 <select id="decision"><option ${canAdopt?'':'disabled'} ${decision==='채택'?'selected':''}>채택</option><option ${decision==='보류'?'selected':''}>보류</option></select></label><label class="stack">근거와 후속 점검 사항<textarea id="memo" maxlength="600" required rows="2">${esc(draft)}</textarea></label><div class="buttons"><button type="button" id="suggest">초안 채우기</button><button class="primary">점검 이력 저장</button></div></form></section>
 <section class="panel"><div class="spread wrap"><h3>저장한 이력　${notes.length}건</h3>${notes.length?'<button id="print">공유용 보고서 인쇄 / PDF</button>':''}</div>${notes.map(n=>`<article><b>${esc(n.decision)}　${esc(n.ref||'근거 문서 없음')}</b><small>${esc(n.when)} / ${esc(n.metric)} / 기준 ${esc(n.version)}</small><p>${esc(n.memo)}</p></article>`).join('')||'<p class="sub">이 회차의 점검 이력이 없습니다.</p>'}</section>`;
}
function showForm(){
 const choices=[...new Set(KIT.orders.map(o=>o.품목+' / '+o.맛))];
 $('#dialogBody').innerHTML=`<h2>생산 회차 등록</h2><p>교재의 B11 예제가 채워져 있습니다. 값을 바꿔 등록할 수 있습니다.</p><form id="newlot"><div class="formgrid"><label>회차번호<input name="batch" required pattern="[A-Za-z0-9_-]{1,20}" value="B${Math.max(10,...orders().map(o=>Number(o.회차.match(/^B(\d+)$/)?.[1])||0))+1}"></label><label>생산일<input type="date" name="day" value="2026-12-15" required></label><label>제품 사양<select name="variant">${choices.map(c=>'<option>'+esc(c)+'</option>').join('')}</select></label><label>설비<input value="OVEN-A" readonly></label><label>투입량<input type="number" step="any" min=".000001" name="weight" value="2" required></label><label>투입 단위<select name="weightUnit"><option>kg</option><option>g</option></select></label><label>온도 (°C)<input type="number" step="any" name="temp" value="160" required></label><label>가열시간<input type="number" name="duration" min=".000001" step="any" value="1.25" required></label><label>시간 단위<select name="timeUnit"><option>분</option><option>초</option></select></label></div><p id="formError" role="status"></p><button class="primary">등록</button></form>`;
 $('#dialog').showModal();
}
function printReport(){
 const notes=db.notes.filter(n=>n.id===id), o=current();
 $('#printout').innerHTML=`<p>볼드인터내셔널 생산품질부</p><h1>설비 운전 점검 보고서</h1><p>${esc(id)} / ${esc(o.품목)} ${esc(o.맛)} / 생산일 ${esc(o.생산일)}</p>${table(['항목','운전 기록','판정','판단','근거 문서','저장일시'],notes.map(n=>[n.metric,n.raw,n.status+' / '+n.reason,n.decision,n.ref||'—',n.when]))}<p>공유본에는 회차의 확인값과 문서 참조를 수록합니다. 내부 메모와 매뉴얼 전문은 브라우저 이력에서 조회합니다.</p>`;
 window.print();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.product){product=d.product;filter='전체';choose(orders().find(x=>x.품목===product&&result(x).status==='점검')||orders().find(x=>x.품목===product));draw()}
 else if(d.lot){choose(orders().find(x=>x.회차===d.lot));draw()}
 else if(d.tab!==undefined){tab=Number(d.tab);tell('');draw()}
 else if(d.metric){metric=d.metric;clearSearch();draw()}
 else if(d.date){trialDate=d.date;draw()}
 else if(d.query!==undefined){query=d.query;chosen='';draft='';draw()}
 else if(d.doc){chosen=d.doc;draft='';draw()}
 else if(b.id==='add')showForm();
 else if(b.id==='close')$('#dialog').close();
 else if(b.id==='reset'){$('#dialogBody').innerHTML='<h2>실습 초기화</h2><p>이 브라우저에서 추가한 회차와 점검 이력을 지우고 교재의 열 회차로 돌아갑니다.</p><button id="confirm" class="primary">초기화 확인</button>';$('#dialog').showModal()}
 else if(b.id==='confirm'){if(persist({added:[],notes:[]})){filter='전체';choose(KIT.orders[2]);draw();$('#dialog').close();tell('기본 회차로 복원했습니다.')}}
 else if(b.id==='suggest'){const r=result(current()),m=r.metrics.find(v=>v.name===metric);draft=`${id} ${metric} 원기록 ${m.raw}. 대조 결과는 ${m.reason}${m.delta?' '+fmt(Math.abs(m.delta))+' '+m.unit:''}. ${chosen?chosen+'의 적용 범위를 확인하고 작업 원기록을 대조한다.':'적용 근거 확보 전까지 판단을 보류한다.'}`;$('#memo').value=draft}
 else if(b.id==='print')printReport();
});
document.addEventListener('input',e=>{if(e.target.id==='memo')draft=e.target.value});
document.addEventListener('change',e=>{
 if(e.target.id==='decision')decision=e.target.value;
 if(e.target.id==='trial'){trialDate=e.target.value||current().생산일;draw()}
 if(e.target.id==='filter'){filter=e.target.value;const options=orders().filter(o=>o.품목===product&&(filter==='전체'||result(o).status===filter));if(options.length&&!options.some(o=>o.회차===id))choose(options[0]);draw()}
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='search'){query=$('#query').value.trim();chosen='';draft='';draw()}
 if(e.target.id==='newlot'){
   const f=Object.fromEntries(new FormData(e.target)), batch=f.batch.trim().toUpperCase(), latest=read();
   if([...KIT.orders,...latest.added.map(x=>x.order)].some(o=>o.회차===batch)){$('#formError').textContent='이미 등록한 회차번호입니다.';return}
   const [품목,맛]=f.variant.split(' / '),order={회차:batch,품목,맛,생산일:f.day,설비:'OVEN-A'};
   const log={회차:batch,투입량:f.weight,투입단위:f.weightUnit,온도:f.temp,시간:f.duration,시간단위:f.timeUnit};
   if(!persist({...latest,added:[...latest.added,{order,log}]}))return;
   filter='전체';choose(order);draw();$('#dialog').close();tell(batch+' 회차를 등록했습니다.');
 }
 if(e.target.id==='record'){
   const m=result(current()).metrics.find(v=>v.name===metric);
   const doc=Oven.search(current(),metric,query).find(x=>x.doc.문서===chosen)?.doc;
   if(!draft.trim()||(decision==='채택'&&(!doc||m.status==='보류'))){tell('메모와 적용 가능한 문서를 확인해 주세요.');return}
   const n={id,metric,raw:m.raw,status:m.status,reason:m.reason,version:m.spec?.버전||'미확정',decision,ref:doc?[doc.문서,doc.버전,doc.절].join(' / '):'',memo:draft.trim(),when:new Date().toLocaleString('ko-KR')};
   const latest=read();if(!persist({...latest,notes:[n,...latest.notes]}))return;
   draft='';draw();tell(id+' 점검 이력을 저장했습니다.');
 }
});
$('#products').innerHTML=[['에그롤','eggroll'],['소샌드','sosand']].map(([p,img])=>`<button class="product" data-product="${p}"><img src="assets/${img}.jpg" alt=""><span>삼청동<strong>${p}</strong></span></button>`).join('');
choose(KIT.orders[2]);draw();
