import {TILE} from './data.js'
import {view,clamp,resize} from './render.js'

// Store pointer positions as fractions of the canvas. They survive zoom changes.
export function relative(canvas,ev){
  const r=canvas.getBoundingClientRect()
  return {x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height}
}
export function cursor(s,pos){
  const px=Math.round(s.camera.x)+pos.x*view.width,py=Math.round(s.camera.y)+pos.y*view.height
  return {px,py,x:Math.floor(px/TILE),y:Math.floor(py/TILE)}
}
export function moveCamera(s,dx,dy){
  s.camera.x+=dx;s.camera.y+=dy;clamp(s)
}
export function lookAt(s,pos){
  s.camera.x=pos.x*s.n*TILE-view.width/2
  s.camera.y=pos.y*s.n*TILE-view.height/2
  clamp(s)
}
export function zoom(s,ui,steps,anchor){
  const next=Math.min(3,Math.max(1,ui.zoom+steps*.25))
  if(next===ui.zoom)return
  ui.zoom=next
  resize(ui,s,anchor)
}
export function scroll(s,ui,ev){
  const unit=ev.deltaMode===1?16:ev.deltaMode===2?view.clientHeight:1
  const pos=relative(view,ev)
  // Don't start edge scrolling just because a zoom landed near the rim.
  ui.mouse=pos;ui.edgeReady=false
  if(ui.scrollPan&&!ev.ctrlKey){
    moveCamera(s,ev.deltaX*unit*view.width/view.clientWidth,ev.deltaY*unit*view.height/view.clientHeight)
  }else{
    // Accumulate fine trackpad deltas without turning each event into a notch.
    const delta=ev.deltaMode?Math.sign(ev.deltaY)*80:ev.deltaY*(ev.ctrlKey?5:1)
    if(ev.timeStamp-ui.wheelTime>180||ui.wheel*delta<0)ui.wheel=0
    ui.wheelTime=ev.timeStamp
    ui.wheel+=delta
    if(Math.abs(ui.wheel)>=80){
      zoom(s,ui,-Math.sign(ui.wheel),pos)
      ui.wheel%=80
    }
  }
  ui.pointer=cursor(s,pos)
}
function edgeAxis(fraction,size){
  const distance=Math.min(fraction,1-fraction)*size
  return Math.sign(fraction-.5)*Math.max(0,1-distance/24)
}
export function pan(s,ui,dt){
  const key=ui.keys
  let x=Number(!!key.ArrowRight)-Number(!!key.ArrowLeft)
  let y=Number(!!key.ArrowDown)-Number(!!key.ArrowUp)
  const edge=!x&&!y&&ui.edge&&ui.edgeReady&&ui.mouse&&!ui.gesture
  if(edge){
    x=edgeAxis(ui.mouse.x,view.clientWidth)
    y=edgeAxis(ui.mouse.y,view.clientHeight)
  }
  if(ui.gesture||key[' '])x=y=0
  // Brief dwell lets the pointer cross into the HUD without nudging the map.
  // Measure speed in screen pixels and cap long frames and diagonal movement.
  dt=Math.min(.05,dt)
  const direction=x||y?[Math.sign(x),Math.sign(y),!!edge].join():''
  ui.panTime=direction===ui.direction?ui.panTime+dt:dt
  ui.direction=direction
  if(direction){
    const delay=edge ? .08 : 0
    const ramp=Math.min(1,Math.max(0,(ui.panTime-delay)/.12))
    const speed=(edge?ramp:.35+.65*ramp)*(key.Shift?1300:680)*dt/Math.max(1,Math.hypot(x,y))
    moveCamera(s,x*speed*view.width/view.clientWidth,y*speed*view.height/view.clientHeight)
  }
  if(ui.mouse)ui.pointer=cursor(s,ui.mouse)
}
