import {dailyBrief} from '../venture/brief.js';
import {marketInputs} from '../journey/market.js';
import {assistInputs,disposeInputs} from '../journey/inputs.js';
import {builder} from '../service/builder.js';
import {founderExperience} from '../service/founder.js';
import {companyPanel,leaderPanel} from '../ecosystem/ui.js';
import {track} from '../telemetry.js';
import {radar} from '../v6/charts.js';
import {installShell} from '../v6/shell.js';
import {advisorPanel} from '../v6/advice.js';
import {founderGallery,founderContext} from '../v6/founder.js';
import {VERSION,text,industries,missions,ProjectStore,newProject,importProject,buildState,opportunityBrief} from './model.js';
import {items,situations,domains,assessmentResult,founderNudge} from './assessment.js';
import {el,button,card,note,field,select,details,row,grid,list,table,safeURL,download} from './ui.js';
const root=new URL('../../',import.meta.url),params=new URLSearchParams(location.search);
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),key:i=>localStorage.key(i),get length(){return localStorage.length;}};
export const store=new ProjectStore(storage,'asnm:'+root.pathname+':trusted:v1:');
let project=null,loadError='',disposeView=()=>{};
const uuid=()=>globalThis.crypto?.randomUUID?.()||'project-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
try{const id=params.get('project')||store.read('active');project=id?store.load(id):null;}catch(e){loadError=e.message;}
if(!project){project=newProject(uuid());if(!loadError)store.save(project);}
try{const q=sessionStorage.getItem('asnm:entry-question');if(q){project.entryQuestion=q.slice(0,600);store.save(project);sessionStorage.removeItem('asnm:entry-question');}}catch{}
export function projectURL(mode,lang){const u=new URL('product/trusted/index.html',root);u.searchParams.set('mode',mode);u.searchParams.set('lang',lang);u.searchParams.set('project',project.id);return u.href;}
export const getActiveProject=()=>project;
export const setActiveProject=p=>{project=p;};
export const saveActiveProject=()=>store.save(project);
export function setEntryQuestion(q){project.entryQuestion=String(q).slice(0,600);store.save(project);}
export function recordQuickResult(type,answers=[]){project.quickCheck={answers:answers.filter(x=>['V','A','C','T','I','S'].includes(x)).slice(0,10),type:String(type).slice(0,30),source:'legacy-10-item-reflection',timestamp:new Date().toISOString()};try{store.save(project);}catch{}}
export function adoptLegacy(raw){const next=importProject(JSON.stringify(raw),uuid());next.opportunity=structuredClone(project.opportunity);next.assessment=structuredClone(project.assessment);next.quickCheck=structuredClone(project.quickCheck||null);store.save(next);project=next;return next;}
export function mountWorkspace(host,mode,lang='ko',navigate=null){
 disposeView();disposeInputs(host);host.querySelectorAll('.v6-advisor').forEach(n=>n.dispose?.());disposeView=()=>{};installShell(lang);track(mode==='report'?'report_module_view':mode+'_view');if(!navigate){document.documentElement.lang=lang;const u=new URL(projectURL(mode,lang));if(mode==='world'&&params.get('problem')==='demo')u.searchParams.set('problem','demo');history.replaceState(null,'',u.href);}
 const t=(k,e)=>text(lang,k,e),go=next=>{if(navigate&&['market','founder','builder'].includes(next))navigate(next);else if(!navigate||store.volatile){if(!navigate)history.replaceState(null,'',projectURL(next,lang));mountWorkspace(host,next,lang,navigate);}else location.assign(projectURL(next,lang));};
 host.classList.add('trusted','journey','service');host.dataset.mode=mode;host.replaceChildren();
 const status=el('p',{class:'tw-status',role:'status','aria-live':'polite',text:loadError||''});
 const save=()=>{try{if(loadError)throw Error(loadError);store.save(project);host.querySelectorAll('.v6-advisor').forEach(n=>n.refreshContext?.());status.textContent=store.volatile?t('자동 저장을 사용할 수 없습니다. JSON으로 저장하세요.','Autosave unavailable. Export JSON to retain your work.'):t('이 브라우저에 저장됨','Saved in this browser');return true;}catch(e){status.textContent=e.message;return false;}};
 const rerender=()=>mountWorkspace(host,mode,lang,navigate);
 const file=el('input',{type:'file',accept:'.json',hidden:true,'aria-label':t('프로젝트 가져오기','Import project'),onchange:async()=>{try{const f=file.files[0];if(!f)return;if(f.size>8*1024*1024)throw Error('8 MB maximum');const p=importProject(await f.text(),uuid());store.save(p);project=p;loadError='';rerender();}catch(e){status.textContent=t('가져오기 실패: ','Import failed: ')+e.message;}}});
 const pick=select('tw-project',t('내 프로젝트','My project'),project.id,store.list().map(id=>{let p;try{p=JSON.parse(store.read(id));}catch{}return [id,p?.company?.name||p?.opportunity?.topic||id.slice(0,8)];}),id=>{try{project=store.load(id);loadError='';rerender();}catch(e){status.textContent=e.message;}});
 host.append(el('div',{class:'tw-row tw-between tw-toolbar'},el('a',{href:new URL(lang==='en'?'en/':'',root).href,text:'ASNM · If Lab'}),details(t('내 프로젝트 · 저장','My projects · save'),pick,button(t('새 프로젝트','New project'),()=>{const p=newProject(uuid());store.save(p);project=p;loadError='';rerender();}),button(t('JSON 저장','Export JSON'),()=>download(JSON.stringify(project,null,2),'ASNM-project-'+project.id+'.json')),button(t('가져오기','Import'),()=>file.click()),el('a',{class:'tw-button',href:projectURL(mode,lang==='ko'?'en':'ko'),onclick:e=>{if(store.volatile){e.preventDefault();mountWorkspace(host,mode,lang==='ko'?'en':'ko');}},text:lang==='ko'?'EN':'한국어'}))),file,status);
 const nav=el('nav',{class:'tw-row tw-nav','aria-label':t('프로젝트 단계','Project stages')},...[[t('1 시장','1 Market'),'market'],[t('2 창업자','2 Founder'),'founder'],[t('3 회사 구성','3 Builder'),'builder'],[t('4 결정 체험','4 World'),'world'],[t('통합 보고서','Report'),'report']].map(([label,id])=>button(label,()=>go(id),{'aria-current':mode===id?'step':false})));
 host.append(nav);if(project.entryQuestion)host.append(note(t('나의 질문: ','Your question: ')+project.entryQuestion));const pane=el('div',{class:'tw-stack',id:'tw-pane'});host.append(pane);
 const entry=mode==='world'?params.get('problem'):null;if(mode==='world')params.delete('problem');
 const resume=params.get('run');if(mode==='world')params.delete('run');
 const c={resume,demo:entry==='demo',fromBuilder:!!(project.simulation||project.briefSignal)&&!entry,host:pane,project,lang,t,save,go,rerender,notify:m=>status.textContent=m,setProject:p=>{project=p;},projectURL,store};
 if(mode==='market')market(c);else if(mode==='founder')founderExperience(c,founder);else if(mode==='builder'){pane.classList.add('tw-builder-layout');const main=el('div',{class:'tw-stack'});pane.append(main);builder({...c,host:main});}else if(mode==='report')import('./report.js').then(({renderReport})=>{if(pane.isConnected)renderReport(c);});else if(mode==='world')(params.get('analysis')==='1'?import('./world.js'):import('../venture/app.js')).then(async({renderWorld})=>{if(pane.isConnected){const cleanup=await renderWorld(c);if(pane.isConnected)disposeView=cleanup||(()=>{});else cleanup?.();}}).catch(e=>status.textContent=e.message);
 if(['market','founder','builder'].includes(mode))pane.append(advisorPanel({lang,mode,getProject:()=>project,save,onRoute:id=>go({m1:'market',m2:'founder',m3a:'builder',m4:'world'}[id])}));
 if(['founder','builder'].includes(mode))assistInputs(pane,c);
 if(store.volatile)status.textContent=t('자동 저장 불가 · JSON으로 저장하세요.','Autosave unavailable · export JSON.');
}
function title(c,kicker,ko,en,whyKo,whyEn){c.host.append(el('div',{class:'tw-kicker',text:kicker}),el('h1',{text:c.t(ko,en)}),el('p',{text:c.t(whyKo,whyEn)}));}
function market(c){const {project:p,t,save,host,rerender}=c;title(c,'DISCOVER / MODULE 01','어떤 분야의 문제를 풀고 싶나요?','Which problem would you like to explore?','분야를 골라 연결하고, 풀어볼 문제와 사업의 준비 조건을 함께 찾아보세요.','Connect sectors and explore a problem alongside what it takes to build the venture.');
 host.append(dailyBrief(c),marketInputs(c));
 host.append(companyPanel({...c,project:{marketDraft:p.marketDraft,opportunity:p.opportunity}}));
 const b=p.opportunity;if(!b)return;
 host.append(card(el('h2',{text:'My Opportunity Brief'}),el('p',{text:b.topic}),note(b.uncertainty),el('p',{text:t('먼저 고객을 정하고 최근 문제·대안·지불 의사를 확인하세요. 아래 제안은 산업별 조사 결과가 아닌 검증 출발점입니다.','Choose a customer and check their recent problem, alternatives and willingness to pay. The proposals below are starting templates, not industry research.')})));
 host.append(el('div',{class:'tw-grid tw-three'},...b.opportunities.map(o=>card(el('span',{class:'tw-chip',text:t('검증 전 가설','Unverified hypothesis')}),el('h3',{text:o.title}),el('p',{text:o.problem}),el('p',{text:o.experiment}),button(t('이 기회 선택','Choose this opportunity'),()=>{b.selected=o.id;p.company.idea=o.title;p.company.industry=b.topic;p.company.customer=b.customer;save();rerender();},{'aria-pressed':b.selected===o.id,'data-opportunity':o.id})))));
 const sources=el('div',{class:'tw-stack'},...b.sources.map(s=>el('div',{},el('b',{text:s.title}),el('p',{text:`${s.publisher} · ${s.date||t('기준일 미입력','Date missing')} · ${s.region} · ${s.definition}`}),safeURL(s.url)?el('a',{href:safeURL(s.url),target:'_blank',rel:'noopener noreferrer',text:s.url}):null,el('small',{text:t('사용자가 기록한 출처 · ASNM이 검증하지 않음','User-recorded source · not verified by ASNM')}))));
 const sourceDraft={};const sourceForm=el('form',{class:'tw-stack',onsubmit:e=>{e.preventDefault();if(!safeURL(sourceDraft.url)||!sourceDraft.title?.trim()){c.notify(t('자료명과 http(s) URL을 입력하세요.','Enter a title and an http(s) URL.'));return;}b.sources.push({...sourceDraft,recordedAt:new Date().toISOString(),verification:'user-recorded-unverified'});save();rerender();}},...[["title",t('자료명','Title')],["publisher",t('발행 기관','Publisher')],["url","URL"],["date",t('발행일·기준 연도','Publication / reference date')],["region",t('조사 지역','Geography')],["definition",t('시장 정의·이 자료가 뒷받침하는 주장','Market definition / supported claim')]].map(([key,label])=>field('tw-source-'+key,label,'',v=>sourceDraft[key]=v)),el('button',{type:'submit',text:t('근거 기록 추가','Add source record')}));
 host.append(details(t('근거 수첩 · 실제 자료 직접 기록','Evidence notebook · record actual sources'),sources,sourceForm),row(button(t('창업자 자기평가 →','Founder assessment →'),()=>c.go('founder'),{class:'tw-primary'}),button(t('선택한 기회로 회사 구성','Build this opportunity'),()=>c.go('builder'),{disabled:!b.selected}),button(t('통합 보고서','Report'),()=>c.go('report'))));
}
function founder(c){const {project:p,t,host,save,rerender}=c,a=p.assessment;title(c,'UNDERSTAND / MODULE 02','나는 어떤 과제에 자신이 있나요?','Which founder tasks feel achievable?','12개 자체 자기평가와 6개 상황 선택으로 강점·학습 과제를 돌아봅니다.','Reflect using 12 original confidence items and six decision situations.');
 host.append(note(t('답변은 나의 자신감을 돌아보기 위한 기록입니다. 실제 능력이나 성공률을 진단하지 않습니다.','Reflect on your confidence. Answers do not diagnose ability or success.')));
 const step=Math.max(0,Math.min(18,a.step||0));
 if(step<18){const q=step<12?items[step]:situations[step-12],answer=step<12?a.answers[q[0]]:a.situations[q.id];
  host.append(el('p',{class:'tw-kicker',text:`${step+1} / 18 · ${step<12?t('과제 자신감','Task confidence'):t('상황 선택','Decision situation')}`}),el('progress',{max:18,value:step,'aria-label':t('평가 진행','Assessment progress')}));
  const options=step<12?row(...[1,2,3,4,5].map(n=>button(`${n} · ${t(['도움 필요','약간 자신','어느 정도','대체로 자신','매우 자신'][n-1],['Need help','Slightly','Somewhat','Mostly','Very confident'][n-1])}`,()=>{a.answers[q[0]]=n;save();rerender();},{'data-answer':n,'aria-pressed':answer===n}))):el('div',{class:'tw-stack'},...q.options.map(o=>button(t(o.ko,o.en),()=>{a.situations[q.id]={choice:o.id,reason:answer?.reason||''};save();rerender();},{'data-situation':o.id,'aria-pressed':answer?.choice===o.id})));
  host.append(card(el('small',{text:step<12?t(...domains.find(d=>d[0]===q[1]).slice(1,3)):t('정답 점수 없이 선택의 절충을 살펴봅니다.','Explore trade-offs without a right-answer score.')}),el('h2',{text:step<12?t(q[2],q[3]):t(q.ko,q.en)}),options,step>=12?field('tw-reason',t('선택 이유 · 선택 사항','Reason · optional'),answer?.reason||'',v=>{if(a.situations[q.id]){a.situations[q.id].reason=v;save();}},{multiline:true,maxlength:800,disabled:!answer}):null));
  host.append(row(button(t('← 이전','← Previous'),()=>{a.step=Math.max(0,step-1);save();rerender();},{disabled:step===0}),button(t('다음 →','Next →'),()=>{a.step=step+1;save();rerender();},{id:'tw-assess-next',class:'tw-primary'}),button(t('부분 결과 보기','View partial results'),()=>{a.step=18;save();rerender();})));
 }else{const r=assessmentResult(a);const references=leaderPanel(c);references.open=true;host.append(references);host.append(card(el('h2',{text:'My Founder Decision Profile'}),el('p',{text:t(`${r.answered}/12 문항 · ${r.choices.length}/6 상황 완료. 점수는 답한 항목의 평균(1–5)입니다.`,`${r.answered}/12 items · ${r.choices.length}/6 situations. Scores average answered items on a 1–5 scale.`)}),radar(r.scores,domains.map(d=>t(d[1],d[2])),c.lang),el('div',{class:'tw-bars'},...r.scores.map(score=>{const d=domains.find(d=>d[0]===score.id);return el('div',{},el('p',{text:`${t(d[1],d[2])}: ${score.score??'—'} / 5 (${score.answered}/${score.total})`}),el('div',{class:'tw-bar-track'},el('div',{class:'tw-bar',style:`width:${(score.score||0)*20}%`})))})),note(founderNudge(a,c.lang)),r.strength?el('p',{text:t('상대적으로 자신감이 높은 영역: ','A relatively higher-confidence area: ')+t(...domains.find(d=>d[0]===r.strength).slice(1,3))}):null,el('p',{text:t('동점일 수 있으며 높은 자신감이 실제 숙련도를 보장하지는 않습니다. 결과는 금융 계산에 반영하지 않습니다.','Scores may tie. Confidence does not establish actual skill; these results never alter financial calculations.')})));
  for(const answer of r.choices){const s=situations.find(s=>s.id===answer.id);host.append(details(t(s.ko,s.en),el('p',{text:t(answer.option.ko,answer.option.en)}),el('p',{text:t(answer.option.tradeKo,answer.option.tradeEn)}),el('p',{text:answer.reason||t('이유 미입력','No reason entered')})));}
  host.append(row(button(t('답변 다시 보기','Review answers'),()=>{a.step=0;save();rerender();}),button(t('회사 구성 →','Build a venture →'),()=>c.go('builder'),{class:'tw-primary'}),button(t('보고서','Report'),()=>c.go('report'))));
 }

}

const standalone=document.getElementById('trusted-app');if(standalone)mountWorkspace(standalone,['market','founder','builder','world','report'].includes(params.get('mode'))?params.get('mode'):'builder',params.get('lang')==='en'?'en':'ko');
