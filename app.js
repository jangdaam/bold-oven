'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='bold.oven.workbook.v1';
function read(){try{const s=JSON.parse(localStorage.getItem(key));if(s&&Array.isArray(s.added)&&Array.isArray(s.notes))return s}catch{}return {added:[],notes:[]}}
let db=read(), id='B03', product='에그롤', tab=0, filter='전체', metric='시간', query='', chosen='', trialDate='', decision='채택', draft='';
const tabs=['생산 기록','굽기 조건 비교','점검과 조치'];
const catalog=[
  {product:'에그롤',flavor:'오리지널',photo:'roll-original'},
  {product:'에그롤',flavor:'녹차',photo:'roll-green'},
  {product:'소샌드',flavor:'오리지널',photo:'sand-original'},
  {product:'소샌드',flavor:'커피',photo:'sand-coffee'}
];
const metricName={시간:'굽는 시간',온도:'굽는 온도',투입량:'반죽 투입량'};
let onHome=true, flavor='오리지널', peer='', trialValue=null, tasks=new Set();
const relevantOrders=()=>orders().filter(o=>o.품목===product&&o.맛===flavor);
const labelStatus=s=>({정상:'기준 안',점검:'기준 이탈',보류:'확인 필요'})[s];
function headline(m){
  if(m.status==='보류')return ({'적용 기간 중복':'이 날짜에 작업기준이 두 개 겹칩니다.','기준 없음':'이 제품에 적용할 작업기준이 없습니다.','운전 기록 중복':'한 회차에 운전 기록이 두 건 있습니다.','투입량 누락':'반죽 투입량이 기록되지 않았습니다.','투입량 단위 미상':'투입량 단위를 확인해야 합니다.'})[m.reason]||m.reason;
  if(m.status==='정상')return metricName[m.name]+' 기록이 기준 범위 안에 있습니다.';
  return metricName[m.name]+' 기록이 '+(m.delta>0?'상한보다 ':'하한보다 ')+fmt(Math.abs(m.delta))+m.unit+(m.delta>0?' 높습니다.':' 낮습니다.');
}
function sentence(m){
  if(m.name==='시간'&&m.status==='점검')return '기준보다 '+fmt(Math.abs(m.delta))+'초 '+(m.delta>0?'오래':'짧게')+' 구웠습니다.';
  return headline(m);
}
function openProduct(o){
  onHome=false;filter='전체';choose(o);draw();window.scrollTo(0,0);
}
function homeView(){
  const reviewed=orders().filter(o=>result(o).status==='점검');
  $('#openChecks').textContent='기준 이탈 '+reviewed.length+'건 보기　→';
  $('#products').innerHTML=catalog.map((c,i)=>{
    const lots=orders().filter(o=>o.품목===c.product&&o.맛===c.flavor);
    return `<button class="tile" data-catalog="${i}"><img src="assets/${c.photo}.jpg" alt=""><span class="tile-text"><strong>${c.product} <span>${c.flavor}</span></strong><small>생산 기록 ${lots.length}건</small></span></button>`;
  }).join('');
}
function showChecks(){
  const lots=orders().filter(o=>result(o).status==='점검');
  $('#dialogBody').innerHTML='<h2>기준을 벗어난 생산 기록</h2>'+lots.map(o=>{
    const m=result(o).metrics.find(x=>x.status==='점검');
    return `<button class="case-row" data-case="${esc(o.회차)}"><small>${esc(o.품목)} ${esc(o.맛)}　/　${esc(o.회차)}</small><strong>${esc(sentence(m))}　→</strong></button>`;
  }).join('');
  $('#dialog').showModal();
}
const inPeriod=day=>typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && day>=KIT.period.start && day<=KIT.period.end;
const allOrders=()=>[...KIT.orders,...db.added.map(x=>x.order)];
const orders=()=>allOrders().filter(o=>inPeriod(o.생산일));
const logs=()=>[...KIT.logs,...db.added.map(x=>x.log)];
const current=()=>orders().find(o=>o.회차===id);
const result=o=>Oven.compare(o,logs());
const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('ko-KR',{maximumFractionDigits:4});
const pick=(key,val,options)=>options.map(x=>`<button data-${key}="${esc(x)}" aria-pressed="${x===val}">${esc(x)}</button>`).join('');
const status=s=>`<span class="status ${{정상:'ok',점검:'check',보류:'hold'}[s]}">${labelStatus(s)}</span>`;
function tell(msg){$('#notice').textContent=msg}
function persist(next){try{localStorage.setItem(key,JSON.stringify(next));db=next;return true}catch{tell('브라우저 저장 공간을 확인해 주세요.');return false}}
function choose(o){
  id=o.회차;product=o.품목;flavor=o.맛;trialDate=o.생산일;trialValue=null;peer='';
  const r=result(o);metric=(r.metrics.find(m=>m.status!=='정상')||r.metrics[2]).name;
  clearSearch();tell('');
}
function clearSearch(){query='';chosen='';draft='';decision='채택';tasks=new Set()}
function draw(){
  $('#home').hidden=!onHome;$('#detail').hidden=onHome;
  if(onHome){homeView();return}
  const o=current(), r=result(o);
  const item=catalog.find(c=>c.product===product&&c.flavor===flavor);
  $('#producthead').innerHTML=`<img src="assets/${item.photo}.jpg" alt=""><div><small>제품별 생산 기록</small><h1>삼청동 ${esc(product)} <span>${esc(flavor)}</span></h1></div>`;
  $('#tabs').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${t}</button>`).join('');
  for(const opt of $('#filter').options)opt.textContent=opt.value==='전체'?'전체':labelStatus(opt.value);
  $('#filter').value=filter;
  const group=relevantOrders().map(x=>[x,result(x).status]).filter(([,s])=>filter==='전체'||s===filter);
  $('#queue').innerHTML=group.map(([x,s])=>`<button class="lot" data-lot="${esc(x.회차)}" aria-pressed="${x.회차===id}"><b>${esc(x.회차)}</b>${status(s)}<small>${esc(x.맛)}　 ${esc(x.생산일.slice(5))}</small></button>`).join('')||'<p>해당 상태의 회차가 없습니다.</p>';
  if(!group.some(([x])=>x.회차===id)){$('#workspace').innerHTML='<h2>표시할 생산 회차가 없습니다.</h2><p>표시 상태를 변경해 주세요.</p>';return}
  const issue=r.metrics.find(m=>m.status==='보류')||r.metrics.find(m=>m.status==='점검');
  $('#workspace').innerHTML=`<div class="workhead"><div><p class="eyebrow">${esc(o.생산일)} 생산　/　${esc(id)}　/　${esc(o.설비)}</p><h2>${issue?esc(sentence(issue)):'세 항목 모두 기준 안에 있습니다.'}</h2></div>${status(r.status)}</div>`+
    [operation,standards,response][tab](o,r);
  if(tab===1)simFeedback();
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
  return `<div class="sectiontitle"><h3>이번 회차의 생산 조건</h3><span>적용 기준　${esc(r.spec?.버전||'확인 필요')}</span></div><div class="gauges">${r.metrics.map(m=>`<button class="gauge" data-metric="${m.name}" aria-pressed="${metric===m.name}"><div class="spread"><b>${metricName[m.name]}</b>${status(m.status)}</div><strong>${fmt(m.value)} <em>${m.unit}</em></strong>${boundary(m)}<small>${m.lo===undefined?esc(m.reason):'허용 '+fmt(m.lo)+' – '+fmt(m.hi)+' '+m.unit}</small></button>`).join('')}</div>
    <div class="finding"><b>${metric} 점검 근거</b><span>${esc(focus.raw)} → ${fmt(focus.value)} ${focus.unit}　|　${esc(focus.reason)}${focus.delta?' '+fmt(Math.abs(focus.delta))+' '+focus.unit:''}</span></div>
    ${comparePanel(o,focus)}<details class="panel"><summary>입력한 원기록 보기</summary>${table(['회차','투입량','온도','가열시간'],rows)}</details>`;
}
function table(head,rows){return `<div class="scroll"><table><thead><tr>${head.map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;}
function comparePanel(o,m){
  const others=relevantOrders().filter(x=>x.회차!==id);
  if(!others.length)return '';
  const other=others.find(x=>x.회차===peer)||others[0];
  const ref=result(other).metrics.find(v=>v.name===metric);
  const max=Math.max(1,m.value||0,ref.value||0,m.hi||0,ref.hi||0)*1.12;
  return `<section class="panel"><div class="spread wrap"><h3>다른 회차와 비교</h3><label>비교할 기록 <select id="peer">${others.map(x=>`<option ${x.회차===other.회차?'selected':''}>${esc(x.회차)}</option>`).join('')}</select></label></div>${[[o,m],[other,ref]].map(([lot,v])=>`<div class="barline"><b>${esc(lot.회차)}</b><div><i style="width:${100*(v.value||0)/max}%"></i></div><span>${v.value==null?'비교 보류':fmt(v.value)+' '+v.unit}</span></div>`).join('')}<small>${metricName[metric]} 차이　${m.value==null||ref.value==null?'기록 확인 필요':fmt(Math.abs(m.value-ref.value))+' '+m.unit}</small></section>`;
}
function simulator(m){
  if(m.lo==null||m.value==null)return '<p class="sub">값과 작업기준을 확인한 뒤 조건을 시험할 수 있습니다.</p>';
  const step=m.name==='투입량' ? 0.01 : 1;
  const pad=Math.max(step,(m.hi-m.lo)/2);
  const lo=Math.max(0,Math.min(m.lo-pad,m.value)),hi=Math.max(m.hi+pad,m.value);
  const val=trialValue??m.value;
  return `<div class="lab"><label for="sim">${metricName[m.name]} 바꿔보기</label><div class="sim-result" aria-live="polite" id="simResult"></div><input id="sim" type="range" min="${lo}" max="${hi}" value="${val}" step="${step}"><div class="spread"><small>${fmt(lo)} ${m.unit}</small><small>${fmt(hi)} ${m.unit}</small></div><div class="buttons"><button data-sim="${m.lo}">기준 하한</button><button data-sim="${m.hi}">기준 상한</button><button data-sim="${+(m.hi+step).toFixed(3)}">상한 넘겨보기</button><button data-sim="${m.value}">실제 기록값</button></div><small>시험값은 원기록에 저장되지 않습니다.</small></div>`;
}
function simFeedback(){
  const input=$('#sim');if(!input)return;
  const test=result({...current(),생산일:trialDate||current().생산일});
  const m=test.metrics.find(x=>x.name===metric),val=Number(input.value);
  const delta=val<m.lo?val-m.lo:val>m.hi?val-m.hi:0;
  $('#simResult').innerHTML=`<strong>${fmt(val)} ${m.unit}</strong> ${status(delta?'점검':'정상')}<span>${delta?(delta>0?'상한보다 ':'하한보다 ')+fmt(Math.abs(delta))+m.unit+' 차이':'허용 범위 '+fmt(m.lo)+'–'+fmt(m.hi)+' '+m.unit}</span>`;
}
function standards(o,r){
  const date=trialDate||o.생산일, test=result({...o,생산일:date}), m=test.metrics.find(m=>m.name===metric);
  const specs=Oven.editions(o);
  const days=[...new Set(specs.flatMap((s,i)=>i===0&&specs.length>1?[s.종료일]:[s.시작일]))];
  return `<div class="sectiontitle"><h3>작업기준 적용일 비교</h3><span>${esc(o.맛)} / ${esc(o.설비)}</span></div>
  <section class="panel"><div class="spread wrap"><label>비교 기준일 <input id="trial" type="date" min="${KIT.period.start}" max="${KIT.period.end}" value="${esc(date)}"></label><div class="buttons">${days.map(day=>`<button data-date="${day}">${Number(day.slice(5,7))}월 ${Number(day.slice(8))}일</button>`).join('')}<button data-date="${o.생산일}">생산일 복귀</button></div></div>
  <p class="sub">원기록을 고정하고 날짜만 바꿔 적용되는 기준을 비교합니다.</p><div class="versions">${specs.map(s=>`<div class="${test.valid.includes(s)?'inrange':''}"><strong>${esc(s.버전)}</strong><span>${s.시작일} — ${s.종료일}</span><small>${test.valid.includes(s)?'비교일 포함':'적용 기간 밖'}</small></div>`).join('')||'<p>품목·맛·설비가 일치하는 작업기준이 없습니다.</p>'}</div></section>
  <section class="panel"><div class="spread wrap"><h3>생산 조건 시험</h3><div class="buttons">${pick('metric',metric,Oven.fields.map(x=>x.name))}</div></div>${simulator(m)}</section>
  <details class="panel"><summary>날짜별 기준값 자세히 보기</summary>
  ${table(['대조 대상','날짜','버전','허용 범위','환산값','결과'],[[o.생산일,r,'생산일'],[date,test,'비교일']].map(([day,res,label])=>{const v=res.metrics.find(x=>x.name===metric);return [label,day,res.spec?.버전||'—',v.lo==null?'—':v.lo+' – '+v.hi+' '+v.unit,fmt(v.value)+' '+v.unit,v.status+' / '+v.reason]}))}
  <p class="sub">${test.valid.length>1?'적용 기간이 겹쳐 기준을 하나로 정할 수 없습니다.':m.status==='점검'?'같은 기록이라도 적용 기준이 바뀌면 상하한과의 차이가 달라집니다.':'비교일은 이 화면의 대조에만 사용합니다.'}</p></details>`;
}
function checkItems(m){
  if(m.status==='보류')return ['원기록 확인','적용 기준 재확인','담당자 재확인 요청'];
  return [m.name==='시간'?'시작 및 종료 시각 대조':metricName[m.name]+' 원기록 대조','생산일의 기준 버전 확인','후속 점검 사항 기록'];
}
function response(o,r){
 const m=r.metrics.find(v=>v.name===metric), matches=Oven.search(o,metric,query);
 if(!matches.some(x=>x.doc.문서===chosen))chosen=matches[0]?.doc.문서||'';
 const doc=matches.find(x=>x.doc.문서===chosen)?.doc;
 const canAdopt=!!doc && m.status!=='보류';
 if(!canAdopt)decision='보류';
 const notes=db.notes.filter(n=>n.id===id);
 return `<div class="sectiontitle"><h3>어떤 항목을 점검할까요?</h3><div class="buttons">${pick('metric',metric,Oven.fields.map(f=>f.name))}</div></div>
 <div class="finding"><b>${metric} · ${m.reason}</b><span>${esc(m.raw)}　 /　기준 ${esc(r.spec?.버전||'미확정')}</span></div>
 <section class="panel"><form id="search"><label for="query">점검 근거 검색</label><div class="searchrow"><input id="query" value="${esc(query)}" placeholder="예: 굽는 시간이 길었음"><button class="primary">검색</button><button type="button" data-query="">전체</button></div></form>
 <div class="buttons prompts"><button data-query="굽는 시간이 길었음">굽는 시간이 길었음</button><button data-query="작업 시작 누락">작업 시작 누락</button></div>
 <div class="doclist">${matches.map(({doc:d})=>`<button data-doc="${esc(d.문서)}" aria-pressed="${chosen===d.문서}"><b>${esc(d.문서)}　${esc(d.구분)}</b><small>${esc(d.버전)} / ${esc(d.절)}</small><span>${esc(d.원문)}</span></button>`).join('')||'<p>이 품목과 설비, 항목에 맞는 검색 결과가 없습니다. 보류 사유를 남길 수 있습니다.</p>'}</div></section>
 <section class="panel"><h3>점검한 내용 남기기</h3><form id="record"><div class="checklist">${checkItems(m).map(task=>`<label><input type="checkbox" data-task="${esc(task)}" ${tasks.has(task)?'checked':''}> ${esc(task)}</label>`).join('')}</div><label>판단 <select id="decision"><option ${canAdopt?'':'disabled'} ${decision==='채택'?'selected':''}>채택</option><option ${decision==='보류'?'selected':''}>보류</option></select></label><label class="stack">근거와 후속 점검 사항<textarea id="memo" maxlength="600" required rows="2">${esc(draft)}</textarea></label><div class="buttons"><button type="button" id="suggest">초안 채우기</button><button class="primary">점검 이력 저장</button></div></form></section>
 <section class="panel"><div class="spread wrap"><h3>저장한 이력　${notes.length}건</h3>${notes.length?'<button id="print">공유용 보고서 인쇄 / PDF</button>':''}</div>${notes.map((n,i)=>`<article><b>${esc(n.decision)}　${esc(n.ref||'근거 문서 없음')}</b><small>점검 ${notes.length-i} / ${esc(n.metric)} / 기준 ${esc(n.version)}</small><p>${esc(n.memo)}</p>${n.tasks?.length?'<small>확인한 항목　'+n.tasks.map(esc).join(', ')+'</small>':''}</article>`).join('')||'<p class="sub">이 회차의 점검 이력이 없습니다.</p>'}</section>`;
}
function showForm(){
 const choices=[...new Set(KIT.orders.map(o=>o.품목+' / '+o.맛))];
 $('#dialogBody').innerHTML=`<h2>생산 회차 등록</h2><p>선택한 제품의 예시 값을 확인하고 등록하세요.</p><form id="newlot"><div class="formgrid"><label>회차번호<input name="batch" required pattern="[A-Za-z0-9_\\\\-]{1,20}" value="B${Math.max(10,...allOrders().map(o=>Number(o.회차.match(/^B(\d+)$/)?.[1])||0))+1}"></label><label>생산일<input type="date" name="day" min="${KIT.period.start}" max="${KIT.period.end}" value="${KIT.period.end}" required></label><label>제품 사양<select name="variant">${choices.map(c=>'<option '+(c===product+' / '+flavor?'selected':'')+'>'+esc(c)+'</option>').join('')}</select></label><label>설비<input value="OVEN-A" readonly></label><label>투입량<input type="number" step="any" min=".000001" name="weight" value="2" required></label><label>투입 단위<select name="weightUnit"><option>kg</option><option>g</option></select></label><label>온도 (°C)<input type="number" step="any" name="temp" value="160" required></label><label>가열시간<input type="number" name="duration" min=".000001" step="any" value="1.25" required></label><label>시간 단위<select name="timeUnit"><option>분</option><option>초</option></select></label></div><p id="formError" role="status"></p><button class="primary">등록</button></form>`;
 const seedForm=()=>{
   const form=$('#newlot'), [p,f]=form.elements.variant.value.split(' / ');
   const sample=KIT.orders.find(o=>o.품목===p&&o.맛===f);
   const raw=KIT.logs.find(l=>l.회차===sample.회차);
   for(const [field,value] of Object.entries({weight:raw.투입단위==='g'?Number(raw.투입량)/1000:raw.투입량,weightUnit:'kg',temp:raw.온도,duration:raw.시간단위==='초'?Number(raw.시간)/60:raw.시간,timeUnit:'분'}))form.elements[field].value=value;
 };
 $('#newlot').elements.variant.addEventListener('change',seedForm);seedForm();
 $('#dialog').showModal();
}
function printReport(){
 const notes=db.notes.filter(n=>n.id===id), o=current();
 $('#printout').innerHTML=`<p>볼드인터내셔널 생산품질부</p><h1>설비 운전 점검 보고서</h1><p>${esc(id)} / ${esc(o.품목)} ${esc(o.맛)} / 생산일 ${esc(o.생산일)}</p>${table(['항목','운전 기록','판정','판단','근거 문서','확인한 항목','점검 순번'],notes.map((n,i)=>[n.metric,n.raw,n.status+' / '+n.reason,n.decision,n.ref||'—',(n.tasks||[]).join(', ')||'—',notes.length-i]))}<p>공유본에는 회차의 확인값과 문서 참조를 수록합니다. 내부 메모와 매뉴얼 전문은 브라우저 이력에서 조회합니다.</p>`;
 window.print();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.home!==undefined){onHome=true;tell('');draw();window.scrollTo(0,0)}
 else if(d.catalog!==undefined){const c=catalog[Number(d.catalog)];const group=orders().filter(o=>o.품목===c.product&&o.맛===c.flavor);tab=0;openProduct(group.find(x=>result(x).status==='점검')||group[0])}
 else if(b.id==='openChecks')showChecks();
 else if(b.id==='openGuide')$('#guide').showModal();
 else if(b.id==='closeGuide')$('#guide').close();
 else if(d.case){$('#dialog').close();tab=0;openProduct(orders().find(o=>o.회차===d.case))}
 else if(d.sim!==undefined){trialValue=Number(d.sim);$('#sim').value=d.sim;simFeedback()}
 else if(d.lot){choose(orders().find(x=>x.회차===d.lot));draw()}
 else if(d.tab!==undefined){tab=Number(d.tab);tell('');draw()}
 else if(d.metric){metric=d.metric;trialValue=null;clearSearch();draw()}
 else if(d.date){trialDate=d.date;trialValue=null;draw()}
 else if(d.query!==undefined){clearSearch();query=d.query;draw()}
 else if(d.doc){chosen=d.doc;draft='';tasks.clear();draw()}
 else if(b.id==='add')showForm();
 else if(b.id==='close')$('#dialog').close();
 else if(b.id==='reset'){$('#dialogBody').innerHTML='<h2>실습 초기화</h2><p>이 브라우저에서 추가한 회차와 점검 이력을 지우고 교재의 열 회차로 돌아갑니다.</p><button id="confirm" class="primary">초기화 확인</button>';$('#dialog').showModal()}
 else if(b.id==='confirm'){if(persist({added:[],notes:[]})){filter='전체';choose(KIT.orders[2]);draw();$('#dialog').close();tell('기본 회차로 복원했습니다.')}}
 else if(b.id==='suggest'){const r=result(current()),m=r.metrics.find(v=>v.name===metric);draft=`${id} ${metric} 원기록 ${m.raw}. 대조 결과는 ${m.reason}${m.delta?' '+fmt(Math.abs(m.delta))+' '+m.unit:''}. ${chosen?chosen+'의 적용 범위를 확인하고 작업 원기록을 대조한다.':'적용 근거 확보 전까지 판단을 보류한다.'}`;$('#memo').value=draft}
 else if(b.id==='print')printReport();
});
document.addEventListener('input',e=>{if(e.target.id==='memo')draft=e.target.value;if(e.target.id==='sim'){trialValue=Number(e.target.value);simFeedback()}});
document.addEventListener('change',e=>{
 if(e.target.id==='peer'){peer=e.target.value;draw()}
 if(e.target.dataset.task){if(e.target.checked)tasks.add(e.target.dataset.task);else tasks.delete(e.target.dataset.task)}
 if(e.target.id==='decision')decision=e.target.value;
 if(e.target.id==='trial'){
   if(e.target.value && (!e.target.validity.valid || !inPeriod(e.target.value))){
     e.target.value=trialDate||current().생산일;
     tell('비교 기준일은 11월 21일부터 12월 2일까지 선택해 주세요.');return;
   }
   trialDate=e.target.value||current().생산일;trialValue=null;tell('');draw();
 }
 if(e.target.id==='filter'){filter=e.target.value;const options=relevantOrders().filter(o=>filter==='전체'||result(o).status===filter);if(options.length&&!options.some(o=>o.회차===id))choose(options[0]);draw()}
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='search'){const term=$('#query').value.trim();clearSearch();query=term;draw()}
 if(e.target.id==='newlot'){
   const f=Object.fromEntries(new FormData(e.target)), batch=f.batch.trim().toUpperCase(), latest=read();
   if(!inPeriod(f.day) || !e.target.elements.day.validity.valid){$('#formError').textContent='생산일은 11월 21일부터 12월 2일까지 선택해 주세요.';return}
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
   const n={id,metric,raw:m.raw,status:m.status,reason:m.reason,version:m.spec?.버전||'미확정',decision,ref:doc?[doc.문서,doc.버전,doc.절].join(' / '):'',memo:draft.trim(),tasks:[...tasks],when:new Date().toLocaleString('ko-KR')};
   const latest=read();if(!persist({...latest,notes:[n,...latest.notes]}))return;
   draft='';tasks.clear();draw();tell(id+' 점검 이력을 저장했습니다.');
 }
});
choose(KIT.orders[2]);draw();
