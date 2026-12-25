// Five-pixel capitals for the command keys and counters. Each row is a 5-bit mask.
const alphabet={
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,6,8,16,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,30,1,1,17,14],
  6:[6,8,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,2,12],
  '/':[1,1,2,4,8,16,16],':':[0,4,4,0,4,4,0],
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
  M:[17,27,21,17,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],
  T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],
  W:[17,17,17,17,21,21,10],Y:[17,17,10,4,4,4,4]
}
export function lettering(node,text){
  text=String(text).toUpperCase()
  if(node.dataset.text===text)return
  node.dataset.text=text
  const c=document.createElement('canvas')
  c.width=6*text.length;c.height=8
  c.setAttribute('aria-label',text)
  const g=c.getContext('2d')
  for(const pass of [1,0])for(let j=0;j<text.length;j++){
    const rows=alphabet[text[j]]
    if(!rows)continue
    for(let y=0;y<7;y++){
      g.fillStyle=pass?'#000':y<3?'#fff5c8':'#f7ce7c'
      for(let x=0;x<5;x++)if(rows[y]&(16>>x))g.fillRect(6*j+x+pass,y+pass,1,1)
    }
  }
  node.replaceChildren(c)
}
