import test from 'node:test'
import assert from 'node:assert/strict'
import {create,paint} from '../src/world.js'

function canvas(width,height){
  return {
    clientWidth:width,clientHeight:height,style:{},
    getBoundingClientRect(){return {left:10,top:20,width:this.clientWidth,height:this.clientHeight}},
    getContext(){return {}},
    addEventListener(name,fn){this['on'+name]=fn},
    setPointerCapture(id){this.capture=id},
    hasPointerCapture(id){return this.capture===id},
    releasePointerCapture(){delete this.capture}
  }
}
const field=canvas(960,640),mini=canvas(200,200)
globalThis.document={querySelector:id=>id==='#field'?field:mini,getElementById:()=>({})}
globalThis.window={addEventListener(name,fn){this[name]=fn}}
const {bind,clearInput}=await import('../src/input.js')
const {pan,cursor}=await import('../src/camera.js')
const {center,resize}=await import('../src/render.js')

function game(){
  const s=create(),ui={zoom:2,edge:true},painted=[]
  s.camera={x:400,y:500}
  clearInput(s,ui)
  resize(ui)
  bind({s,ui,paint:(...args)=>painted.push(args)})
  return {s,ui,painted}
}
const pointer=(x,y,button=0)=>({clientX:x+10,clientY:y+20,pointerId:1,button,preventDefault(){}})
const press=key=>window.keydown({key,target:{},preventDefault(){}})
const release=key=>window.keyup({key})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

test('direct panning keeps the held point under the cursor and leaves targeting armed',()=>{
  const {s,ui}=game(),selection=s.selected.slice()
  ui.action='rally'
  press(' ')
  field.onpointerdown(pointer(480,320))
  field.onpointermove(pointer(360,380))
  release(' ')
  field.onpointerup(pointer(360,380))
  close(s.camera.x,460);close(s.camera.y,470)
  assert.deepEqual(s.selected,selection)
  assert.equal(s.entities[0].rally,undefined)
  assert.equal(ui.action,'rally')
  assert.equal(field.style.cursor,'crosshair')
  assert.equal(field.capture,undefined)
})

test('middle drag never paints, cancellation clears capture and a fresh left drag still paints',()=>{
  const {s,ui,painted}=game()
  ui.editor=true
  field.onpointerdown(pointer(480,320,1))
  field.onpointermove(pointer(-400,100))
  assert.equal(s.camera.x,840)
  field.onpointercancel(pointer(-400,100))
  assert.equal(ui.gesture,null)
  assert.equal(field.capture,undefined)
  assert.equal(painted.length,0)
  field.onpointerdown(pointer(120,300))
  field.onpointermove(pointer(260,300))
  field.onpointerup(pointer(260,300))
  assert.equal(painted.length,2)
})

test('minimap peek is temporary even on blur, navigation is continuous and orders fire once',()=>{
  const {s,ui}=game(),origin={...s.camera}
  ui.action='rally'
  mini.onpointerdown({...pointer(100,100),shiftKey:true})
  close(s.camera.x,784)
  mini.onpointermove(pointer(101,100))
  close(s.camera.x,794.24)
  mini.onpointerup(pointer(101,100))
  assert.deepEqual(s.camera,origin)
  assert.equal(ui.action,'rally')
  mini.onpointerdown(pointer(100,100,1))
  window.blur()
  assert.deepEqual(s.camera,origin)
  mini.onpointerdown(pointer(90,120))
  mini.onpointermove(pointer(20,20))
  assert.deepEqual(s.entities[0].rally,{x:28,y:38})
  assert.deepEqual(s.camera,origin)
  mini.onpointerdown(pointer(100,100))
  mini.onpointermove(pointer(300,-100))
  mini.onpointerup(pointer(300,-100))
  assert.deepEqual(s.camera,{x:2048-field.width,y:0})
})

test('wheel zoom anchors the pointer, respects limits and supports two-axis trackpad panning',()=>{
  const {s,ui}=game(),anchor={x:.25,y:.75},before=cursor(s,anchor)
  const wheel=(deltaY,deltaX=0)=>field.onwheel({...pointer(240,480),deltaX,deltaY,timeStamp:20})
  wheel(-20)
  assert.equal(ui.zoom,2)
  wheel(-60)
  assert.equal(ui.zoom,2.25)
  close(s.camera.x+field.width*anchor.x,before.px)
  close(s.camera.y+field.height*anchor.y,before.py)
  for(let i=0;i<10;i++)wheel(-100)
  assert.equal(ui.zoom,3)
  for(let i=0;i<12;i++)wheel(100)
  assert.equal(ui.zoom,1)
  ui.scrollPan=true
  const start={...s.camera}
  wheel(80,40)
  close(s.camera.x,start.x+40);close(s.camera.y,start.y+80)
  assert.equal(ui.zoom,1)
})

test('brief edge crossings do not scroll, held arrows accelerate and stop immediately',()=>{
  const {s,ui}=game()
  field.onpointermove(pointer(959,320))
  pan(s,ui,.05)
  assert.equal(s.camera.x,400)
  pan(s,ui,.05)
  assert.ok(s.camera.x>400)
  field.onpointerleave()
  press('ArrowRight')
  const start=s.camera.x
  pan(s,ui,.04)
  const first=s.camera.x-start
  pan(s,ui,.04)
  assert.ok(s.camera.x-start>first*2)
  release('ArrowRight')
  const stop=s.camera.x
  pan(s,ui,.04)
  assert.equal(s.camera.x,stop)
  press('ArrowRight');press('ArrowDown')
  pan(s,ui,.04)
  close(Math.hypot(s.camera.x-stop,s.camera.y-500),first)
})

test('Space locates a recent alarm, then the selection, and Home always finds the hall',()=>{
  const {s}=game(),unit=s.entities[1]
  s.selected=[unit.id];s.alert={x:30,y:30};s.alarm=50
  press(' ');release(' ')
  assert.equal(s.camera.x,30.5*32-field.width/2)
  s.time=51
  press(' ');release(' ')
  assert.equal(s.camera.x,(unit.x+.5)*32-field.width/2)
  press('Home')
  const home={...s.camera}
  center(s,s.entities[0])
  assert.deepEqual(s.camera,home)
  assert.deepEqual(s.selected,[unit.id])
})

test('click and box selection use the drawn location of a moving unit',()=>{
  const {s,ui}=game(),unit=s.entities[1]
  s.camera={x:200,y:300}
  ui.targets=[{e:unit,x:unit.x*32+28,y:unit.y*32,w:32}]
  const x=(unit.x*32+44-200)*2,y=(unit.y*32+16-300)*2
  field.onpointerdown(pointer(x,y));field.onpointerup(pointer(x,y))
  assert.deepEqual(s.selected,[unit.id])
  s.selected=[]
  field.onpointerdown(pointer(x-8,y-8));field.onpointerup(pointer(x+8,y+8))
  assert.deepEqual(s.selected,[unit.id])
})

function resource(s,ui,x,y,t,pixels){
  paint(s,x,y,t)
  const data=new Uint8ClampedArray(48*56*4)
  for(const [u,v] of pixels)data[4*(v*48+u)+3]=255
  const img={width:48,height:56,getContext:()=>({getImageData:()=>({data})})}
  ui.features.push({x,y,img,left:x*32-8,top:y*32-20})
}
test('right-click and Harvest accept mine sides and treetops outside their tiles',()=>{
  const {s,ui}=game(),workers=s.entities.slice(1,3)
  s.selected=workers.map(e=>e.id)
  s.camera={x:100,y:200}
  ui.features=[]
  resource(s,ui,6,13,6,[[3,34],[44,34]])
  resource(s,ui,8,11,3,[[24,9]])
  const click=(x,y,button=2)=>field.onpointerdown(pointer((x-100)*2,(y-200)*2,button))
  for(const dx of [-5,36]){
    click(6*32+dx,13*32+14)
    for(const e of workers)assert.deepEqual(e.order,{type:'gather',x:6,y:13,t:6})
    assert.deepEqual(ui.ping,{x:6,y:13,end:13})
  }
  press('g')
  click(8*32+16,11*32-11,0)
  for(const e of workers)assert.deepEqual(e.order,{type:'gather',x:8,y:11,t:3})
  assert.equal(ui.action,null)
  // Transparent corner, explicit Move and unexplored ground stay unsnapped.
  click(8*32-6,11*32-15)
  assert.equal(workers[0].order.type,'move')
  press('m')
  click(8*32+16,11*32-11,0)
  assert.equal(workers[0].order.type,'move')
  s.players[0].vision[10*s.n+8]=0
  click(8*32+16,11*32-11)
  assert.equal(workers[0].order.type,'move')
})

test('overlapping resources prefer the visible sprite and keep the base tile clickable',()=>{
  const {s,ui}=game(),e=s.entities[1]
  s.selected=[e.id]
  s.camera={x:100,y:200}
  ui.features=[]
  resource(s,ui,6,13,6,[[42,25],[42,32]])
  resource(s,ui,7,13,3,[[10,25],[11,32]])
  const click=(x,y)=>field.onpointerdown(pointer((6*32+x-100)*2,(13*32+y-200)*2,2))
  click(34,5)
  assert.deepEqual(e.order,{type:'gather',x:7,y:13,t:3})
  click(34,12)
  assert.deepEqual(e.order,{type:'gather',x:6,y:13,t:6})
  click(16,16)
  assert.deepEqual(e.order,{type:'gather',x:6,y:13,t:6})
})
