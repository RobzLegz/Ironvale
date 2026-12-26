import {lettering} from './lettering.js'
import {defs,tech,available,label,tiles,resources,TICK,SQUAD} from './data.js'
import {grid,index,get,pass,reachable} from './grid.js'
import {visible,selected,message,knownTerrain} from './world.js'
import {check,order,gather,construct,cancel,enqueue,food} from './economy.js'
import {stats,cast} from './combat.js'
import {view,mini,center,harvestTarget} from './render.js'
import {relative,cursor,lookAt,moveCamera,scroll,zoom} from './camera.js'
import {sprite} from './art.js'
import {sound} from './audio.js'
import {cursors} from './cursors.js'
export const $=id=>document.getElementById(id)
export const clock=t=>String(Math.floor(t/TICK/60)).padStart(2,'0')+':'+String(Math.floor(t/TICK)%60).padStart(2,'0')
const commands={
 move:['Move','M'],stop:['Stop','S'],hold:['Hold position','H'],patrol:['Patrol','P'],attack:['Attack','A'],march:['Attack-move','F'],
 gather:['Harvest','G'],repair:['Repair or finish building','R'],build:['Build','B'],cancel:['Cancel','Esc'],more:['More buildings','Tab'],rally:['Set rally point','Y']
}
const keys='QWERTYUIO'
const doing={move:'Moving',march:'Attack-moving',patrol:'Patrolling',attack:'Attacking',hold:'Holding position',gather:'Harvesting',repair:'Building',return:'Returning'}
function icon(k,f,owner){
  const img=sprite(k,f,owner),c=document.createElement('canvas');c.width=img.width;c.height=img.height
  c.getContext('2d').drawImage(img,0,0);return c
}
function title(e,p){
  const key=e.kind==='hall'?p.done.includes('tier3')?'tier3':p.done.includes('tier2')?'tier2':'hall':e.kind
  return label(key,p.faction)
}
function reset(ui){
  Object.assign(ui,{action:null,build:null,page:0,tip:'',drag:null})
  updateCursor(ui)
}
function options(s,u,ui){
  if(!u||u.owner||u.build)return []
  if(ui.page)return [...available(s).slice((ui.page-1)*7,ui.page*7),'more','cancel']
  const d=defs[u.kind],p=s.players[0]
  const list=d.commands.filter(k=>!d.building||!tech[k]||!p.done.includes(k))
  if(d.building&&list.some(k=>defs[k]))list.push('rally')
  if(u.kind==='hall'&&!p.done.includes('tier2'))list.splice(list.indexOf('tier3'),1)
  if(u.queue.length||ui.action&&list.length<9)list.push('cancel')
  return list
}
// The status bar shows a name, a price with icons and one line of help.
function desc(s,u,k){
  const p=s.players[0],d=defs[k]||tech[k]
  if(k==='cancel')return {text:u.queue.length?'Cancel last production order and refund its cost':'Cancel command'}
  if(!d)return {text:commands[k]?.[0]||''}
  if(u.kind==='mage')return {text:label(k,p.faction)+' · '+(p.done.includes(k)?(k==='spell'?35:55)+' mana · '+d.description:'Research at '+label('spire',p.faction))}
  return {text:label(k,p.faction),cost:d.cost,food:d.food,note:check(s,p,k)||d.description||d.time+' sec',short:d.cost.map((v,i)=>p.bank[i]<v)}
}
function status(tip){
  const node=$('status'),key=JSON.stringify(tip)
  if(node.dataset.tip===key)return
  node.dataset.tip=key
  node.textContent=tip.text||tip
  if(!tip.cost)return
  const add=(k,n,short)=>{
    const span=document.createElement('span')
    span.className=short?'price short':'price'
    span.append(icon(k),String(n));node.append(span)
  }
  tip.cost.forEach((n,i)=>{if(n)add(['gold','wood','oil'][i],n,tip.short[i])})
  if(tip.food)add('food',tip.food)
  const note=document.createElement('em');note.textContent=tip.note
  node.append(note)
}
function act(s,ui,k){
  const u=selected(s)[0],p=s.players[0]
  if(!u||u.owner)return
  const page=ui.page,armed=ui.action
  reset(ui)
  if(k==='cancel'){
    if(!page&&!armed&&u.queue.length)cancel(u,p)
  }else if(k==='build')ui.page=1
  else if(k==='more')ui.page=page===1?2:1
  else if(k==='stop'||k==='hold'){
    for(const e of selected(s)){delete e.plan;order(e,k==='stop'?null:{type:'hold'})}
  }else if(defs[u.kind].building&&k!=='rally'){
    const err=enqueue(s,u,k);if(err)message(s,err)
  }else{
    if(defs[k]?.building){
      const err=check(s,p,k)
      if(err){message(s,err);ui.page=page;return}
      ui.build=k
    }
    if(tech[k]&&!p.done.includes(k))return message(s,'Research at '+label('spire',p.faction))
    ui.action=k;updateCursor(ui)
  }
  sound('click')
}
function choose(s,ui,units){
  reset(ui);s.selected=units.slice(0,SQUAD).sort((a,b)=>Number(b.kind==='worker')-Number(a.kind==='worker')).map(e=>e.id)
  if(units.length)sound('select',s.players[units[0].owner].faction)
}
function at(s,ui,pos){
  if(ui.targets&&pos.px!==undefined){
    const {px,py}=pos
    return ui.targets.findLast(({x,y,w})=>px>=x&&px<x+w&&py>=y&&py<y+w)?.e
  }
  const i=index(s,pos.x,pos.y),g=grid(s)
  return [g.air[i],g.land[i]].find(e=>e&&visible(s,0,e))
}
function troopsIn(ui,left,top,right,bottom){
  return (ui.targets||[]).filter(({e,x,y,w})=>
    !e.owner&&!defs[e.kind].building&&x+w>left&&y+w>top&&x<=right&&y<=bottom
  ).map(t=>t.e)
}
// Spread a group over free tiles around the target. The closest pairs of unit and
// tile match up first, so soldiers fan out instead of crossing each other.
function formation(s,pos,units){
  const slots=new Map()
  for(const domain of ['land','sea','air']){
    const group=units.filter(e=>defs[e.kind].domain===domain)
    if(!group.length)continue
    const free=[]
    for(let r=0;r<=5&&free.length<group.length;r++)for(let y=pos.y-r;y<=pos.y+r;y++)for(let x=pos.x-r;x<=pos.x+r;x++){
      if(Math.max(Math.abs(x-pos.x),Math.abs(y-pos.y))!==r)continue
      const i=index(s,x,y),u=grid(s)[domain==='air'?'air':'land'][i]
      if(i<0)continue
      // Unseen ground may hold obstacles. Never hint at them.
      if(s.players[0].vision[i]===2&&(!pass(s,i,domain,true)||u&&!units.includes(u)&&visible(s,0,u)||!reachable(s,group[0],{x,y})))continue
      free.push({x,y})
    }
    free.length=Math.min(free.length,group.length)
    const pairs=group.flatMap(e=>free.map(t=>({e,t,d:Math.hypot(e.x-t.x,e.y-t.y)}))).sort((a,b)=>a.d-b.d)
    const taken=new Set()
    for(const {e,t} of pairs)if(!slots.has(e)&&!taken.has(t)){slots.set(e,t);taken.add(t)}
  }
  return slots
}
function issue(s,ui,pos,queued=false){
  const target=at(s,ui,pos),p=s.players[0],list=selected(s).filter(e=>!e.owner)
  const {x,y}=pos,i=index(s,x,y)
  if(i<0)return
  const terrain=knownTerrain(s,p,i)
  const work=(!ui.action||ui.action==='gather')&&list.some(e=>e.kind==='worker')?harvestTarget(s,ui,pos):pos
  const resource=knownTerrain(s,p,index(s,work.x,work.y))
  let sent=false,err='',ping=pos,hostile=false
  const slots=list.length>1?formation(s,pos,list):new Map()
  for(const e of list){
    let k=ui.action
    if(ui.build){
      if(e.kind!=='worker'&&e.kind!=='tanker')continue
      if(!queued)delete e.plan
      err=construct(s,e,ui.build,x,y,queued);sent=!err;break
    }
    if(defs[e.kind].building){
      if(defs[e.kind].commands.some(c=>defs[c])){
        const spot=defs[e.kind].commands.includes('worker')?harvestTarget(s,ui,pos):pos
        e.rally={x:spot.x,y:spot.y};ping=spot;sent=true
      }
      continue
    }
    if(k&&!defs[e.kind].commands.includes(k))continue
    if(!k){
      if(target?.owner&&defs[e.kind].damage)k='attack'
      else if(e.cargo&&target&&!target.owner&&['hall','mill','dock','refinery'].includes(target.kind))k='return'
      else if((e.kind==='worker'||e.kind==='tanker')&&target&&!target.owner&&defs[target.kind].building&&(target.build||target.hp<defs[target.kind].hp))k='repair'
      else if(e.kind==='worker'&&[3,6].includes(resource)||e.kind==='tanker'&&terrain===7)k='gather'
      else k='move'
    }
    if(k==='attack'&&(!target||!target.owner))k='march'
    if(k==='attack'&&defs[target.kind].domain==='air'&&!defs[e.kind].antiAir){err='Cannot strike air units';continue}
    if(k==='repair'&&(!target||target.owner||!defs[target.kind].building)){err='Choose a friendly building';continue}
    if(k==='attack')hostile=true
    // Orders given with Shift wait their turn. Gathering and holding never end.
    const later=queued&&(e.order||e.plan?.length)&&!['gather','hold'].includes(e.order?.type)&&!['storm','spell'].includes(k)
    if(!later)delete e.plan
    else if(k!=='gather'){
      const dest=slots.get(e)||pos,from=e.plan?.at(-1)||e.order||e
      ;(e.plan??=[]).push({type:k,x:k==='attack'||k==='repair'?x:dest.x,y:k==='attack'||k==='repair'?y:dest.y,id:target?.id||0,ax:from.x??e.x,ay:from.y??e.y})
      sent=true;continue
    }
    if(k==='gather'){
      const dest=e.kind==='worker'?work:pos
      const before=later&&{order:e.order,route:e.route,dest:e.dest,work:e.work}
      err=p.vision[i]?gather(s,e,dest):'Explore this area first'
      if(!err)ping=dest
      if(before&&!err){
        (e.plan??=[]).push(e.order);Object.assign(e,before)
      }
    }
    else if(k==='storm'||k==='spell')err=cast(s,e,k,{x,y},()=>sound('magic'))
    else {
      const dest=['move','patrol','march'].includes(k)?slots.get(e):null
      order(e,{type:k,x:dest?.x??x,y:dest?.y??y,id:target?.id||0,ax:e.x,ay:e.y})
    }
    if(!err)sent=true
  }
  if(sent){
    ui.ping={x:ping.x,y:ping.y,end:s.time+13}
    if(hostile)ui.ping.id=target.id
    // Keep placing the same building while Shift is held.
    if(!(queued&&ui.build))reset(ui)
    sound('move',p.faction)
  }else if(err)message(s,err)
}
function updateCursor(ui){
  const kind=ui.action?(ui.action==='attack'||ui.action==='march'?'attack':'target'):ui.hover||'default'
  const style=ui.gesture?.type==='pan'?'grabbing':ui.keys[' ']?'grab':cursors[kind]||(ui.action?'crosshair':'default')
  if(view.style.cursor!==style)view.style.cursor=style
}
// Preview what a right-click will do.
function hover(s,ui){
  ui.hover=''
  const list=ui.pointer&&!ui.gesture?selected(s).filter(e=>!e.owner&&!defs[e.kind].building):[]
  if(list.length){
    const e=at(s,ui,ui.pointer),t=harvestTarget(s,ui,ui.pointer)
    if(e?.owner&&list.some(u=>defs[u.kind].damage))ui.hover='attack'
    else if(!e&&list.some(u=>u.kind==='worker')&&[3,6].includes(knownTerrain(s,s.players[0],index(s,t.x,t.y))))ui.hover='work'
  }
  updateCursor(ui)
}
function endGesture(s,ui){
  const gesture=ui.gesture
  ui.gesture=ui.drag=null
  if(gesture?.origin)s.camera=gesture.origin
  if(gesture?.canvas.hasPointerCapture(gesture.id))gesture.canvas.releasePointerCapture(gesture.id)
  updateCursor(ui)
}
export function clearInput(s,ui){
  ui.keys={};ui.mouse=ui.pointer=null;ui.wheel=0;ui.direction=null;ui.tip=''
  ui.spaceUsed=ui.overMap=ui.edgeReady=false
  endGesture(s,ui)
}
export function bind(app){
  const {ui}=app
  const active=()=>app.s&&!app.paused
  function begin(canvas,ev,type,extra){
    canvas.setPointerCapture(ev.pointerId)
    ui.gesture={type,canvas,id:ev.pointerId,...extra}
    ui.edgeReady=false
    if(ui.keys[' '])ui.spaceUsed=true
    updateCursor(ui)
  }
  window.addEventListener('contextmenu',ev=>{if(active())ev.preventDefault()})
  view.addEventListener('wheel',ev=>{
    if(!active())return
    ev.preventDefault()
    if(!ui.gesture)scroll(app.s,ui,ev)
  },{passive:false})
  view.onpointermove=ev=>{
    if(!active())return
    const g=ui.gesture,s=app.s,pos=relative(view,ev)
    if(g&&g.id!==ev.pointerId)return
    if(g?.type==='pan'){
      moveCamera(s,(g.last.x-pos.x)*view.width,(g.last.y-pos.y)*view.height)
      g.last=pos
    }
    ui.mouse=pos;ui.pointer=cursor(s,pos)
    ui.edgeReady=!g&&ev.pointerType!=='touch'
  }
  view.onpointerleave=()=>{ui.pointer=ui.mouse=null}
  view.onpointerdown=ev=>{
    if(!active()||ui.gesture)return
    const s=app.s
    ui.edgeReady=false
    ui.mouse=relative(view,ev)
    const pos=ui.pointer=cursor(s,ui.mouse)
    if(ev.button===1||ev.button===0&&ui.keys[' ']){
      ev.preventDefault()
      return begin(view,ev,'pan',{last:ui.mouse})
    }
    if(ev.button===0)ui.spaceUsed=false
    if(ev.button!==0&&ev.button!==2)return
    if(ev.button===2){
      if(ui.action||ui.page)reset(ui)
      else issue(s,ui,pos,ev.shiftKey)
    }else if(ui.action)issue(s,ui,pos,ev.shiftKey)
    else{
      ui.drag=pos
      begin(view,ev,'select')
    }
  }
  view.onpointerup=mini.onpointerup=ev=>{
    if(!active()||ui.gesture?.id!==ev.pointerId)return
    const a=ui.drag,s=app.s
    endGesture(s,ui)
    if(!a)return
    const b=cursor(s,relative(view,ev))
    let list=[]
    if(Math.hypot(b.px-a.px,b.py-a.py)*ui.zoom>6){
      list=troopsIn(ui,Math.min(a.px,b.px),Math.min(a.py,b.py),Math.max(a.px,b.px),Math.max(a.py,b.py))
      // A box around a battle picks up the fighters and leaves workers alone.
      const troops=list.filter(e=>e.kind!=='worker'&&e.kind!=='tanker')
      if(troops.length)list=troops
    }else{
      const e=at(s,ui,b)
      if(e)list=[e]
    }
    if(ev.shiftKey)list=[...new Set([...selected(s),...list])].filter(e=>!e.owner&&!defs[e.kind].building)
    choose(s,ui,list)
  }
  for(const canvas of [view,mini]){
    canvas.onpointercancel=canvas.onlostpointercapture=ev=>{
      if(ui.gesture?.id===ev.pointerId)clearInput(app.s,ui)
    }
  }
  view.ondblclick=ev=>{
    if(!active()||ui.keys[' ']||ui.spaceUsed)return
    const s=app.s,e=at(s,ui,cursor(s,relative(view,ev)))
    if(e&&!e.owner&&!defs[e.kind].building){
      const {x:left,y:top}=s.camera
      choose(s,ui,troopsIn(ui,left,top,left+view.width,top+view.height).filter(u=>u.kind===e.kind))
    }
  }
  mini.onpointerenter=()=>ui.overMap=true
  mini.onpointerleave=()=>ui.overMap=false
  mini.onpointerdown=ev=>{
    if(!active()||ui.gesture||ev.button>2)return
    ev.preventDefault()
    const s=app.s,pos=relative(mini,ev),peek=ev.button===1||ev.button===0&&ev.shiftKey
    if(!peek&&(ev.button===2||ui.action)){
      issue(s,ui,{x:Math.floor(pos.x*s.n),y:Math.floor(pos.y*s.n)},ev.shiftKey)
      return
    }
    begin(mini,ev,'map',{origin:peek?{...s.camera}:null})
    lookAt(s,pos)
  }
  mini.onpointermove=ev=>{
    if(active()&&ui.gesture?.type==='map'&&ui.gesture.id===ev.pointerId)lookAt(app.s,relative(mini,ev))
  }
  window.addEventListener('keydown',ev=>{
    if(!active()){
      if(ev.key==='Escape')app.back()
      return
    }
    const s=app.s,k=ev.key.toUpperCase(),p=s.players[0]
    if(ev.target.tagName==='SELECT'&&k!=='ESCAPE')return
    if(ev.key.startsWith('Arrow')||k===' '||k==='HOME')ev.preventDefault()
    if(ev.repeat)return
    if(k==='ESCAPE'){
      if(ui.gesture)clearInput(s,ui)
      else if(ui.action||ui.page)reset(ui)
      else app.pause()
      return
    }
    if(ui.gesture)return
    ui.keys[ev.key]=true
    if(k===' '){
      ui.spaceUsed=false
      updateCursor(ui)
      return
    }
    if(k==='HOME'){
      ui.edgeReady=false
      center(s,get(s,p.home)||p.start)
    }
    if(k==='+'||k==='='||k==='-')zoom(s,ui,k==='-'?-1:1)
    if(k==='.')nextIdle(s,ui)
    if(/^\d$/.test(k)){
      ev.preventDefault()
      if(ev.ctrlKey||ev.metaKey)s.groups[k]=selected(s).filter(e=>!e.owner).map(e=>e.id)
      else if(s.groups[k]){
        const group=s.groups[k].map(id=>get(s,id)).filter(Boolean)
        if(group[0]&&s.selected[0]===group[0].id)center(s,group[0])
        choose(s,ui,group)
      }
    }
    const u=selected(s)[0]
    if(!u)return
    const action=options(s,u,ui).find((c,i)=>hotkey(c,i,u).toUpperCase()===k)
    if(action){ev.preventDefault();act(s,ui,action)}
  })
  window.addEventListener('keyup',ev=>{
    if(ev.key===' '&&ui.keys[' ']&&active()){
      const s=app.s,p=s.players[0]
      if(!ui.spaceUsed){
        ui.edgeReady=false
        center(s,s.alarm>s.time&&s.alert||selected(s)[0]||get(s,p.home)||p.start)
      }
    }
    delete ui.keys[ev.key]
    updateCursor(ui)
  })
  window.addEventListener('blur',()=>clearInput(app.s,ui))
  $('pause').onclick=app.pause
  $('idle').onclick=()=>{if(active())nextIdle(app.s,ui);$('idle').blur()}
}
const unemployed=s=>s.entities.filter(e=>!e.owner&&e.kind==='worker'&&!e.order&&!e.delivery&&!e.mine)
function nextIdle(s,ui){
  const list=unemployed(s),e=list[(list.findIndex(e=>e.id===s.selected[0])+1)%list.length]
  if(e){choose(s,ui,[e]);center(s,e)}
  else message(s,'No idle workers')
}
function hotkey(k,i,e){
  if(k==='spell'||k==='storm')return e.kind==='mage'?(k==='spell'?'D':'V'):keys[i]
  return commands[k]?.[1]||keys[i]
}
export function initHud(ui,s){
  $('bank').replaceChildren()
  ui.dry=s.opts.layout===1
  for(const k of ['gold','wood','oil','food']){
    if(ui.dry&&k==='oil')continue
    const span=document.createElement('span'),v=document.createElement('b')
    span.title=k==='wood'?'Lumber':k[0].toUpperCase()+k.slice(1);v.id=k
    span.append(icon(k),v);$('bank').append(span)
  }
  ui.infoKey=ui.commandKey='';ui.objective=ui.targets=ui.features=null;ui.ping=null;reset(ui)
  $('idle').replaceChildren(icon('worker',s.players[0].faction,0),document.createElement('b'))
  $('idle').hidden=true
  ui.idle=0;ui.hover=''
}
export function hud(s,ui){
  const p=s.players[0]
  for(const [i,k] of ['gold','wood','oil'].entries())if(k!=='oil'||!ui.dry)lettering($(k),p.bank[i])
  lettering($('food'),food(s,p).join('/'))
  lettering($('clock'),clock(s.time))
  const free=unemployed(s).length
  if(free!==ui.idle){
    ui.idle=free;$('idle').hidden=!free
    lettering($('idle').querySelector('b'),free)
  }
  hover(s,ui)
  let hint=ui.objective?.hint||s.opts.goal||'Right-click to give orders · Space + drag to pan · Home for base'
  if(ui.pointer){
    const e=at(s,ui,ui.pointer),pos=harvestTarget(s,ui,ui.pointer)
    const i=index(s,pos.x,pos.y)
    if(e)hint=title(e,s.players[e.owner])+(e.owner?' · Enemy':'')
    else if(i>=0&&p.vision[i]===2&&s.stock[i])hint=tiles[s.map[i]]+' · '+s.stock[i]+' remaining'
  }
  if(ui.action)hint='Choose target for '+(commands[ui.action]?.[0]||label(ui.action,p.faction))+(ui.build?' · Hold Shift to place several':'')+' · Esc to cancel'
  if(ui.overMap&&!ui.action)hint='Drag to move the view · Shift + drag to peek'+' · Right-click to give orders'
  if(ui.gesture?.origin)hint='Release to return to the gold outline'
  if(ui.keys[' ']||ui.gesture?.type==='pan')hint='Drag to pan · Home for base · Zoom '+Math.round(ui.zoom*100)+'%'
  status(ui.tip?desc(s,selected(s)[0]||{queue:[]},ui.tip):(s.until>s.time?s.notice:'')||hint)
  const list=selected(s),u=list[0],info=$('info'),q=u?.queue[0],d=defs[u?.kind]
  const infoKey=[list.map(e=>e.id),Math.floor(s.time/4),q?.key].join()
  if(ui.infoKey!==infoKey){
    ui.infoKey=infoKey
    info.replaceChildren()
    if(!u)info.innerHTML='<strong>Ironvale</strong><small>Select a unit</small>'
    else if(list.length>1){
      const box=document.createElement('div');box.className='squad'
      for(const e of list){
        const btn=document.createElement('button')
        btn.append(icon(e.kind,p.faction,e.owner))
        const bar=document.createElement('progress');bar.value=e.hp/defs[e.kind].hp;btn.append(bar)
        btn.onpointerdown=()=>choose(s,ui,[e]);box.append(btn)
      }
      info.append(box)
    }else{
      const player=s.players[u.owner],f=player.faction,stat=stats(s,u)
      const k=u.kind==='hall'&&player.done.includes('tier2')?'castle':u.kind
      const tier=u.kind==='hall'?'<br>Tier '+(player.done.includes('tier3')?3:player.done.includes('tier2')?2:1):''
      const cargo=u.cargo?' · '+u.cargo.n+' '+resources[u.cargo.type]:''
      const mana=u.kind==='mage'?'Mana '+Math.floor(u.mana)+(u.cast?' · '+Math.ceil(u.cast/TICK)+'s':''):''
      const activity=u.mine?(u.mine.leaving?'Leaving mine':'Mining'):
        u.delivery?(u.delivery.leaving?'Leaving building':'Unloading'):
        u.order?.type==='gather'&&u.order.t===3&&u.work?'Chopping':doing[u.order?.type]||(u.target?'Fighting':'Idle')
      const status=u.build?'Building':q?label(q.key,f)+' × '+u.queue.length:mana||(!u.owner?activity+cargo:'Enemy')
      info.innerHTML='<strong>'+title(u,player)+'</strong><div class="detail"><div>'+Math.ceil(u.hp)+' / '+d.hp+' HP<br>Armor '+stat.armor+(d.damage?'<br>Attack '+stat.damage:'')+tier+'</div></div><progress max="'+d.hp+'" value="'+u.hp+'"></progress><small></small>'
      info.querySelector('small').textContent=status
      info.querySelector('.detail').prepend(icon(k,f,u.owner))
      if(u.build||q){
        const progress=document.createElement('progress')
        progress.value=1-(u.build||q.left)/((u.build?d:defs[q.key]||tech[q.key]).time*TICK)
        info.append(progress)
      }
    }
  }
  const cmds=options(s,u,ui)
  const commandKey=[u?.id,cmds,ui.page,ui.action].join()
  if(ui.commandKey!==commandKey){
    ui.commandKey=commandKey;ui.tip=''
    const box=$('commands');box.replaceChildren()
    for(let i=0;i<9;i++){
      const k=cmds[i]
      if(!k){box.append(document.createElement('i'));continue}
      const btn=document.createElement('button'),key=hotkey(k,i,u)
      btn.innerHTML='<b></b>';lettering(btn.firstChild,key);btn.prepend(icon(k,p.faction,0))
      btn.ariaLabel=commands[k]?.[0]||label(k,p.faction)
      btn.onclick=()=>act(s,ui,k)
      btn.onpointerenter=()=>ui.tip=k
      btn.onpointerleave=()=>ui.tip=''
      box.append(btn)
    }
  }
  cmds.forEach((k,i)=>{
    const locked=u.kind==='mage'&&tech[k]?!p.done.includes(k)||u.cast>0:(defs[k]||tech[k])&&check(s,p,k)
    $('commands').children[i].classList.toggle('locked',!!locked)
  })
}
