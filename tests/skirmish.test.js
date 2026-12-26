import test from 'node:test'
import assert from 'node:assert/strict'
import {TICK,defs,openings,armies,available} from '../src/data.js'
import {create,opening,paint,remove,spawn} from '../src/world.js'
import {approach,distance,get,grid,index,path,point,reachable,stepLegal} from '../src/grid.js'
import {check,construct,enqueue,gather,order,placement} from '../src/economy.js'
import {outcome,tick} from '../src/sim.js'
import {decode,encode} from '../src/storage.js'

const run=(s,n)=>{for(let i=0;i<n;i++)tick(s)}
const own=(s,kind,p=0)=>s.entities.filter(e=>e.owner===p&&e.kind===kind)
// An empty walled field with a single hall in the corner.
function field(){
  const s=create({fog:false})
  s.players[1].ai.next=1e6
  for(const e of s.entities.slice())if(!e.owner&&e.kind!=='hall')remove(s,e)
  for(let y=0;y<30;y++)for(let x=0;x<45;x++)if(!grid(s).land[index(s,x,y)])paint(s,x,y,0)
  return s
}
test('forest maps have no water, connect every base and mine, and repeat from a seed',()=>{
  for(const size of [48,64,96,128])for(const opponents of [1,3,7])for(const seed of [0,77,4242]){
    const s=create({layout:1,size,opponents,seed}),scout=own(s,'worker')[0]
    assert.ok(!s.map.includes(2)&&!s.map.includes(7))
    // Eight bases leave less room for woods on the smaller maps.
    assert.ok(s.map.filter(t=>t===3).length>s.map.length*(size<96&&opponents===7?.1:.3))
    for(const p of s.players)assert.ok(reachable(s,scout,p.start,1))
    s.map.forEach((t,i)=>{if(t===6)assert.ok(reachable(s,scout,point(s,i),1))})
    assert.ok(encode(create({layout:1,size,opponents,seed}))===encode(s))
  }
  const s=create({layout:1})
  assert.ok(!available(s).some(k=>['dock','foundry','refinery'].includes(k)))
  assert.ok(available(create()).includes('dock'))
})
test('each side receives its own hall, workers, army and buildings',()=>{
  const [lone,,,stronghold]=openings.map(o=>o[1])
  for(const layout of [0,1]){
    const s=create({layout,opponents:2,start:[stronghold,lone]})
    decode(encode(s))
    for(const kind of stronghold.buildings)assert.ok(own(s,kind).length,kind)
    assert.equal(own(s,'tower').length,2)
    assert.equal(own(s,'worker').length,8)
    for(const [kind,n] of Object.entries(armies[3][1]))assert.equal(own(s,kind).length,n)
    assert.deepEqual(s.players[0].done,['tier2'])
    assert.equal(check(s,s.players[0],'worker'),'')
    for(const p of [1,2])assert.deepEqual(s.entities.filter(e=>e.owner===p).map(e=>e.kind),['worker'])
    assert.equal(outcome(s),'')
  }
  const strange=opening({hall:9,workers:-4,army:'x',buildings:['castle','mill']})
  assert.deepEqual(strange,{hall:1,workers:3,army:1,buildings:['mill']})
})
test('a lone worker can afford a hall, survives until it falls and then needs buildings',()=>{
  const lone=openings[0][1],s=create({layout:1,wealth:0,start:[lone,lone]}),e=own(s,'worker')[0]
  s.players[1].ai.next=1e6
  const {x,y}=s.players[0].start
  assert.equal(construct(s,e,'hall',x,y),'')
  run(s,(defs.hall.time+10)*TICK)
  const [hall]=own(s,'hall')
  assert.equal(hall.build,0)
  assert.equal(s.players[0].home,hall.id)
  assert.equal(outcome(s),'')
  remove(s,hall)
  assert.equal(outcome(s),'Defeat')
  const other=create({start:[lone,lone]})
  remove(other,own(other,'worker')[0])
  assert.equal(outcome(other),'Defeat')
})
test('computers found a working settlement from one worker in the forest',()=>{
  const s=create({layout:1,seed:4242,start:[openings[3][1],openings[0][1]]})
  run(s,300*TICK)
  for(const kind of ['hall','farm','barracks'])assert.ok(own(s,kind,1).some(e=>!e.build),kind)
  assert.ok(own(s,'worker',1).length>4)
})
test('sealed targets are recognized without a search and approached as closely as possible',()=>{
  const s=field(),e=spawn(s,0,'sword',5,20),pocket={x:20,y:20}
  for(let y=18;y<=22;y++)for(let x=18;x<=22;x++)if(Math.max(Math.abs(x-20),Math.abs(y-20))===2)paint(s,x,y,4)
  assert.equal(approach(s,e,pocket),3)
  assert.equal(distance(point(s,path(s,e,pocket).at(-1)),pocket),3)
  order(e,{type:'move',...pocket});run(s,12*TICK)
  assert.equal(e.order,null)
  paint(s,18,20,0)
  assert.ok(reachable(s,e,pocket))
  order(e,{type:'move',...pocket});run(s,6*TICK)
  assert.equal(distance(e,pocket),0)
})
test('columns meeting in a one-tile pass squeeze by instead of jamming',()=>{
  const s=field()
  for(let y=0;y<30;y++)if(y!==20)for(let x=15;x<25;x++)paint(s,x,y,4)
  const west=[0,1,2].map(i=>spawn(s,0,'sword',8+i,20)),east=[0,1,2].map(i=>spawn(s,0,'sword',29+i,20))
  west.forEach((e,i)=>order(e,{type:'move',x:30+i,y:22}))
  east.forEach((e,i)=>order(e,{type:'move',x:8+i,y:22}))
  for(let i=0;i<20*TICK;i++){
    tick(s)
    const land=s.entities.filter(e=>e.x<45&&e.y<30&&!defs[e.kind].building).map(e=>index(s,e.x,e.y))
    assert.equal(new Set(land).size,land.length)
  }
  assert.ok(west.every(e=>e.x>25)&&east.every(e=>e.x<15))
  decode(encode(s))
})
test('an idle friend clears a narrow pass, but a soldier on hold does not move',()=>{
  for(const hold of [false,true]){
    const s=field()
    for(let y=0;y<30;y++)if(y!==20)for(let x=15;x<25;x++)paint(s,x,y,4)
    const block=spawn(s,0,'sword',20,20),e=spawn(s,0,'sword',10,20)
    if(hold)order(block,{type:'hold'})
    order(e,{type:'move',x:30,y:20});run(s,12*TICK)
    assert.equal(e.x>25,!hold)
    if(hold)assert.deepEqual([block.x,block.y],[20,20])
  }
})
test('idle guards chase an intruder and then return to their post',()=>{
  const s=field(),e=spawn(s,0,'knight',20,20),foe=spawn(s,1,'worker',25,20)
  run(s,2*TICK)
  assert.ok(distance(e,{x:20,y:20})>1)
  foe.hp=0
  run(s,6*TICK)
  assert.deepEqual([e.x,e.y],[20,20])
  assert.ok(!e.order&&!e.post)
})
test('queued orders run in turn and survive a reload',()=>{
  const s=field(),e=spawn(s,0,'sword',10,20)
  order(e,{type:'move',x:14,y:20})
  e.plan=[{type:'move',x:14,y:24},{type:'move',x:10,y:24}]
  const copy=decode(encode(s))
  for(const game of [s,copy]){
    const unit=get(game,e.id),seen=new Set()
    for(let i=0;i<10*TICK;i++){tick(game);seen.add([unit.x,unit.y].join())}
    assert.ok(seen.has('14,20')&&seen.has('14,24'))
    assert.deepEqual([unit.x,unit.y],[10,24])
  }
  assert.ok(encode(s)===encode(copy))
})
test('a builder can stand on the plot, raise several sites and new workers rally to a mine',()=>{
  const s=field(),p=s.players[0],e=spawn(s,0,'worker',20,20)
  p.bank=[2000,2000,0]
  assert.equal(placement(s,p,'farm',20,20,e),'')
  assert.ok(placement(s,p,'farm',20,20))
  for(const x of [20,24,28])assert.equal(construct(s,e,'farm',x,20,true),'')
  run(s,45*TICK)
  assert.equal(own(s,'farm').filter(b=>!b.build).length,3)
  const [hall]=own(s,'hall')
  paint(s,20,12,6)
  hall.rally={x:20,y:12}
  assert.equal(enqueue(s,hall,'worker'),'')
  run(s,7*TICK)
  assert.deepEqual(own(s,'worker').at(-1).order,{type:'gather',x:20,y:12,t:6})
})
test('workers keep to the grove they were sent to when a tree falls',()=>{
  const s=field(),e=spawn(s,0,'worker',30,20)
  paint(s,31,20,3);paint(s,33,20,3);paint(s,13,20,3)
  s.stock[index(s,31,20)]=60
  gather(s,e,{x:31,y:20})
  run(s,25*TICK)
  assert.equal(e.order.x,33)
  assert.ok(stepLegal(s,{x:30,y:20},{x:31,y:20},'land',true))
})
