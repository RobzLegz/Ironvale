import {canvas,sprite,tile,feature,puppet,palettes} from './art.js'
import {objectiveStatus} from './objectives.js'

export function portrait(key,faction=0){
  const c=canvas(64)
  c.getContext('2d').drawImage(sprite(key,faction),0,0,64,64)
  c.setAttribute('aria-hidden','true')
  return c
}

// Small battlefield scenes assembled from the same tiles and sprites as the game.
export function banner(book){
  const {theme,faction:f}=book.chapters[0]
  const [building,escort]={
    sword:['castle','archer'],galley:['dock','ship'],knight:['stable','sword'],
    mage:['spire','scout'],guard:['smith','siege'],ship:['dock','tanker'],drake:['roost','mage'],
    archer:['mill','worker'],tanker:['dock','galley'],siege:['temple','knight']
  }[book.icon]
  const water=building==='dock',c=canvas(336,92),g=c.getContext('2d')
  c.setAttribute('aria-hidden','true')
  for(let y=0;y<3;y++)for(let x=0;x<11;x++)g.drawImage(tile(theme,0,(x+5*y)%11),x*32,y*32)
  for(let x=0;x<c.width;x+=2){
    const y=Math.round(31+12*Math.sin(x/46)+7*Math.cos(x/20)),h=water?80:31
    g.fillStyle=water?'#dcc488':'#57422866';g.fillRect(x,y-3,2,h+5)
    g.fillStyle=water?'#79c6cb':palettes[theme][1];g.fillRect(x,y-1,2,h+1)
    g.fillStyle=water?palettes[theme][2]:'#fff1bb19';g.fillRect(x,y+2,2,h-4)
    g.fillStyle=water?'#94dbeb77':'#573a2b66'
    g.fillRect(x,y+5+x*17%22,4,1)
  }
  function tree(x,y){
    g.drawImage(feature(theme,3,Math.abs(x)%8),x-24,y-52)
  }
  for(let x=-8;x<370;x+=21)tree(x,9+Math.abs(x*7%11))
  for(const x of [2,28,121,233,298,328])tree(x,27+x%11)
  g.drawImage(sprite(building,f),40,0,86,86)
  function unit(kind,x,y,dir){
    g.save();g.translate(x,y)
    puppet(g,{kind,dir,owner:f},f,0)
    g.restore()
  }
  unit(escort,153,58,0)
  unit(book.icon,204,water?52:46,0)
  unit(escort,255,58,4)
  for(const x of [0,21,301,330])tree(x,93+x%12)
  return c
}

// Show geography, the starting hall and public objective markers. Do not
// reveal the enemy army or change the player's exploration in the real match.
export function briefingMap(s){
  const scale=4,c=canvas(s.n*scale),g=c.getContext('2d')
  c.setAttribute('aria-label','Terrain and mission objectives')
  c.setAttribute('role','img')
  for(let i=0;i<s.map.length;i++){
    g.fillStyle=palettes[s.opts.theme][s.map[i]]
    g.fillRect(i%s.n*scale,Math.floor(i/s.n)*scale,scale,scale)
  }
  function mark(x,y,size,color){
    const w=size*scale
    g.lineWidth=5;g.strokeStyle='#1e130b';g.strokeRect(x*scale,y*scale,w,w)
    g.lineWidth=3;g.strokeStyle=color;g.strokeRect(x*scale,y*scale,w,w)
  }
  const {x,y}=s.players[0].start
  mark(x,y,3,'#fcfcff')
  for(const m of objectiveStatus(s)?.markers||[])mark(m.x,m.y,m.size,m.friendly?'#74ecff':'#ffd35e')
  return c
}
