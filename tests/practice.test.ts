import {test} from 'node:test';
import assert from 'node:assert/strict';
import {useStore} from '../src/store.ts';
import {defaultForces} from '../src/gameSettings.ts';
import {presetMap,defaultMapSettings} from '../src/ai/localGenerator.ts';
import {parseScenario} from '../src/serialization.ts';
const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>memory.set(key,value),removeItem:(key:string)=>memory.delete(key)}});
const s=()=>useStore.getState();
function normal(){if(s().practice)s().exitPractice();s().reset();s().applyMap(presetMap(defaultMapSettings));s().configure({...defaultForces,count:3,speed:38});}
function prepared(){s().beginPractice();s().configure(defaultForces);s().applyMap(presetMap(defaultMapSettings));s().run();}
test('practice follows setup/map/play, completes three real choices and never adds normal history',()=>{
 normal();const before=JSON.parse(s().exportScenario()),history=structuredClone(s().history);
 s().beginPractice();assert.equal(s().practice?.step,'setup');s().run();assert.equal(s().status,'ready');
 s().configure(defaultForces);assert.equal(s().practice?.step,'map');s().run();assert.equal(s().status,'ready');
 s().applyMap(presetMap(defaultMapSettings));assert.equal(s().practice?.step,'play');s().run();
 const stages:number[]=[];
 for(let i=0;i<4000&&s().status!=='complete';i++){
  if(s().decision){stages.push(s().decision!.stage);s().choose((['A','C','B'] as const)[s().decision!.stage-1]);}
  else s().tick(.1);
 }
 assert.equal(s().status,'complete');assert.deepEqual(stages,[1,2,3]);assert(s().practiceReport);assert(s().practiceReport!.units.every(u=>u.outcome==='goal'));assert.deepEqual(s().history,history);
 assert.deepEqual(JSON.parse(s().exportScenario()),before);s().exitPractice();assert.deepEqual(JSON.parse(s().exportScenario()),before);assert.equal(s().practice,null);
});
test('restart and exit preserve original setup and interrupted runtime',()=>{
 normal();s().run();s().tick(.1);const drones=structuredClone(s().drones),elapsed=s().elapsed,forces=structuredClone(s().forces);
 s().beginPractice();s().configure(defaultForces);s().beginPractice();s().exitPractice();assert.equal(s().status,'paused');assert.deepEqual(s().drones,drones);assert.equal(s().elapsed,elapsed);assert.deepEqual(s().forces,forces);s().reset();
});
test('practice persistence saves the original map and keeps tutorial progress out of normal game',()=>{
 normal();const original=parseScenario(s().exportScenario()),originalNodes=structuredClone(s().nodes);prepared();
 const partial=useStore.persist.getOptions().partialize!(s()) as {scenario:string;nodes:unknown[];forces:unknown;practice?:unknown;tutorialSeen:boolean};
 assert.equal(partial.scenario,original.scenario);assert.deepEqual(partial.nodes,originalNodes);assert.deepEqual(partial.forces,original.forces);assert.equal(partial.practice,undefined);assert.equal(partial.tutorialSeen,true);s().exitPractice();
});
test('v4 migration retains history, custom labels and settings while translating old automatic labels',()=>{
 normal();const old=structuredClone({nodes:s().nodes,edges:s().edges,forces:s().forces,history:s().history,mapSettings:s().mapSettings});
 old.nodes[0].data.name='Spawn';old.nodes[1].data.name='내가 붙인 이름';
 const migrated=useStore.persist.getOptions().migrate!(old,4) as Partial<ReturnType<typeof s>>;
 assert.equal(migrated.nodes![0].data.name,'출발점');assert.equal(migrated.nodes![1].data.name,'내가 붙인 이름');assert.deepEqual(migrated.history,old.history);assert.equal(migrated.forces!.speed,38);assert.equal(migrated.tutorialSeen,false);
});
