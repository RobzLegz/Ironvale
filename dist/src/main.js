import {TICK,factions,themes,campaigns,missions,label,difficulties,BABY,layouts,halls,armies,startBuildings,openings} from './data.js'
import {create,defaults,message,opening} from './world.js'
import {get} from './grid.js'
import {tick} from './sim.js'
import {portrait,banner,briefingMap} from './menuArt.js'
import {canvas,loadArt} from './art.js'
import {draw,center,resize} from './render.js'
import {$,bind,clearInput,hud,initHud,clock} from './input.js'
import {pan} from './camera.js'
import {dress} from './cursors.js'
import {score,sound,unlock,volume} from './audio.js'
import {recentSave,campaignProgress,encode,decode,save,load,read,write} from './storage.js'

const ui={zoom:1.75,keys:{}}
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
const app={s:null,ui,paused:true,pause,back:()=>{}}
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
    entry('Continue','rally',()=>start(game,true),title+' · '+clock(game.time)+' · '+(slot?'Slot '+slot:'Auto'))
  }
  entry('Campaigns','map',campaign,completed()+' of '+missions.length+' missions complete')
  entry('Custom Game','attack',()=>custom())
  entry('Game Modes','build',()=>modes())
  entry('Load Game','hold',()=>slots(false))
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
const speeds=[[.5,'Slow'],[1,'Normal'],[1.5,'Fast'],[2,'Very fast']]
const setup=[
  ['Your faction','faction',factions],
  ['Opponents','opponents',Array.from({length:7},(_,i)=>[i+1,(i+1)+' computer'+(i?'s':'')])],
  ['Enemy faction','rival',[...factions,'Mixed']],
  ['Difficulty','difficulty',[BABY,0,1,2].map(difficultyOption)],
  ['Map type','layout',layouts],
  ['Season','theme',themes],
  ['Map size','size',[48,64,96,128].map(n=>[n,n+' × '+n])],
  ['Starting resources','wealth',['Low','Standard','Abundant']],
  ['Game speed','speed',speeds]
]
// Reopen with the last match's choices. Unknown values fall back to the defaults.
function restoreSetup(saved){
  const o={...defaults,seed:Math.floor(Date.now()%100000)}
  for(const [,k,choices] of setup)
    if(choices.some((c,i)=>(Array.isArray(c)?c[0]:i)===saved[k]))o[k]=saved[k]
  if(typeof saved.fog==='boolean')o.fog=saved.fog
  o.start=[opening(saved.start?.[0]),opening(saved.start?.[1])]
  return o
}
const plural=(n,name)=>n+' '+name+(n===1?'':'s')
function summary(plan){
  const preset=openings.find(([,o])=>JSON.stringify(opening(o))===JSON.stringify(plan))
  if(preset)return preset[0]
  return [plan.hall?halls[plan.hall]:'No hall',plural(plan.workers,'worker'),plan.army?armies[plan.army][0].split(' · ')[0]:'no army',
    ...plan.buildings.length?[plural(plan.buildings.length,'extra building')]:[]].join(', ')
}
// Named setups. Skip anything unreadable, so one bad entry never hides the rest.
function savedModes(){
  const list=read('modes',[])
  return Array.isArray(list)?list.filter(m=>m&&typeof m.name==='string'&&m.name&&m.setup&&typeof m.setup==='object'):[]
}
const randomSeed=()=>Math.floor(Math.random()*100000)
function modeSetup(mode){
  const o=restoreSetup(mode.setup)
  o.seed=!mode.fresh&&Number.isInteger(mode.setup.seed)?mode.setup.seed>>>0:randomSeed()
  return o
}
function modes(){
  screen('Game Modes')
  panel.className='modes'
  const list=savedModes()
  if(!list.length)panel.append(el('p','No saved modes yet. Set up a match the way you like it, then choose Save Mode.'))
  for(const mode of list){
    const o=modeSetup(mode),row=group('slot'),text=el('span',mode.name)
    text.append(el('small',[plural(o.opponents,'computer'),difficulties[o.difficulty].name,layouts[o.layout].split(' · ')[0],o.size+' × '+o.size,mode.fresh?'New map each time':'Map '+o.seed].join(' · ')),
      el('small','You: '+summary(o.start[0])+' · Computers: '+summary(o.start[1])))
    row.append(text)
    button('Play',()=>begin(o,mode.name),row)
    button('Edit',()=>custom(o,mode),row)
    button('Delete',()=>{
      screen('Delete this mode?',modes)
      panel.append(el('p',mode.name))
      const buttons=group()
      button('Back',modes,buttons)
      button('Delete',()=>{stored(write('modes',savedModes().filter(m=>m.name!==mode.name)));modes()},buttons)
    },row)
  }
  const actions=group()
  button('Back',home,actions)
  button('New Mode',()=>custom(),actions)
}
function saveMode(o,mode){
  const back=()=>custom(o,mode)
  screen(mode?'Save Changes':'Save Mode',back)
  let fresh=mode?!!mode.fresh:true
  const row=el('label','Name','row'),name=el('input')
  name.type='text';name.maxLength=32;name.value=mode?.name||'';name.placeholder='My game mode'
  row.append(name);panel.append(row)
  select(panel,'Map',[[1,'New map each time'],[0,'Always map '+o.seed]],+fresh,v=>fresh=!!+v)
  function store(replace){
    const title=name.value.trim(),list=savedModes()
    if(!title){toast('Enter a name for this mode.');return name.focus()}
    const at=replace?list.findIndex(m=>m.name===mode.name):-1
    if(list.some((m,i)=>i!==at&&m.name.toLowerCase()===title.toLowerCase())){
      toast('A mode with this name already exists.');return name.focus()
    }
    const entry={name:title,fresh,setup:o}
    if(at<0)list.push(entry);else list[at]=entry
    if(stored(write('modes',list))){toast('Game mode saved');modes()}
  }
  name.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();store(!!mode)}}
  const actions=group()
  button('Back',back,actions)
  if(mode)button('Save as New',()=>store(false),actions)
  button(mode?'Save Changes':'Save',()=>store(!!mode),actions)
  name.focus()
}
function custom(o=restoreSetup(read('custom',{})),mode){
  screen(mode?'Edit Game Mode':'Custom Game',mode?modes:home)
  panel.className='custom'
  const chart=el('div','','chart')
  const preview=()=>chart.replaceChildren(briefingMap(create(o)),el('small',o.layout?'Winding forest roads, no water':'Open country around a lake'))
  for(const [name,k,choices] of setup)select(panel,name,choices,o[k],v=>{o[k]=Number(v);preview()})
  select(panel,'Fog of war',['Off','On'],+o.fog,v=>o.fog=!!+v)
  const row=el('label','Map seed','row'),seed=el('input')
  seed.type='number';seed.value=o.seed;seed.oninput=()=>{o.seed=Number(seed.value)>>>0;preview()}
  row.append(seed);panel.append(row)
  const side=group('scout')
  side.append(chart)
  button('New map',()=>{o.seed=seed.value=randomSeed();preview()},side)
  const start=group('goal')
  start.append(el('small','Starting conditions'),el('span','You: '+summary(o.start[0])),el('span','Computers: '+summary(o.start[1])))
  button('Advanced Settings',()=>advanced(o,mode),side)
  const actions=group()
  button('Back',mode?modes:home,actions)
  button(mode?'Save Changes':'Save Mode',()=>saveMode(o,mode),actions)
  button('Start Game',()=>{if(!mode)write('custom',o);begin(o,mode?.name)},actions)
  preview()
}
function begin(o,title=o.title){start(create({...o,title,start:structuredClone(o.start)}))}
// Who starts with what. Presets fill the form, and every part can be changed.
function advanced(o,mode){
  screen('Advanced Settings',()=>custom(o,mode))
  panel.className='advanced'
  const sides=group('sides')
  for(const [i,name] of ['You','Computers'].entries()){
    const box=el('section');sides.append(box)
    const f=i?(o.rival===2?1:o.rival):o.faction
    function show(){
      const plan=o.start[i]
      const set=change=>{o.start[i]=opening({...plan,...change});show()}
      box.replaceChildren(el('h2',name),el('small',i&&o.rival===2?'Mixed factions':factions[f]))
      const current=openings.findIndex(([,a])=>JSON.stringify(opening(a))===JSON.stringify(plan))
      select(box,'Preset',[...openings.map(([n],j)=>[j,n]),...current<0?[[-1,'Custom']]:[]],current,v=>{if(+v>=0)set(openings[v][1])})
      select(box,'Hall',halls.map((n,j)=>[j,j?label(['hall','tier2','tier3'][j-1],f):'None · build your own']),plan.hall,v=>set({hall:+v}))
      select(box,label('worker',f)+'s',[...new Set([1,2,3,5,8,12,plan.workers])].sort((a,b)=>a-b).map(n=>[n,n]),plan.workers,v=>set({workers:+v}))
      select(box,'Army',armies.map(([n],j)=>[j,n]),plan.army,v=>set({army:+v}))
      box.append(el('small','Extra buildings'))
      const list=el('div','','toggles');box.append(list)
      for(const k of startBuildings){
        const on=plan.buildings.includes(k)
        const b=button('',()=>set({buildings:on?plan.buildings.filter(a=>a!==k):[...plan.buildings,k]}),list)
        b.append(portrait(k,f),el('span',label(k,f)))
        b.setAttribute('aria-pressed',String(on))
      }
    }
    show()
  }
  panel.append(el('p','A side without a hall gets enough gold and lumber to build one. Farms are added to feed the army, and Watchtowers come in pairs.'))
  const actions=group()
  button('Reset',()=>{o.start=[opening(),opening()];advanced(o,mode)},actions)
  button('Done',()=>custom(o,mode),actions)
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
  if(app.s)select(panel,'Game speed',speeds,app.s.opts.speed,v=>app.s.opts.speed=+v)
  button('Done',()=>{
    ui.edge=prefs.edge;ui.zoom=prefs.zoom=zoom;ui.scrollPan=prefs.scrollPan
    stored(write('settings',{version:1,...prefs}));resize(ui,app.s);back()
  },group())
}
function pause(){
  if(!app.s)return
  screen(app.s.opts.title||'Game Menu',resume)
  panel.append(el('p',app.s.opts.goal||'Destroy all rival buildings. Protect your settlement.'))
  if(ui.objective)panel.append(el('strong',ui.objective.hint))
  const list=group('stack')
  button('Resume',resume,list)
  button('Save Game',()=>slots(true),list)
  button('Load Game',()=>slots(false),list)
  button('Controls',()=>{
    screen('Field Manual',pause)
    for(const text of [
      'Select workers and right-click a gold mine or trees. B opens construction. Complete a barracks and sawmill to upgrade your hall.',
      'Drag to select up to twelve. Shift adds units. Double-click selects a type. Ctrl + number assigns a group. Press its number twice to center.',
      'Hold Shift while right-clicking to queue orders, or while placing a building to place several. Set a rally point on a mine or tree and new workers start gathering at once.',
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
    if(state&&!saving)button('Load',()=>start(state,true),row)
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
      try{const raw=await input.files[0].text();attempt(()=>start(decode(raw),true))}
      catch{toast('Unable to read file')}
    }
    input.click()
  },actions)
  button('Back',back,actions)
}
function resume(){
  clearInput(app.s,ui)
  overlay.hidden=true;app.paused=false;app.back=pause
  document.activeElement.blur()
}
function start(s,restored=false){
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
  app.s=s;ui.zoom=prefs.zoom;ui.edge=prefs.edge;ui.scrollPan=prefs.scrollPan;acc=0
  $('game').hidden=false
  $('game').dataset.side=s.players[0].faction
  dress(s.players[0].faction)
  initHud(ui,s);resize(ui)
  if(!restored)center(s,get(s,s.players[0].home)||s.players[0].start)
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
  }else button('Play Again',()=>begin({...s.opts,start:[opening(s.opts.start?.[0]),opening(s.opts.start?.[1])]}),row)
  button('Main Menu',home,row)
}
function frame(now){
  const dt=Math.min(.25,(now-last)/1000);last=now
  const s=app.s
  score(s?.players[0].faction||0)
  if(s&&!app.paused){
    pan(s,ui,dt)
    acc+=dt*TICK*s.opts.speed
    while(acc>=1&&!s.result){
      tick(s,sound);acc--
      if(!s.result&&s.time%(60*TICK)===0&&!save(0,snapshot(s)))message(s,'Autosave failed. Export your game from the menu.')
    }
    draw(s,ui,acc);hud(s,ui)
    if(s.result)finish(s)
  }
  requestAnimationFrame(frame)
}
// Blue-grey masonry for the Kingdom, dark timber and iron for the Clans.
function stone(name,tint,grain){
  const c=canvas(128),g=c.getContext('2d')
  let seed=1997
  for(let i=0;i<16384;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const x=i%128,y=i>>7,v=44+(seed%24)+Math.floor(4*Math.sin(i/385))
    const plank=grain?(y%32<2?-24:6*Math.sin(x/19+(y>>5)*2+Math.sin(y*1.7))):0
    g.fillStyle='rgb('+tint.map(t=>Math.max(0,Math.round((v+plank)*t))).join()+')';g.fillRect(x,y,1,1)
  }
  document.documentElement.style.setProperty(name,'url('+c.toDataURL()+')')
}
window.addEventListener('resize',()=>{
  clearInput(app.s,ui)
  resize(ui,app.s)
})
document.addEventListener('pointerdown',()=>unlock(prefs))
document.addEventListener('keydown',()=>unlock(prefs))
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!app.paused)pause()})
stone('--stone',[1,1.02,1.2])
stone('--timber',[1.12,.82,.6],true)
await loadArt()
bind(app);home();requestAnimationFrame(frame)
