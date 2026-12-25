import {advanceObjective,objectiveStatus} from './objectives.js'
import {defs,TICK} from './data.js'
import {get,distance} from './grid.js'
import {remove,reveal,message} from './world.js'
import {produce,order,walk,labor,mineTick,deliveryTick} from './economy.js'
import {engage,missiles,hit} from './combat.js'
import {think} from './ai.js'
export function outcome(s){
  const alive=s.players.map(p=>s.entities.some(e=>e.owner===p.id&&defs[e.kind].building))
  if(!alive[0])return 'Defeat'
  const status=objectiveStatus(s)
  if(status)return status.result
  if(s.opts.mission===0||s.opts.objective==='supply'){
    const count=k=>s.entities.filter(e=>!e.owner&&!e.build&&e.kind===k).length
    if(count('farm')>=2&&count('barracks')&&s.players[0].bank[0]>=800)return 'Victory'
  }else if(s.opts.mission===1||s.opts.objective==='survive'){
    if(!get(s,s.players[0].home))return 'Defeat'
    if(s.time>=360*TICK)return 'Victory'
  }else if(!alive.slice(1).some(Boolean))return 'Victory'
  return ''
}
export function tick(s,sound=()=>{}){
  if(s.result)return
  s.time++
  function emit(e,k,msg){
    if(e.owner===0&&msg)message(s,msg)
    if(!e.owner||s.players[0].vision[e.x+s.n*e.y]===2)sound(k,s.players[e.owner].faction,e)
  }
  s.effects=s.effects.filter(a=>--a.life>0)
  if(s.time%4===1)reveal(s)
  for(const p of s.players)if(p.id&&p.ai.next<=s.time)think(s,p,emit)
  missiles(s,emit)
  for(const e of s.entities){
    if(e.hp<=0||e.build)continue
    if(e.cool)e.cool--
    if(e.swing)e.swing--
    if(e.cast)e.cast--
    if(e.kind==='mage')e.mana=Math.min(100,e.mana+1.6/TICK)
    if(e.burn>s.time&&s.time%TICK===0)hit(s,e,6,emit,true)
    if(defs[e.kind].building){
      produce(s,e,emit);engage(s,e,emit);continue
    }
    if(e.walk&&--e.walk)continue
    if(e.mine&&mineTick(s,e,emit))continue
    if(e.delivery&&deliveryTick(s,e))continue
    const o=e.order
    if(['gather','repair','return'].includes(o?.type))labor(s,e,emit)
    else if(o?.type==='move'||!engage(s,e,emit)){
      if(o&&['move','march','patrol'].includes(o.type)){
        if(distance(e,o)>0)walk(s,e,o)
        else if(o.type==='patrol')order(e,{type:'patrol',x:o.ax,y:o.ay,ax:o.x,ay:o.y})
        else order(e,null)
      }
    }
  }
  for(const e of s.entities.slice())if(e.hp<=0){
    emit(e,'death')
    s.effects.push({type:defs[e.kind].building?'ruin':'death',kind:e.kind,x:e.x,y:e.y,owner:e.owner,dir:e.dir,life:12})
    remove(s,e)
  }
  s.selected=s.selected.filter(id=>get(s,id))
  advanceObjective(s)
  s.result=outcome(s)
}
