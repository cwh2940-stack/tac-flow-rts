import type {Kind} from './model.ts';
export const groupNames:Record<string,string>={SCENARIO:'시작과 끝',ENTITY:'캐릭터와 도착점',EVENT:'지도 위 구역'};
export const gradeNames={S:'아주 잘했어요',A:'잘했어요',B:'괜찮아요',C:'다시 도전해요'};
export const typeNames:Record<Kind,string>={start:'출발점',success:'성공 표시',fail:'종료 표시',ally:'내 캐릭터',enemy:'감시 구역',target:'도착점',weather:'방해 구역',jamming:'신호가 약한 구역',ambush:'에너지가 줄어드는 구역',checkpoint:'선택 지점'};
export function easyDefaultName(name:string,kind:Kind){
 const old=['Spawn','Start','Victory','Defeat','Blue Unit','Ally Drone','Enemy Drone','Red Sensor Zone','Goal','Target','Hazard Zone','Weather Hazard','Interference Zone','Jamming Zone','Energy Drain Zone','Ambush','Checkpoint'];
 const stages:Record<string,string>={'1차 접촉 판단':'첫 번째 선택','2차 경로 재평가':'두 번째 선택','3차 최종 진입':'마지막 선택','1차 정찰·접촉':'첫 번째 선택','2차 방해 구역':'두 번째 선택'};
 if(stages[name])return stages[name];
 if(old.includes(name))return typeNames[kind];
 if(/^Blue \d+ ·/.test(name))return name.replace(/^Blue (\d+)/,'내 캐릭터 $1').replace('정찰형','빠른형').replace('균형형','기본형').replace('돌파형','튼튼한형');
 return name;
}

export function easyDefaultDescription(description:string){
 if(description==='가상 Blue 팀 유닛입니다. HP와 에너지를 관리하며 Goal까지 이동하세요.')return '내 캐릭터입니다. 체력과 에너지를 살펴보며 도착점까지 이동하세요.';
 if(description==='우회해도 다음 필수 판단 단계로 이동합니다.')return '돌아서 가도 다음 선택 지점으로 이동해요.';
 return description;
}
export function easyScenarioName(name:string){
 if(name==='Operation Silent Horizon')return '처음 만드는 게임판';
 const match=name.match(/^(해안 거점 돌파|도심 방어선 돌파|야간 침투) · (초급|중급|고급)$/);
 if(!match)return name;
 const places:Record<string,string>={'해안 거점 돌파':'바닷가 길찾기','도심 방어선 돌파':'도시 길찾기','야간 침투':'밤길 찾아가기'};
 const levels:Record<string,string>={'초급':'쉬움','중급':'보통','고급':'어려움'};
 return `${places[match[1]]} · ${levels[match[2]]}`;
}
