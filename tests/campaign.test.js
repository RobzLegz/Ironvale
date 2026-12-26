import test from 'node:test'
import assert from 'node:assert/strict'
import {campaigns,missions,TICK,BABY} from '../src/data.js'
import {create,remove,spawn} from '../src/world.js'
import {objectiveStatus} from '../src/objectives.js'
import {campaignProgress,encode,decode} from '../src/storage.js'
import {cast} from '../src/combat.js'
import {construct,enqueue,order,deposit,gather} from '../src/economy.js'
import {outcome,tick} from '../src/sim.js'
import {distance,path,point} from '../src/grid.js'

const match=objective=>create({mission:missions.find(m=>m.objective===objective).id})
const own=(s,kind)=>s.entities.filter(e=>!e.owner&&e.kind===kind)
function run(s,seconds){
  for(let t=0;t<seconds*TICK&&!s.result;t++)tick(s)
}
function reachable(s,unit,target,range){
  const steps=path(s,unit,target,range,true)
  assert.ok(steps.length&&distance(point(s,steps.at(-1)),target)<=range,s.opts.title)
}
test('campaign IDs, legacy unlocks and independent completion counts survive saves',()=>{
  assert.equal(campaigns.length,10)
  assert.equal(missions.length,33)
  assert.deepEqual(campaignProgress(2),[2,0,0,0,0,0,0,0,0,0])
  assert.deepEqual(campaignProgress([1,3]),[1,3,0,0,0,0,0,0,0,0])
  assert.deepEqual(campaignProgress([1,2,3,2,3,1,2]),[1,2,3,2,3,1,2,0,0,0])
  assert.deepEqual(campaignProgress([3,3,3,3,3,3,3,4,4,4]),campaigns.map(b=>b.chapters.length))
  for(const [i,m] of missions.entries()){
    assert.equal(campaigns[m.campaign].chapters[m.chapter].id,i)
    const s=create({mission:i})
    assert.equal(outcome(s),'')
    s.profile={music:0,fx:50,edge:true,zoom:2,unlocked:i<3?3:[2,1,3,0]}
    run(s,5)
    const copy=decode(encode(s))
    assert.deepEqual(objectiveStatus(copy),objectiveStatus(s))
    assert.deepEqual(copy.profile,s.profile)
    assert.equal(copy.result,'')
  }
  const bad=match('fleet')
  bad.profile={music:0,fx:50,edge:true,zoom:2,unlocked:[1,4,3,0]}
  assert.throws(()=>decode(encode(bad)))
  delete bad.profile
  bad.opts.mission=missions.length
  assert.throws(()=>decode(encode(bad)))
})
test('Blackwater Quay can be won by building a rig and training two Corsairs',()=>{
  const s=match('fleet'),[dock]=own(s,'dock')
  assert.equal(construct(s,own(s,'tanker')[0],'platform',20,21),'')
  run(s,90)
  assert.ok(s.players[0].bank[2]>=480)
  assert.equal(s.result,'')
  for(let i=0;i<2;i++)assert.equal(enqueue(s,dock,'ship'),'')
  run(s,45)
  assert.equal(s.result,'Victory')
})
test('marked targets are reachable and only the original targets must fall',()=>{
  for(const [k,kind,range,n] of [['batteries','galley',9,3],['ports','galley',9,2],['halls','siege',7,2],['totems','siege',7,3],
    ['works','siege',7,2],['admirals','galley',9,4],['aeries','drake',4,3]]){
    const s=match(k),targets=s.entities.filter(e=>e.landmark==='destroy')
    assert.equal(targets.length,n)
    for(const target of targets)reachable(s,own(s,kind)[0],target,range)
    for(const target of targets){
      assert.equal(outcome(s),'')
      remove(s,target)
    }
    assert.equal(outcome(s),'Victory')
  }
})
test('the first shipyard, Hexbinder and Astral Spire cannot be replaced',()=>{
  for(const objective of ['ports','escort','vigil']){
    const s=decode(encode(match(objective)))
    const target=s.entities.find(e=>['protect','escort'].includes(e.landmark))
    remove(s,target)
    spawn(s,0,target.kind,target.x,target.y)
    assert.equal(outcome(s),'Defeat')
  }
})
test('both marked roads take workers to legal, buildable hall sites',()=>{
  const s=match('outposts'),builders=own(s,'worker')
  const sites=objectiveStatus(s).markers
  assert.equal(sites.length,2)
  for(const [i,{x,y}] of sites.entries()){
    for(const kind of ['sword','archer'])order(own(s,kind)[i],{type:'march',x:x+5,y:y+5})
  }
  run(s,20)
  for(const [i,{x,y}] of sites.entries())order(builders[i],{type:'move',x,y})
  run(s,15)
  for(const [i,{x,y}] of sites.entries()){
    assert.equal(construct(s,builders[i],'hall',x+1,y+1),'')
  }
  assert.equal(outcome(s),'')
  run(s,40)
  assert.equal(s.result,'Victory')
})
test('the Hexbinder can reach the pass and must personally enter the marked area',()=>{
  const s=match('escort'),mage=own(s,'mage')[0]
  const [{x,y}]=objectiveStatus(s).markers
  reachable(s,mage,{x,y},0)
  const substitute=spawn(s,0,'mage',x+1,y+1)
  assert.equal(outcome(s),'')
  remove(s,substitute)
  for(const key of ['blade','mail'])assert.equal(enqueue(s,own(s,'smith')[0],key),'')
  for(let i=0;i<3;i++)assert.equal(enqueue(s,own(s,'stable')[0],'knight'),'')
  run(s,42)
  assert.equal(cast(s,mage,'spell',{x:15,y:12},()=>{}),'')
  for(const unit of [...own(s,'knight'),...own(s,'sword')])order(unit,{type:'march',x:x+3,y:y+3})
  run(s,45)
  order(mage,{type:'move',x:x+3,y:y+3})
  run(s,35)
  assert.equal(s.result,'Victory')
})
test('survey requires both scouting and research',()=>{
  const s=match('survey'),kite=own(s,'scout')[0],[spire]=own(s,'spire')
  const markers=objectiveStatus(s).markers
  assert.equal(markers.length,3)
  for(const {x,y} of markers){
    order(kite,{type:'move',x:x+3,y:y-6})
    run(s,18)
  }
  assert.equal(objectiveStatus(s).markers.length,0)
  assert.equal(s.result,'')
  assert.equal(enqueue(s,spire,'spell'),'')
  run(s,16)
  assert.equal(enqueue(s,spire,'storm'),'')
  run(s,20)
  assert.equal(s.result,'Victory')
})
test('the vigil ends at seven minutes, with a late raid on Baby',()=>{
  const s=match('vigil')
  s.opts.difficulty=BABY
  run(s,299)
  for(const rival of s.players.slice(1))assert.equal(rival.ai.raid,0)
  run(s,20)
  for(const rival of s.players.slice(1))assert.ok(rival.ai.raid>s.time)
  run(s,101)
  assert.equal(s.time,420*TICK)
  assert.equal(s.result,'Victory')
})

test('the smiths need full repairs and both original forges must survive',()=>{
  const s=match('restore')
  own(s,'smith').forEach((forge,i)=>order(own(s,'worker')[i],{type:'repair',id:forge.id}))
  run(s,10)
  assert.equal(outcome(s),'')
  run(s,30)
  assert.equal(s.result,'Victory')
})
test('the Iron Muster requires both upgrades and four guards at the rally point',()=>{
  const s=match('muster')
  for(const key of ['mail','blade'])assert.equal(enqueue(s,own(s,'smith')[0],key),'')
  for(let i=0;i<2;i++)assert.equal(enqueue(s,own(s,'barracks')[0],'guard'),'')
  run(s,30)
  assert.equal(s.result,'')
  // Swordsmen draw fire while the guards walk straight into the square.
  for(const e of own(s,'sword'))order(e,{type:'march',x:37,y:12})
  run(s,20)
  for(const e of own(s,'guard'))order(e,{type:'move',x:34,y:13})
  run(s,36)
  assert.equal(s.result,'Victory')
})
test('the stranded barges can sail home after the Corsairs clear the river',()=>{
  const s=match('barges')
  for(const [x,y] of [[35,22],[17,37]]){
    for(const ship of own(s,'ship'))order(ship,{type:'march',x,y})
    run(s,30)
  }
  own(s,'tanker').forEach((e,i)=>order(e,{type:'move',x:15+i,y:24}))
  run(s,35)
  assert.equal(s.result,'Victory')
})
test('a lost ford resets the clock, and a save preserves a partial hold',()=>{
  const s=match('fords')
  const sites=objectiveStatus(s).markers
  for(const [i,{x,y}] of sites.entries()){
    for(const kind of ['sword','archer'])order(own(s,kind)[i],{type:'march',x:x+5,y:y+5})
  }
  run(s,25)
  for(const [i,{x,y}] of sites.entries()){
    assert.equal(construct(s,own(s,'worker')[i],'tower',x+1,y+2),'')
  }
  run(s,35)
  assert.ok(s.fortified>0&&s.fortified<60*TICK)
  const copy=decode(encode(s))
  assert.equal(copy.fortified,s.fortified)
  remove(s,own(s,'tower')[0])
  tick(s)
  assert.equal(s.fortified,0)
  run(copy,60)
  assert.equal(copy.result,'Victory')
  s.fortified=-1
  assert.throws(()=>decode(encode(s)))
})
test('the hatchery supports a new nest and two Fire Wyrms',()=>{
  const s=match('brood'),[builder,cutter]=own(s,'worker')
  assert.equal(construct(s,builder,'roost',9,17),'')
  gather(s,cutter,deposit(s,cutter,3))
  run(s,30)
  for(let i=0;i<2;i++)assert.equal(enqueue(s,own(s,'roost')[0],'drake'),'')
  run(s,50)
  assert.equal(s.result,'Victory')
})
test('only the first wyrm lights the fires and the visited sites survive reloading',()=>{
  let s=match('beacons')
  const sites=objectiveStatus(s).markers.filter(m=>!m.friendly)
  spawn(s,0,'drake',sites[0].x,sites[0].y)
  tick(s)
  assert.deepEqual(s.lit,[false,false,false])
  for(const [i,{x,y}] of sites.entries()){
    order(s.entities.find(e=>e.landmark==='escort'),{type:'move',x:x+2,y:y+2})
    for(let t=0;t<300&&!s.lit[i]&&!s.result;t++)tick(s)
    assert.equal(s.lit[i],true)
    s=decode(encode(s))
    assert.equal(objectiveStatus(s).markers.length,3-i)
  }
  assert.equal(s.result,'Victory')
  s.lit=[true]
  assert.throws(()=>decode(encode(s)))
})
test('new campaigns fail when an original protected building or unit is lost',()=>{
  for(const key of ['restore','works','barges','brood','beacons','aeries']){
    const s=match(key)
    const target=s.entities.find(e=>['protect','escort'].includes(e.landmark))
    remove(s,target)
    spawn(s,0,target.kind,target.x,target.y)
    assert.equal(outcome(s),'Defeat',key)
  }
})

test('the Timber Levy requires both clearings and the full lumber stockpile',()=>{
  const s=match('lumber'),sites=objectiveStatus(s).markers,crew=own(s,'worker')
  sites.forEach(({x,y},i)=>order(crew[i],{type:'move',x:x+1,y:y+1}))
  run(s,15)
  sites.forEach(({x,y},i)=>assert.equal(construct(s,crew[i],'mill',x+2,y+2),''))
  run(s,20)
  assert.equal(objectiveStatus(s).markers.length,0)
  assert.equal(s.result,'')
  for(const worker of crew)gather(s,worker,deposit(s,worker,3))
  run(s,100)
  assert.equal(s.result,'Victory')
})
test('felling the marked pines reveals a new destination for the work crew',()=>{
  const s=match('pines'),trees=objectiveStatus(s).markers
  for(const archer of own(s,'archer'))order(archer,{type:'march',x:23,y:12})
  run(s,10)
  trees.forEach((tree,i)=>assert.equal(gather(s,own(s,'worker')[i],tree),''))
  run(s,90)
  const [site]=objectiveStatus(s).markers
  assert.equal(site.size,7)
  for(const unit of [...own(s,'archer'),...own(s,'sword')])order(unit,{type:'march',x:site.x+3,y:site.y+3})
  run(s,23)
  assert.equal(s.result,'')
  for(const worker of own(s,'worker'))order(worker,{type:'move',x:site.x+3,y:site.y+3})
  run(s,40)
  assert.equal(s.result,'Victory')
})
test('the Bow Line needs two Longbows at each post and Bodkin tips',()=>{
  const s=match('bows')
  const sites=objectiveStatus(s).markers
  for(const {x,y} of sites){
    spawn(s,0,'archer',x,y)
    spawn(s,0,'archer',x+1,y)
  }
  assert.equal(outcome(s),'')
  s.players[0].done.push('bow')
  assert.equal(outcome(s),'Victory')
  remove(s,own(s,'archer').at(-1))
  assert.equal(outcome(s),'')
})
test('Twin Springs has two usable slicks and a shore for the Tar Works',()=>{
  const s=match('springs')
  assert.equal(construct(s,own(s,'tanker')[0],'platform',20,21),'')
  assert.equal(construct(s,own(s,'tanker')[1],'platform',14,24),'')
  assert.equal(construct(s,own(s,'worker')[0],'refinery',12,17),'')
  run(s,60)
  assert.equal(s.result,'Victory')
})
test('the convoy deadline depends on difficulty and persists after reloading',()=>{
  for(const [difficulty,seconds] of [[1,300],[BABY,600]]){
    const s=match('razeRigs')
    s.opts.difficulty=difficulty
    s.time=seconds*TICK-1
    const copy=decode(encode(s))
    assert.equal(outcome(copy),'')
    tick(copy)
    assert.equal(copy.result,'Defeat')
    for(const rig of s.entities.filter(e=>e.landmark==='destroy'))remove(s,rig)
    assert.equal(outcome(s),'Victory')
  }
})
test('the canal stays closed until the second tower falls and remains passable after reloading',()=>{
  const s=match('lock'),[first,last]=s.entities.filter(e=>e.landmark==='destroy')
  const gate=26*s.n+32
  remove(s,first);tick(s)
  assert.equal(s.map[gate],4)
  remove(s,last);tick(s)
  assert.equal(s.map[gate],2)
  const copy=decode(encode(s))
  const [site]=objectiveStatus(copy).markers
  assert.equal(site.size,7)
  for(const ship of own(copy,'ship'))reachable(copy,ship,site,0)
  assert.equal(copy.result,'')
})
test('the ransom is paid once, and losing the freed Runekeeper ends the mission',()=>{
  const s=match('ransom')
  for(const kind of ['guard','sword','knight'])for(const unit of own(s,kind))order(unit,{type:'march',x:46,y:13})
  run(s,40)
  assert.equal(s.ransomed,false)
  s.players[0].bank[0]=2500
  tick(s)
  assert.equal(s.ransomed,true)
  const copy=decode(encode(s))
  run(copy,2)
  assert.equal(copy.players[0].bank[0],1300)
  assert.equal(own(copy,'mage').length,1)
  remove(s,own(s,'mage')[0])
  tick(s)
  assert.equal(s.result,'Defeat')
  order(own(copy,'mage')[0],{type:'move',x:11,y:17})
  run(copy,35)
  assert.equal(copy.result,'Victory')
})
test('the three bells sound once each, including across a save boundary',()=>{
  const s=match('bells')
  for(let i=0;i<3;i++){
    assert.equal(enqueue(s,own(s,'temple')[0],'mage'),'')
    assert.equal(enqueue(s,own(s,'barracks')[0],'archer'),'')
  }
  const raiders=game=>game.entities.filter(e=>e.landmark==='destroy').length
  run(s,60)
  assert.equal(raiders(s),3)
  const copy=decode(encode(s))
  run(copy,1)
  assert.equal(raiders(copy),3)
  run(copy,59)
  assert.equal(raiders(copy),4)
  run(copy,60)
  assert.equal(raiders(copy),5)
  assert.equal(copy.result,'')
  run(copy,75)
  assert.equal(copy.result,'Victory')
  const baby=match('bells')
  baby.opts.difficulty=BABY
  baby.time=300*TICK-2
  tick(baby)
  assert.equal(raiders(baby),0)
  tick(baby)
  assert.equal(raiders(baby),2)
})
test('the new sieges require both a successful assault and the secondary objective',()=>{
  for(const [key,n] of [['oak',3],['flagship',3],['engines',3],['highgate',3]]){
    const s=match(key)
    const enemies=s.entities.filter(e=>e.landmark==='destroy')
    assert.equal(enemies.length,n)
    for(const target of enemies)remove(s,target)
    if(key==='oak'){
      assert.equal(outcome(s),'')
      spawn(s,0,'hall',33,33)
    }
    if(key==='highgate'){
      assert.equal(outcome(s),'')
      order(own(s,'mage')[0],{type:'move',x:13,y:39})
      run(s,18)
      order(own(s,'mage')[0],{type:'move',x:55,y:39})
      run(s,50)
    }
    assert.equal(outcome(s),'Victory',key)
  }
  for(const key of ['flagship','engines','highgate','bells']){
    const s=match(key)
    remove(s,key==='engines'?own(s,'hall')[0]:s.entities.find(e=>['protect','escort'].includes(e.landmark)))
    assert.equal(outcome(s),'Defeat',key)
  }
})
