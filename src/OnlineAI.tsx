import {useEffect,useState} from 'react';
import {Sparkles} from 'lucide-react';
import {getAIStatus,explainResult} from './ai/openaiClient';
import type {AIStatus,AIExplanation} from './ai/openaiClient';
import type {RunRecord} from './ai/review';
export function useAIConnection(){const [status,setStatus]=useState<AIStatus|null>(null);useEffect(()=>{let active=true;getAIStatus().then(s=>{if(active)setStatus(s);});return()=>{active=false;};},[]);return {status,refresh:async()=>{const s=await getAIStatus();setStatus(s);return s;}};}
export function AIConnectionNote({status}:{status:AIStatus|null}){return <p className="online-ai-note">{status?.configured?`유료 AI 연결 준비됨 · 오늘 ${status.used}/${status.limit}회 사용 · 자동으로 요청하지 않아요.`:<>지금은 무료 모드예요. <a href="https://github.com/cwh2940-stack/tac-flow-rts/blob/main/docs/API_SETUP.ko.md" target="_blank" rel="noreferrer">API 연결 안내</a>에 따라 내 컴퓨터에서 설정하면 유료 AI를 선택할 수 있어요.</>}</p>;}
// Session cache prevents reopening a report from spending another request.
const cache=new Map<string,AIExplanation>();
export function OnlineReview({record}:{record:RunRecord}){
 const {status,refresh}=useAIConnection();const [answer,setAnswer]=useState<AIExplanation|null>(cache.get(record.id)??null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setAnswer(cache.get(record.id)??null);setError('');},[record.id]);
 async function run(){if(busy)return;setBusy(true);setError('');try{const result=await explainResult(record);if(cache.size>=30)cache.delete(cache.keys().next().value!);cache.set(record.id,result);setAnswer(result);}catch(e){setError(e instanceof Error?e.message:'AI 설명을 불러오지 못했어요. 기본 결과는 그대로 볼 수 있어요.');}finally{setBusy(false);await refresh();}}
 return <section className="online-review"><h3><Sparkles size={17}/>AI에게 이번 판 설명 듣기</h3><p>아래 버튼을 직접 누를 때만 점수·선택 이력·남은 자원을 OpenAI에 보내 자세한 설명을 받아요. 기본 점수와 결과는 바뀌지 않아요.</p><AIConnectionNote status={status}/>{!answer&&<button className="button ai-button" disabled={busy||!status?.configured||status.used>=status.limit} onClick={()=>void run()}>{busy?'AI가 설명을 쓰고 있어요…':'유료 AI 설명 1회 요청하기'}</button>}{error&&<p role="status" className="online-ai-error">{error} 기본 해설은 위에 그대로 남아 있어요.</p>}{answer&&<div className="online-ai-answer"><b>OpenAI 추가 해설</b><p>{answer.summary}</p><h4>잘한 점</h4>{answer.strengths.map((p,i)=><p key={i}>{p}</p>)}<h4>다음에 해볼 것</h4>{answer.improvements.map((p,i)=><p key={i}>{p}</p>)}</div>}</section>;
}
