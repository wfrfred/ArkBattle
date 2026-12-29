import assert from "node:assert/strict"
import {battle,player,account} from "../../packages/battle/test/helpers/battle.js"
import {spawn} from "../../packages/battle/test/helpers/unit.js"
import {spawnEnemy} from "../../packages/battle/test/helpers/enemy.js"
import {tables} from "../../packages/battle/test/helpers/tables.js"
import {Hooks} from "../../packages/battle/dist/core/hook.js"
import {step} from "../../packages/battle/dist/core/battle/index.js"
import * as units from "../../packages/battle/dist/core/unit/index.js"
import * as cards from "../../packages/battle/dist/core/battle/deployment/deck/card/index.js"
import {at} from "../../packages/battle/dist/core/battlefield/occupancy.js"
import {resolve} from "../../packages/battle/dist/content/operators/medic/multi-target-medic/nightingale/parameters.js"
import * as nightingale from "../../packages/battle/dist/content/operators/medic/multi-target-medic/nightingale/unit.js"
import {supply} from "../../packages/battle/dist/content/operators/medic/multi-target-medic/nightingale/summons/card.js"
import {projectBattleSnapshot} from "../../packages/web/dist/lib/integration.js"
import * as platform from "../../packages/battle/dist/content/devices/shooting-platform.js"
import {disappear} from "../../packages/battle/dist/core/unit/capability/presence/index.js"
import {supplyHooks,lowlandSite} from "../../packages/battle/dist/content/operators/vanguard/tactician/card.js"

const cfg={elite:2,level:90,potential:1,trust:100,skillIndex:0,skillLevel:10,module:null}
const params=resolve(cfg,tables)
const real=nightingale.create(params)
const dummy={id:"demo-owner",ownership:{},deployable:{...real.deployable,refund:null,retreatRestrictions:[]},occupancy:real.occupancy,range:real.range,hooks:supply(params.cage)}
const initial={definition:nightingale.createCard(params),unitDefinition:dummy}
const pre=battle([], {initialCards:[initial,initial]})
const all=state=>[...cards.all(state,player(state))]
const [a,b]=all(pre)
const request=(card,tilePosition,direction=null)=>({card:card.ref,tilePosition,direction,quote:{dp:null,stock:0,slots:0}})
const left=cards.deploy(pre,request(a,[1,1],"RIGHT"))
const both=cards.deploy(left,request(b,[5,1],"LEFT"))
const [,,one,two]=all(both)
assert.equal(all(both).length,4)
const active=state=>[one,two].map(c=>cards.canDeploy(state,request(c,[2,1])))
assert.deepEqual(active(both),[true,true])
assert(!cards.canDeploy(both,request(one,[2,1],"RIGHT")))
assert(!cards.canDeploy(both,request(one,[1,1])))
const host=a.ref.get(both).units[0]
assert(!('skill' in host.get(both)) && !('vitality' in host.get(both)))
const withdrawn=units.remove(both,host,{reason:"SCRIPT"})
assert.deepEqual(active(withdrawn),[false,true])
console.log("Nightingale", {owners:2,cages:all(both).slice(2).map(c=>c.unitDefinition.id),both:active(both),firstWithdrawn:active(withdrawn),ownerKeys:Object.keys(host.get(both)),previewHistory:account(both).history.length})
const tile=[1,1]
const site={occupancy:{tile,direction:null}}
const marker={id:"test/reserved",occupancy:{slot:"OCCUPANT"},hooks:Hooks.empty()}
const put=(state,def=marker)=>spawn(state,def,tile,site)
const project=(state,ref)=>projectBattleSnapshot(state,id=>id).units.find(u=>u.id===ref.id)
const reserved=put(pre)
const base=step(reserved.state,[])
const visual=project(base,reserved.ref)
assert.equal(visual.present,true)
assert(!cards.canDeploy(base,request(a,tile,"RIGHT")))
assert.equal(account(base).history.length,0)
const attempt=units.remove(base,reserved.ref,{reason:"SCRIPT"})
const denied={...request(a,tile,"RIGHT"),quote:null}
assert(!cards.canDeploy(attempt,denied))
assert.equal(at(base.battlefield,tile).occupant,reserved.ref)
const realRequest=request(a,tile,"RIGHT")
const placed=cards.deploy(attempt,realRequest)
assert.equal(at(placed.battlefield,tile).occupant,a.ref.get(placed).units[0])
console.log("Marker",{role:visual.role,side:visual.side,present:visual.present,initial:reserved.state.events.map(e=>e.type),afterPaidFailure:at(base.battlefield,tile).occupant===reserved.ref,afterFree:placed.events.map(e=>e.type)})
const actualPlatform=platform.create({maxHp:500,recoverySpeed:0,taunt:0,groupTags:[]})
const support=put(pre,actualPlatform)
const top=put(support.state)
assert.equal(top.ref.get(top.state).occupancy.pair.support.ref,support.ref)
const reverse=put(reserved.state,actualPlatform)
assert.equal(reverse.ref.get(reverse.state).occupancy.pair.occupant.ref,reserved.ref)
const cleared=units.remove(top.state,support.ref,{reason:"SCRIPT"})
assert.equal(top.ref.get(cleared),undefined)
const chest=s=>spawnEnemy(s,"enemy_9038_achest","WALK",{destination:null}).state
const cleared2=chest(reserved.state)
assert.equal(reserved.ref.get(cleared2),undefined)
console.log("Removed by", [cleared,cleared2].map(state=>state.events.filter(e=>e.type==="UNIT_REMOVED").map(e=>[e.unit.definition.id,e.reason])))
const hidden=put(pre,{...marker,presence:{}})
const absent=units.update(hidden.state,hidden.ref,disappear())
assert(!project(absent,hidden.ref).present)
assert.equal(at(absent.battlefield,tile).occupant,hidden.ref)
assert.equal(hidden.ref.get(chest(absent)),undefined)
console.log("Presence off", {events:absent.events.map(e=>e.type),stillOccupied:true,clearedByTreasure:true})

import {tokenId,resolve as vigilParams} from "../../packages/battle/dist/content/operators/vanguard/tactician/vigil/parameters.js"
import * as vigil from "../../packages/battle/dist/content/operators/vanguard/tactician/vigil/unit.js"
const vp=vigilParams(cfg,tables)
const vd=vigil.create(vp)
const stripped=(def,hooks=Hooks.empty())=>({
  id:def.id,occupancy:def.occupancy,ownership:{},
  deployable:{placement:def.deployable.placement,refund:null,retreatRestrictions:[]},
  hooks
})
const vOwner={...stripped(vd),range:vd.range,
  hooks:supplyHooks(tokenId,0,owner=>({
    ...stripped(vd),id:tokenId,tacticianOwner:owner.reference,
    deployable:{placement:vp.wolf.position,refund:null,retreatRestrictions:[]}
  }),lowlandSite)}
const pv=battle([],{initialCards:[{definition:vigil.createCard(vp),unitDefinition:vOwner}]})
const [v]=all(pv)
for (const direction of ["RIGHT","LEFT"]) {
  const placed=cards.deploy(pv,request(v,[3,1],direction))
  const [,wolf]=all(placed)
  const sites=[[1,1],[5,1]].map(pos=>cards.canDeploy(placed,request(wolf,pos)))
  assert.deepEqual(sites,[direction==="LEFT",direction==="RIGHT"])
  const goal=direction==="RIGHT"?[5,1]:[1,1]
  const withWolf=cards.deploy(placed,request(wolf,goal))
  const ref=at(withWolf.battlefield,goal).occupant
  assert(!("vitality" in ref.get(withWolf)))
  const ended=units.remove(withWolf,v.ref.get(withWolf).units[0],{reason:"SCRIPT"})
  assert.equal(ref.get(ended),undefined)
  console.log("Vigil",direction,sites,"wolf removed on owner departure")
}

import * as terrain from "../../packages/battle/dist/content/terrain/definition.js"
import {createTerrainEffect} from "../../packages/battle/dist/content/terrain/controller.js"
import * as effects from "../../packages/battle/dist/core/effect/index.js"
import {create as createTile} from "../../packages/battle/dist/core/battlefield/map/tile.js"
import {Tiles} from "../../packages/battle/dist/core/battlefield/map/tiles.js"
import {create as createMap,get} from "../../packages/battle/dist/core/battlefield/map/map.js"
import {battleEffectInitial} from "../../packages/battle/test/helpers/effect.js"
for (const [type,params] of [
  [terrain.infection,{damage:80,attackBonusRatio:0.2,attackSpeedBonus:20,durationTicks:65}],
  [terrain.mire,{stackIntervalTicks:30,massThreshold:3,attackSpeedPerStack:-0.05,moveSpeedRatioPerStack:-0.05,maxStacks:10}],
]){
  const tileDef={terrain:type.create(params),initial:{
    elevation:"LOWLAND",placement:"ALL",passability:"ALL",walkCost:1,
    allowsBlocking:true,siteCondition:null,collision:null
  }}
  const map=createMap(2,2,Array.from({length:4}).reduce(t=>t.add(createTile(tileDef)),Tiles.empty()),[],[])
  const start=battle([],{map,initialEffects:[{definition:createTerrainEffect(type,null),...battleEffectInitial}]})
  for (const visible of [true,false]) {
    const item=put(start,visible?marker:{...marker,presence:{}})
    let state=visible?item.state:units.update(item.state,item.ref,disappear())
    for(let i=0;i<32;i++) state=step(state,[])
    const attached=effects.forHost(state,item.ref).map(e=>e.definition.id).toArray()
    console.log("Terrain",type.id,visible,attached)
    assert.equal(attached.length,visible?1:0)
  }
}

import * as observer from "../../packages/battle/dist/core/battle/unit-hook.js"
// One reserved site, fixed throughout this experiment. Production would read current board state.
const ensure=s=>at(s.battlefield,tile)?.occupant || get(s.battlefield.map,tile).state.placement==="NONE"?s:put(s).state
const tracking=s=>observer.setHook(s,observer.removed,{
 id:"demo/reserve",priority:0,invoke:state=>({state:ensure(state),value:undefined})
})
const restored=units.remove(tracking(top.state),support.ref,{reason:"SCRIPT"})
assert.equal(at(restored.battlefield,tile).occupant.get(restored).definition,marker)
const blocked=spawnEnemy(tracking(reserved.state),"enemy_9038_achest","WALK",{destination:null})
assert.equal(at(blocked.state.battlefield,tile)?.occupant??null,null)
const reopened=units.remove(blocked.state,blocked.ref,{reason:"SCRIPT"})
assert.equal(at(reopened.battlefield,tile).occupant.get(reopened).definition,marker)
console.log("Reservation restored after platform or treasure exit")

import {deployOperator,target} from "../../packages/battle/test/helpers/scenario.js"
import {resolveAttack} from "../../packages/battle/dist/core/unit/capability/offense/index.js"
import {resolve as rosParams} from "../../packages/battle/dist/content/operators/sniper/flinger/rosmontis/parameters.js"
import * as ros from "../../packages/battle/dist/content/operators/sniper/flinger/rosmontis/unit.js"
const caster=s=>target(s,[5,0],{profession:{base:"CASTER",sub:null,extra:[]},side:{value:"ALLY"}})
const ro=deployOperator(ros,rosParams(cfg,tables),[2,1])
const c1=caster(ro.state)
const c2=caster(c1.state)
const withMarker=put(c2.state)
const undo=units.remove(withMarker.state,withMarker.ref,{reason:"SCRIPT"})
const bonuses=state=>[ro.ref,c1.ref,c2.ref].map(r=>resolveAttack(state,r.get(state)))
assert.deepEqual(bonuses(c2.state),bonuses(undo))
assert.equal(c2.state.rngState,undo.rngState)
const faded=units.update(c1.state,c1.ref,disappear())
const atk=s=>resolveAttack(s,ro.ref.get(s))
const recalculated=put(faded).state
console.log("Rosmontis, test caster with Presence",{stable:bonuses(undo),before:atk(faded),after:atk(recalculated),withoutMarkerNextTick:atk(step(faded,[]))})
assert.notEqual(atk(faded),atk(recalculated))
assert.equal(atk(recalculated),atk(step(faded,[])))
