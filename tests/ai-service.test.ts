import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createAIHandler,createBudget,validMap} from '../server/ai-service.mjs';
import {convertAIMap} from '../src/ai/openaiClient.ts';
import {stageNodes} from '../src/stages.ts';
const env={OPENAI_ENABLED:'true',OPENAI_API_KEY:'test-placeholder-not-a-real-secret',OPENAI_DAILY_LIMIT:'2'};
const input={theme:'coast',difficulty:'easy',prompt:'짧고 쉬운 지도'};
const map={name:'테스트 지도',description:'가상의 길찾기 게임',nodes:[
 {kind:'start',name:'출발점',x:0,y:0,radius:0,description:'출발해요'},
 {kind:'ally',name:'내 캐릭터',x:0,y:0,radius:60,description:'도착점으로 가요'},
 ...[180,420,660].map((x,i)=>({kind:i===0?'enemy':i===1?'weather':'checkpoint',name:`${i+1}번째 선택`,x,y:0,radius:40,description:'길을 골라요'})),
 {kind:'target',name:'도착점',x:900,y:0,radius:35,description:'도착해요'}]};
function budget(limit=2){mkdirSync('.local',{recursive:true});return createBudget(resolve(mkdtempSync('.local/ai-test-'),'usage.json'),limit,()=>Date.now(),0);}
function req(path='/api/scenario',body:unknown=input,headers:Record<string,string>={}){return new Request('http://127.0.0.1:8787'+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});}
function response(result:unknown){return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(result)}]}]}));}
test('no key, disabled mode, status and invalid requests never call OpenAI',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return response(map);};
 const disabled=createAIHandler({}, {fetcher,budget:budget()});assert.equal((await disabled(req())).status,503);
 const handler=createAIHandler(env,{fetcher,budget:budget()});
 const status=await handler(new Request('http://127.0.0.1:8787/api/status'));assert.equal((await status.json()).configured,true);
 assert.equal((await handler(req('/api/scenario',{...input,theme:'bad'}))).status,400);
 assert.equal((await handler(req('/api/scenario',input,{origin:'https://other.example'}))).status,403);
 assert.equal((await handler(req('/api/scenario',input,{'sec-fetch-site':'cross-site'}))).status,403);
 assert.equal((await handler(new Request('https://public.example/api/status'))).status,403);
 assert.equal((await handler(req('/api/unknown'))).status,404);assert.equal(calls,0);
});
test('one explicit call uses bounded structured Responses output, validates map and hides key',async()=>{
 let calls=0;const handler=createAIHandler(env,{budget:budget(),fetcher:async(url:string,options:{body:string;headers:Record<string,string>})=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const b=JSON.parse(options.body);assert.equal(b.store,false);assert.equal(b.max_output_tokens,2200);assert.equal(b.reasoning.effort,'none');assert.equal(b.text.format.strict,true);assert.equal(options.headers.Authorization,`Bearer ${env.OPENAI_API_KEY}`);return response(map);}});
 const result=await handler(req());const serialized=await result.text();assert.equal(result.status,200);assert(!serialized.includes(env.OPENAI_API_KEY));assert.equal(calls,1);
 const converted=convertAIMap(JSON.parse(serialized).result,input);assert.equal(converted.source,'openai');assert.equal(stageNodes(converted.nodes).length,3);
});
test('errors and refusals consume allowance without automatic retries',async()=>{
 let calls=0;const b=budget();const handler=createAIHandler(env,{budget:b,fetcher:async()=>{calls++;return new Response('provider error',{status:429});}});
 assert.equal((await handler(req())).status,502);assert.equal((await handler(req())).status,502);assert.equal((await handler(req())).status,429);assert.equal(calls,2);assert.equal(b.usage().used,2);
 const refused=createAIHandler(env,{budget:budget(),fetcher:async()=>new Response(JSON.stringify({status:'completed',output:[{content:[{type:'refusal',refusal:'no'}]}]}))});assert.equal((await refused(req())).status,502);
});
test('oversize inputs spend no allowance and output-token configuration is bounded',async()=>{
 let calls=0;const b=budget();const handler=createAIHandler({...env,OPENAI_MAX_OUTPUT_TOKENS:'999999'},{budget:b,fetcher:async(_url:string,o:{body:string})=>{calls++;assert.equal(JSON.parse(o.body).max_output_tokens,2200);return response(map);}});
 assert.equal((await handler(req('/api/scenario',{...input,prompt:'x'.repeat(19000)}))).status,413);assert.equal(b.usage().used,0);assert.equal(calls,0);
 assert.equal((await handler(req())).status,200);assert.equal(calls,1);
});
test('journal survives restart, resets next UTC day, rejects corrupt state and overlapping requests',()=>{
 mkdirSync('.local',{recursive:true});const file=resolve(mkdtempSync('.local/budget-test-'),'usage.json');let clock=Date.UTC(2026,11,15,1);
 const first=createBudget(file,1,()=>clock,30000);first.reserve();assert.throws(()=>first.reserve(),/busy/);first.release();assert.throws(()=>first.reserve(),/cooldown/);
 const restarted=createBudget(file,1,()=>clock,0);assert.equal(restarted.usage().used,1);assert.throws(()=>restarted.reserve(),/daily_limit/);
 clock+=86400000;assert.equal(restarted.usage().used,0);restarted.reserve();restarted.release();assert.equal(JSON.parse(readFileSync(file,'utf8')).count,1);
 writeFileSync(file,'bad-json');assert.throws(()=>restarted.reserve(),/budget_unavailable/);
});
test('review sends measured fields only and rejects invalid model or game data',async()=>{
 let calls=0;const handler=createAIHandler(env,{budget:budget(),fetcher:async(_url:string,o:{body:string})=>{calls++;const sent=JSON.parse(JSON.parse(o.body).input[1].content);assert.equal(sent.score,88);assert.equal(sent.date,undefined);assert.equal(sent.secret,undefined);return response({summary:'에너지를 아꼈어요.',strengths:['돌아서 가기를 선택했어요.'],improvements:['다음에는 시간을 비교해보세요.']});}});
 const report={scenario:'테스트',score:88,elapsed:30,units:[{name:'캐릭터',hp:90,energy:80,outcome:'goal'}],timeline:[{stage:1,title:'돌아서 가기',duration:20,energyUsed:10,hpLost:0}],secret:'not-sent'};
 assert.equal((await handler(req('/api/review',report))).status,200);assert.equal(calls,1);
 assert.equal((await handler(req('/api/review',{...report,score:999}))).status,400);
 const invalid=createAIHandler(env,{budget:budget(),fetcher:async()=>response({summary:'잘했어요',strengths:[],improvements:[]})});assert.equal((await invalid(req('/api/review',report))).status,502);
 assert.throws(()=>validMap({...map,nodes:map.nodes.slice(0,3)}));assert.throws(()=>convertAIMap({...map,nodes:map.nodes.map(n=>({...n,x:Infinity}))},input));
});
