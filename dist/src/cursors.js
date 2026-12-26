import {canvas} from './art.js'
// Pixel pointers in the style of the interface: an armored hand for each side
// and colored sights for orders. Until dress() runs the system cursors apply.
export const cursors={}
const hand=[
  '.KK.............','KLMK............','KLLMK...........','.KLLMK..........',
  '..KLLMKKK.......','...KLLMLMKK.....','...KKLLMLMLKK...','..KLKLLLMLMLMK..',
  '..KMLLLLLMLMMK..','...KMLLLLLMMDK..','....KMMLLMMDDK..','.....KDMMDDDKGK.',
  '......KKDDDKGGYK','........KKKGGYDK','..........KYYDK.','...........KKK..'
]
const skins=[
  {K:'#14121c',L:'#eef3fa',M:'#a4b1c6',D:'#5f6a86',G:'#ffd873',Y:'#b9792b'},
  {K:'#15120d',L:'#b8d468',M:'#7ba03a',D:'#476321',G:'#b98952',Y:'#6b4425'}
]
function finish(small,x,y,fallback){
  const c=canvas(small.width*2,small.height*2)
  c.getContext('2d').drawImage(small,0,0,c.width,c.height)
  return 'url('+c.toDataURL()+') '+x*2+' '+y*2+', '+fallback
}
function sight(color){
  const c=canvas(15),g=c.getContext('2d')
  for(const [tone,pad] of [['#130d0a',1],[color,0]]){
    g.fillStyle=tone
    for(const [x,y,w,h] of [[7,1,1,4],[7,10,1,4],[1,7,4,1],[10,7,4,1],[3,3,3,1],[3,3,1,3],[9,3,3,1],[11,3,1,3],[3,11,3,1],[3,9,1,3],[9,11,3,1],[11,9,1,3]])
      g.fillRect(x-pad,y-pad,w+2*pad,h+2*pad)
  }
  return finish(c,7,7,'crosshair')
}
export function dress(faction){
  const c=canvas(16),g=c.getContext('2d')
  hand.forEach((row,y)=>[...row].forEach((k,x)=>{
    if(k!=='.'){g.fillStyle=skins[faction][k];g.fillRect(x,y,1,1)}
  }))
  cursors.default=finish(c,0,0,'default')
  cursors.target??=sight('#ffe27a')
  cursors.attack??=sight('#ff4a37')
  cursors.work??=sight('#6dff62')
}
