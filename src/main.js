import {TICK,defs,factions,tiles,themes,campaigns,missions,label,difficulties,BABY} from './data.js'
import {create,defaults,message,paint,spawn,remove,reveal,startPosition} from './world.js'
import {grid,index,pass,get} from './grid.js'
import {placement} from './economy.js'
import {tick} from './sim.js'
import {portrait,banner,briefingMap} from './menuArt.js'
import {canvas,loadArt} from './art.js'
import {draw,center,resize} from './render.js'
import {$,bind,clearInput,hud,initHud,clock} from './input.js'
import {pan} from './camera.js'
import {score,sound,unlock,volume} from './audio.js'
import {recentSave,campaignProgress,encode,decode,save,load,read,write} from './storage.js'

const ui={zoom:1.75,editor:false,keys:{}}
const difficultyOption=id=>[id,difficulties[id].name]
const prefs={music:25,fx:55,edge:true,zoom:1.75,scrollPan:false}
const config=read('settings',{})
for(const k of ['music','fx'])if(Number.isInteger(config[k])&&config[k]>=0&&config[k]<=100)prefs[k]=config[k]
if(typeof config.edge==='boolean')prefs.edge=config.edge
if(typeof config.scrollPan==='boolean')prefs.scrollPan=config.scrollPan
if(Number.isFinite(config.zoom)&&config.zoom>=1&&config.zoom<=3)prefs.zoom=config.zoom
const unlocked=campaignProgress(read('campaign',0))||campaignProgress(0)
let activeBook=read('lastBook',0)
if(!Number.isInteger(activeBook)||!campaigns[activeBook])activeBook=0
const completed=()=>unlocked.reduce((total,n)=>total+n,0)
function recordProgress(book,count){
  if(count<=unlocked[book])return
  unlocked[book]=count
  stored(write('campaign',unlocked))
}
function snapshot(s){
  return {...s,camera:ui.gesture?.origin||s.camera,profile:{...prefs,zoom:ui.zoom,unlocked}}
}
const app={s:null,ui,paused:true,pause,paint:editorPaint,back:()=>{}}
const overlay=$('overlay'),panel=$('panel')
let last=0,acc=0,timeout
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false
  clearTimeout(timeout);timeout=setTimeout(()=>$('toast').hidden=true,3000)
}
const stored=ok=>{if(!ok)toast('Storage unavailable or full. Export a JSON copy.');return ok}
function el(tag,value,cls){
  const node=document.createElement(tag)
  if(value!==undefined)node.textContent=value
  if(cls)node.className=cls
  return node
}
function button(text,fn,parent=panel){
  const b=el('button',text)
  b.onclick=()=>{sound('click');fn()};parent.append(b)
  return b
}
function group(cls='buttons'){
  const node=el('div','',cls);panel.append(node);return node
}
function screen(title,back=home){
  if(!app.paused)clearInput(app.s,ui)
  app.paused=true;app.back=back;overlay.hidden=false
  overlay.className=app.s?'pause':''
  panel.className='';panel.replaceChildren(el('h1',title));panel.scrollTop=0
}
function home(){
  app.s=null;$('game').hidden=true
  screen('Ironvale',()=>{})
  overlay.className='title';panel.className='home'
  const recent=recentSave()
  function entry(label,icon,action,detail){
    const b=button('',action)
    const name=el('span',label)
    if(detail){
      name.append(el('small',detail))
      b.className='featured'
    }
    b.append(portrait(icon),name)
  }
  if(recent){
    const {game,slot}=recent
    const title=game.opts.title||themes[game.opts.theme]+' skirmish'
    entry('Continue','rally',()=>start(game,false,true),title+' · '+clock(game.time)+' · '+(slot?'Slot '+slot:'Auto'))
  }
  entry('Campaigns','map',campaign,completed()+' of '+missions.length+' missions complete')
  entry('Custom Game','attack',()=>custom(false))
  entry('Load Game','hold',()=>slots(false))
  entry('Scenario Editor','build',()=>custom(true))
  entry('Settings','repair',()=>settings(home))
}
function campaign(){
  screen('Campaigns')
  panel.className='campaign'
  const books=group('books'),detail=group('story')
  const picker=select(books,'Campaign',campaigns.map((b,i)=>b.title+' · '+unlocked[i]+'/'+b.chapters.length),activeBook,v=>show(+v))
  let nextChapter
  const entries=campaigns.map((book,i)=>{
    const b=button('',()=>show(i),books)
    b.append(portrait(book.icon,book.chapters[0].faction),el('span',book.title),el('small',unlocked[i]+' / '+book.chapters.length))
    b.onkeydown=ev=>{
      if(!['ArrowUp','ArrowDown','ArrowRight'].includes(ev.key))return
      ev.preventDefault()
      if(ev.key==='ArrowRight')nextChapter.focus()
      else{
        const next=(i+(ev.key==='ArrowUp'?-1:1)+entries.length)%entries.length
        show(next);entries[next].focus()
      }
    }
    return b
  })
  function show(i){
    activeBook=i
    picker.value=String(i)
    entries.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    const book=campaigns[i],done=unlocked[i]
    const list=el('div','','chapters')
    const sides=new Set(book.chapters.map(m=>factions[m.faction]))
    detail.replaceChildren(banner(book),el('small',[...sides].join(' & ')),el('h2',book.title),el('p',book.story),list)
    book.chapters.forEach((m,j)=>{
      const b=button('',()=>briefing(m.id),list)
      b.append(el('b',['I','II','III','IV'][j]),el('span',m.title),el('small',j>done?'Locked':j<done?'Replay':'Play'))
      b.disabled=j>done
      if(!b.disabled)nextChapter=b
      if(j===done)b.setAttribute('aria-current','step')
      b.onkeydown=ev=>{if(ev.key==='ArrowLeft'){ev.preventDefault();entries[i].focus()}}
    })
  }
  show(activeBook)
  entries[activeBook].scrollIntoView?.({block:'nearest'})
  const actions=group()
  button('Main Menu',home,actions)
  actions.append(el('small',completed()+' of '+missions.length+' missions complete'))
}
function briefing(id,previous){
  const m=missions[id]
  activeBook=m.campaign
  screen(m.title,campaign)
  panel.className='briefing'
  const standard=id===0?0:1
  let difficulty=previous===BABY?BABY:standard
  const game=create({mission:id,difficulty})
  const intro=group('intro')
  const text=el('div')
  text.append(el('small',campaigns[activeBook].title+' · Chapter '+(m.chapter+1)),el('p',m.brief))
  const map=el('div','','chart')
  map.append(briefingMap(game),el('small',themes[m.theme]+' · '+m.size+' × '+m.size))
  intro.append(map,text)
  const task=group('goal')
  task.append(el('small',factions[m.faction]+' · Objective'),el('strong',m.goal))
  select(panel,'Difficulty',[BABY,standard].map(difficultyOption),difficulty,v=>difficulty=+v)
  const row=group()
  button('Back',campaign,row)
  button('Begin Mission',()=>{game.opts.difficulty=difficulty;start(game)},row)
}
function select(parent,name,choices,value,change){
  const row=el('label',name,'row'),sel=el('select')
  choices.forEach((choice,i)=>{
    const [v,title]=Array.isArray(choice)?choice:[i,choice]
    sel.add(new Option(title,v,false,String(v)===String(value)))
  })
  sel.onchange=()=>change(sel.value)
  row.append(sel);parent.append(row)
  return sel
}
function custom(editor){
  screen(editor?'Scenario Editor':'Custom Game')
  const o={...defaults,seed:Math.floor(Date.now()%100000)}
  const pick=(name,k,opts)=>select(panel,name,opts,o[k],v=>o[k]=Number(v))
  pick('Your faction','faction',factions)
  pick('Opponents','opponents',Array.from({length:7},(_,i)=>[i+1,(i+1)+' computer'+(i?'s':'')]))
  pick('Enemy faction','rival',[...factions,'Mixed'])
  pick('Difficulty','difficulty',[BABY,0,1,2].map(difficultyOption))
  pick('Map size','size',[48,64,96,128].map(n=>[n,n+' × '+n]))
  pick('Starting resources','wealth',['Low','Standard','Abundant'])
  pick('Game speed','speed',[[.5,'Slow'],[1,'Normal'],[1.5,'Fast'],[2,'Very fast']])
  pick('Terrain','theme',themes)
  select(panel,'Fog of war',['Off','On'],1,v=>o.fog=!!+v)
  const row=el('label','Map seed','row'),seed=el('input')
  seed.type='number';seed.value=o.seed;seed.oninput=()=>o.seed=Number(seed.value)>>>0
  row.append(seed);panel.append(row)
  const actions=group()
  button(editor?'Create Map':'Start Game',()=>start(create(o),editor),actions)
  if(editor&&read('scenario',null))button('Edit Saved Map',()=>attempt(()=>start(decode(JSON.stringify(read('scenario'))),true)),actions)
  button('Back',home,actions)
}
function settings(back){
  screen('Settings',back)
  for(const [k,name] of [['music','Music'],['fx','Effects']]){
    const row=el('label',name,'row'),slider=el('input')
    slider.type='range';slider.value=prefs[k]
    slider.oninput=()=>{prefs[k]=Number(slider.value);volume(prefs)}
    slider.onchange=()=>sound('select')
    row.append(slider);panel.append(row)
  }
  select(panel,'Edge scrolling',['Off','On'],+prefs.edge,v=>prefs.edge=!!+v)
  select(panel,'Wheel / trackpad',['Zoom','Pan'],+prefs.scrollPan,v=>prefs.scrollPan=!!+v)
  let zoom=app.s?ui.zoom:prefs.zoom
  select(panel,'Battlefield zoom',[1,1.25,1.5,1.75,2,2.25,2.5,2.75,3].map(n=>[n,n*100+'%']),zoom,v=>zoom=+v)
  if(app.s)select(panel,'Game speed',[[.5,'Slow'],[1,'Normal'],[1.5,'Fast'],[2,'Very fast']],app.s.opts.speed,v=>app.s.opts.speed=+v)
  button('Done',()=>{
    ui.edge=prefs.edge;ui.zoom=prefs.zoom=zoom;ui.scrollPan=prefs.scrollPan
    stored(write('settings',{version:1,...prefs}));resize(ui,app.s);back()
  },group())
}
function pause(){
  if(!app.s)return
  screen(ui.editor?'Scenario Editor':app.s.opts.title||'Game Menu',resume)
  panel.append(el('p',app.s.opts.goal||'Destroy all rival buildings. Protect your settlement.'))
  if(ui.objective)panel.append(el('strong',ui.objective.hint))
  const list=group('stack')
  button('Resume',resume,list)
  if(ui.editor)button('Save Scenario',saveMap,list)
  else{
    button('Save Game',()=>slots(true),list)
    button('Load Game',()=>slots(false),list)
  }
  button('Controls',()=>{
    screen('Field Manual',pause)
    for(const text of [
      'Select workers and right-click a gold mine or trees. B opens construction. Complete a barracks and sawmill to upgrade your hall.',
      'Drag to select up to nine. Shift adds units. Double-click selects a type. Ctrl + number assigns a group. Press its number twice to center.',
      'Right-click to move, repair, attack or set a rally point. F attack-moves, A attacks, P patrols, H holds and S stops. Hover over commands for costs.',
      'Pan with Space + drag, middle drag, arrows or map edges. Hold Shift for faster scrolling. Use the wheel to zoom at the pointer or + and − to zoom at the center. For two-finger panning, set Wheel / trackpad to Pan.',
      'Drag the minimap to explore. Hold Shift while dragging to peek and return. Tap Space for a recent alarm or your selection. Home returns to base. Esc cancels a command or pauses.',
      'Build a shipyard across a coast. Train a tanker and order it to build an oil rig on a dark slick. Research at a spire to unlock spells.'
    ])panel.append(el('p',text))
    button('Back',pause)
  },list)
  button('Settings',()=>settings(pause),list)
  button('Main Menu',()=>{
    screen('Leave this match?',pause);panel.append(el('p','Unsaved progress will be lost.'))
    const row=group();button('Leave',home,row);button('Back',pause,row)
  },list)
}
function attempt(fn){try{fn()}catch{toast('This file is damaged or incompatible with Ironvale.')}}
function download(s){
  const a=el('a');a.href=URL.createObjectURL(new Blob([encode(s)],{type:'application/json'}))
  a.download='ironvale-'+s.opts.seed+'-'+s.time+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function slots(saving){
  const back=app.s?pause:home
  screen(saving?'Save Game':'Load Game',back)
  for(const i of [1,2,3,4,5,0]){
    const row=group('slot'),data=read('slot'+i,null)
    let state=null
    if(data)try{state=load(i)}catch{}
    row.append(el('span',(i?'Slot '+i:'Auto')+' · '+(state?(state.opts.title||themes[state.opts.theme])+' '+clock(state.time):data?'Damaged':'Empty')))
    if(saving&&i)button('Save',()=>{
      if(stored(save(i,snapshot(app.s)))){toast('Game saved');resume()}
    },row)
    if(state&&!saving)button('Load',()=>start(state,false,true),row)
    if(state)button('Export',()=>download(state),row)
    if(data)button('Delete',()=>{
      screen('Delete this save?',()=>slots(saving))
      const buttons=group()
      button('Delete',()=>{stored(write('slot'+i,null));slots(saving)},buttons)
      button('Back',()=>slots(saving),buttons)
    },row)
  }
  const actions=group()
  if(saving)button('Export JSON',()=>download(snapshot(app.s)),actions)
  else button('Import JSON',()=>{
    const input=el('input');input.type='file';input.accept='.json'
    input.onchange=async()=>{
      try{const raw=await input.files[0].text();attempt(()=>start(decode(raw),false,true))}
      catch{toast('Unable to read file')}
    }
    input.click()
  },actions)
  button('Back',back,actions)
}
function saveMap(){
  if(stored(write('scenario',{version:1,game:app.s})))toast('Scenario saved')
}
function editorTools(){
  const tools=$('tools'),s=app.s
  tools.replaceChildren()
  let owner=0,mode='terrain'
  const choose=el('div')
  function palette(){
    choose.replaceChildren()
    const options=mode==='terrain'?tiles.slice(0,8).map((t,i)=>[String(i),t]):Object.entries(defs).filter(([k,d])=>!!d.building===(mode==='building')).map(([k])=>[k,label(k,s.players[owner].faction)])
    if(['start','erase'].includes(mode))return
    ui.brush=options[0][0]
    select(choose,'Brush',options,ui.brush,v=>ui.brush=v)
  }
  select(tools,'Player',s.players.map(p=>'Player '+(p.id+1)),0,v=>{owner=Number(v);ui.owner=owner;palette()})
  select(tools,'Tool',[['terrain','Terrain & resources'],['building','Building'],['unit','Unit'],['start','Start position'],['erase','Erase']],mode,v=>{ui.mode=mode=v;palette()})
  tools.append(choose);ui.mode=mode;ui.owner=owner;palette()
  select(tools,'Objective',[['conquest','Conquest'],['survive','Survive 6 min'],['supply','Farm & stockpile']],s.opts.objective||'conquest',v=>{
    s.opts.objective=v;s.opts.goal=v==='survive'?missions[1].goal:v==='supply'?missions[0].goal:'Destroy all rival buildings.'
  })
  button('Save Map',saveMap,tools)
  button('Play Map',()=>{
    if(s.players.some(p=>!get(s,p.home)))return toast('Place a start position for every player.')
    const game=decode(encode(s))
    for(const p of game.players)p.vision.fill(0)
    reveal(game);game.selected=[game.players[0].home];start(game)
  },tools)
}
function editorPaint({x,y},erase){
  const s=app.s,i=index(s,x,y),p=s.players[ui.owner],k=ui.brush
  if(i<0)return
  const e=grid(s).air[i]||grid(s).land[i]
  if(erase||ui.mode==='erase'){
    if(e)remove(s,e);else paint(s,x,y,0)
  }else if(ui.mode==='terrain'){
    if(!e)paint(s,x,y,+k)
  }else if(ui.mode==='unit'){
    if(pass(s,i,defs[k].domain))spawn(s,p.id,k,x,y)
    else message(s,'Blocked terrain')
  }else{
    const start=ui.mode==='start',kind=start?'hall':k
    if(start&&e?.owner===p.id&&e.kind==='hall'){p.home=e.id;p.start={x:e.x,y:e.y};return}
    const err=placement(s,p,kind,x,y,true)
    if(err)return message(s,err)
    if(start){
      const old=get(s,p.home)
      if(old)remove(s,old)
      startPosition(s,p,x,y)
    }else spawn(s,p.id,k,x,y)
  }
  s.notice='';s.until=0
}
function resume(){
  clearInput(app.s,ui)
  overlay.hidden=true;app.paused=false;app.back=pause
  document.activeElement.blur()
}
function start(s,editor=false,restored=false){
  if(restored&&s.profile){
    const {music,fx,edge,zoom}=s.profile
    Object.assign(prefs,{music,fx,edge,zoom})
    volume(prefs)
    campaignProgress(s.profile.unlocked).forEach((count,i)=>recordProgress(i,count))
  }
  if(s.opts.mission>=0){
    activeBook=missions[s.opts.mission].campaign
    write('lastBook',activeBook)
  }
  app.s=s;ui.editor=editor;ui.zoom=prefs.zoom;ui.edge=prefs.edge;ui.scrollPan=prefs.scrollPan;acc=0
  $('game').hidden=false
  initHud(ui);resize(ui)
  if(!restored)center(s,get(s,s.players[0].home)||s.players[0].start)
  if(editor)editorTools()
  resume()
}
function finish(s){
  const i=s.opts.mission,win=s.result==='Victory'
  screen(s.result,home)
  const m=missions[i],book=campaigns[m?.campaign],next=book?.chapters[m.chapter+1]
  if(win&&m)recordProgress(m.campaign,m.chapter+1)
  panel.append(el('p',(s.opts.title||themes[s.opts.theme])+' · '+clock(s.time)))
  if(win&&book&&!next)panel.append(el('strong',book.title+' complete'))
  const row=group()
  if(win&&next)button('Next Mission',()=>briefing(next.id,s.opts.difficulty),row)
  if(m){
    button('Restart',()=>start(create(s.opts)),row)
    button('Campaigns',campaign,row)
  }
  button('Main Menu',home,row)
}
function frame(now){
  const dt=Math.min(.25,(now-last)/1000);last=now
  const s=app.s
  score(s?.players[0].faction||0)
  if(s&&!app.paused){
    pan(s,ui,dt)
    if(!ui.editor){
      acc+=dt*TICK*s.opts.speed
      while(acc>=1&&!s.result){
        tick(s,sound);acc--
        if(!s.result&&s.time%(60*TICK)===0&&!save(0,snapshot(s)))message(s,'Autosave failed. Export your game from the menu.')
      }
    }
    draw(s,ui,acc);hud(s,ui)
    if(s.result)finish(s)
  }
  requestAnimationFrame(frame)
}
function stone(){
  const c=canvas(128),g=c.getContext('2d')
  let seed=1997
  for(let i=0;i<16384;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const v=44+(seed%24)+Math.floor(4*Math.sin(i/385))
    g.fillStyle='rgb('+v+','+(v+1)+','+(v+10)+')';g.fillRect(i%128,i>>7,1,1)
  }
  document.documentElement.style.setProperty('--stone','url('+c.toDataURL()+')')
}
window.addEventListener('resize',()=>{
  clearInput(app.s,ui)
  resize(ui,app.s)
})
document.addEventListener('pointerdown',()=>unlock(prefs))
document.addEventListener('keydown',()=>unlock(prefs))
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!app.paused)pause()})
stone()
await loadArt()
bind(app);home();requestAnimationFrame(frame)
