import { makeNode } from './model.ts';
import type { GameMap } from './ai/localGenerator.ts';
export type PracticeStep='setup'|'map'|'play'|'playing'|'decision'|'review'|'done';
export type PracticeProgress={step:PracticeStep};
export const practiceSteps=[
  {id:'setup',title:'캐릭터 정하기',text:'위쪽의 ‘내 캐릭터 정하기’를 누르세요. 기본값을 살펴보고 ‘이대로 정하기’를 누르면 됩니다.'},
  {id:'map',title:'연습 지도 만들기',text:'위쪽의 ‘새 게임판 만들기’를 누른 뒤 ‘연습 지도 만들기’를 누르세요. 짧고 안전한 전용 지도를 준비합니다.'},
  {id:'play',title:'게임 시작하기',text:'위쪽의 ‘게임 시작’을 누르세요. 아래 지도에서 내 캐릭터가 자동으로 움직입니다.'},
  {id:'playing',title:'캐릭터가 이동하고 있어요',text:'캐릭터가 선택 지점에 닿으면 자동으로 멈춥니다. 멈출 때까지 지도의 움직임과 남은 에너지를 살펴보세요.'},
  {id:'decision',title:'이동 방법 고르기',text:'세 카드 중 하나를 누르면 다시 움직입니다. 계속 가는 방법을 고르면 다음 선택 지점을 만나고, 마지막에 돌아오기를 고르면 이번 판을 마칩니다.'},
  {id:'review',title:'결과 살펴보기',text:'한 판을 마쳤습니다. 점수와 각 선택의 결과를 확인한 뒤 ‘연습 마치고 돌아가기’를 누르세요.'},
  {id:'done',title:'연습 완료!',text:'이제 직접 게임할 준비가 됐습니다. 연습은 위쪽 ‘초보자 연습’에서 언제든 다시 할 수 있습니다.'},
] as const;
export function createPracticeMap():GameMap {
  const spawn=makeNode('start','practice-start',{x:0,y:60});spawn.data={...spawn.data,x:0,y:0,name:'출발점',radius:0};
  const unit=makeNode('ally','practice-unit',{x:220,y:60});unit.data={...unit.data,x:0,y:0,name:'내 연습 캐릭터',speed:32,battery:100,hp:100};
  const stages=[75,180,285].map((x,i)=>{const n=makeNode(i===0?'enemy':i===1?'weather':'checkpoint',`practice-stop-${i+1}`,{x:440+i*220,y:60});n.data={...n.data,x,y:0,radius:i===2?14:18,stage:i+1,name:['첫 번째 선택','두 번째 선택','마지막 선택'][i],description:'여기서 잠깐 멈추고 이동 방법을 골라요.'};return n;});
  const target=makeNode('target','practice-goal',{x:1100,y:60});target.data={...target.data,x:360,y:0,radius:20,name:'도착점'};
  const nodes=[spawn,unit,...stages,target];
  return {name:'처음 한 판 · 초보자 연습',description:'캐릭터 한 개로 세 번 선택하며 배우는 전용 연습 지도입니다.',nodes,edges:nodes.slice(0,-1).map((n,i)=>({id:`practice-link-${i}`,source:n.id,target:nodes[i+1].id,type:'smoothstep',animated:true})),source:'local',notice:'초보자 전용 연습입니다. 원래 게임과 기록은 보관해 두었습니다.',settings:{theme:'coast',difficulty:'easy',prompt:'초보자 전용 연습'}};
}
