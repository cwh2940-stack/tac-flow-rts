import {makeNode} from '../model.ts';
import type {Kind} from '../model.ts';
import {presetMap} from './localGenerator.ts';
import type {MapRequest,GameMap} from './localGenerator.ts';
import type {RunRecord} from './review.ts';
export type AIStatus={configured:boolean;model:string;used:number;limit:number;maxOutputTokens:number};
export type AIExplanation={summary:string;strengths:string[];improvements:string[]};
const messages:Record<string,string>={not_configured:'내 컴퓨터의 AI 연결 설정을 확인해주세요.',invalid_key:'키가 올바르지 않거나 사용할 권한이 없어요.',daily_limit:'오늘 정한 사용 횟수를 모두 썼어요.',cooldown:'요청 사이에 30초를 기다려주세요.',busy:'이전 AI 요청을 처리 중이에요.',provider_limit:'OpenAI의 사용 한도나 잔액을 확인해주세요.',budget_unavailable:'사용 횟수 기록을 읽지 못해 유료 요청을 멈췄어요.'};
export async function getAIStatus():Promise<AIStatus|null>{
 // Public static sites and offline HTML never attempt to find a paid backend.
 if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return null;
 try{const r=await fetch('/api/status',{signal:AbortSignal.timeout(2000),cache:'no-store'});if(!r.ok)return null;const d=await r.json();return typeof d.configured==='boolean'&&typeof d.model==='string'&&Number.isFinite(d.used)&&Number.isFinite(d.limit)?d:null;}catch{return null;}
}
async function requestAI(path:string,input:unknown){
 if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw Error('유료 AI는 내 컴퓨터에서 연결한 버전에서 사용할 수 있어요.');
 try{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});const data=await r.json();if(!r.ok)throw Error(messages[data.code]??'AI가 응답하지 못했어요. 설정과 연결 상태를 확인해주세요.');return data.result;}
 catch(e){if(e instanceof Error&&e.name==='TimeoutError')throw Error('AI 응답 시간이 길어져 중단했어요. 자동으로 재요청하지 않아요.');if(e instanceof TypeError||e instanceof SyntaxError)throw Error('내 컴퓨터의 AI 서버와 연결하지 못했어요. 실행 상태를 확인해주세요.');throw e;}
}
export function convertAIMap(raw:unknown,request:MapRequest):GameMap{
 const m=raw as {name:string;description:string;nodes:{kind:Kind;name:string;x:number;y:number;radius:number;description:string}[]};
 if(!m||typeof m.name!=='string'||m.name.length>80||typeof m.description!=='string'||m.description.length>500||!Array.isArray(m.nodes)||m.nodes.length<6||m.nodes.length>9)throw Error('AI 지도 형식이 올바르지 않아요.');
 const kinds=['start','ally','target','enemy','weather','jamming','checkpoint'];
 for(const n of m.nodes)if(!n||!kinds.includes(n.kind)||typeof n.name!=='string'||n.name.length>60||typeof n.description!=='string'||n.description.length>300||![n.x,n.y,n.radius].every(Number.isFinite)||n.x< -200||n.x>1200||n.y< -200||n.y>1200||n.radius<0||n.radius>130)throw Error('AI 지도 값이 올바르지 않아요.');
 for(const kind of ['start','ally','target'])if(m.nodes.filter(n=>n.kind===kind).length!==1)throw Error('출발점, 캐릭터, 도착점이 필요해요.');
 const start=m.nodes.find(n=>n.kind==='start')!,goal=m.nodes.find(n=>n.kind==='target')!;
 if(Math.hypot(goal.x-start.x,goal.y-start.y)<400)throw Error('도착점이 너무 가까워요.');
 const zones=m.nodes.filter(n=>!['start','ally','target'].includes(n.kind)).sort((a,b)=>((a.x-start.x)*(goal.x-start.x)+(a.y-start.y)*(goal.y-start.y))-((b.x-start.x)*(goal.x-start.x)+(b.y-start.y)*(goal.y-start.y)));
 if(zones.length<3||zones.some(n=>n.radius<15||Math.hypot(n.x-start.x,n.y-start.y)<n.radius+30||Math.hypot(n.x-goal.x,n.y-goal.y)<n.radius+30))throw Error('선택 지점이 너무 가깝거나 부족해요.');
 const sequence=[start,m.nodes.find(n=>n.kind==='ally')!,...zones,goal];
 const nodes=sequence.map((n,i)=>{const node=makeNode(n.kind,`ai-${i}`,{x:i*235,y:80});const stage=zones.indexOf(n);node.data={...node.data,...n,...(n.kind==='ally'?{x:start.x,y:start.y}:{}),...(stage>=0&&stage<3?{stage:stage+1}:{})};return node;});
 return {name:m.name,description:m.description,nodes,edges:nodes.slice(0,-1).map((n,i)=>({id:`ai-link-${i}`,source:n.id,target:nodes[i+1].id,type:'smoothstep',animated:true})),source:'openai',notice:'OpenAI로 만든 게임판이에요. 이동과 성공 예상값은 기존 게임 규칙으로 계산해요.',settings:{...request}};
}
export async function createMap(request:MapRequest,online=false):Promise<GameMap>{
 if(!online)return presetMap(request);
 try{return convertAIMap(await requestAI('/api/scenario',request),request);}catch(e){return presetMap(request,`${e instanceof Error?e.message:'AI 연결에 실패했어요.'} 무료 게임판으로 대신 만들었어요.`);}
}
export async function explainResult(record:RunRecord):Promise<AIExplanation>{
 const raw=await requestAI('/api/review',{scenario:record.scenario,score:record.score,elapsed:record.elapsed,units:record.units.map(u=>({name:u.name,hp:u.hp,energy:u.energy,outcome:u.outcome})),timeline:record.timeline.map(t=>({stage:t.stage,title:t.title,duration:t.duration,energyUsed:t.energyUsed,hpLost:t.hpLost}))});
 if(!raw||typeof raw.summary!=='string'||raw.summary.length>1000||!['strengths','improvements'].every(k=>Array.isArray(raw[k])&&raw[k].length>=1&&raw[k].length<=3&&raw[k].every((v:unknown)=>typeof v==='string'&&v.length<=500)))throw Error('AI 설명 형식이 올바르지 않아요. 기본 결과를 확인해주세요.');
 return raw;
}
