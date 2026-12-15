import type {Kind} from './model.ts';
export const groupNames:Record<string,string>={SCENARIO:'시작과 끝',ENTITY:'캐릭터와 도착점',EVENT:'지도 위 구역'};
export const gradeNames={S:'아주 잘했어요',A:'잘했어요',B:'괜찮아요',C:'다시 도전해요'};
export const typeNames:Record<Kind,string>={start:'출발점',success:'성공 표시',fail:'종료 표시',ally:'내 캐릭터',enemy:'감시 구역',target:'도착점',weather:'방해 구역',jamming:'신호가 약한 구역',ambush:'에너지가 줄어드는 구역',checkpoint:'선택 지점'};
export function easyDefaultName(name:string,kind:Kind){
 const old=['Spawn','Start','Victory','Defeat','Blue Unit','Ally Drone','Enemy Drone','Red Sensor Zone','Goal','Target','Hazard Zone','Weather Hazard','Interference Zone','Jamming Zone','Energy Drain Zone','Ambush','Checkpoint'];
 if(old.includes(name))return typeNames[kind];
 if(/^Blue \d+ ·/.test(name))return name.replace(/^Blue (\d+)/,'내 캐릭터 $1').replace('정찰형','빠른형').replace('균형형','기본형').replace('돌파형','튼튼한형');
 return name;
}
