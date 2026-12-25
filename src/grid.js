import {defs} from './data.js'
const caches=new WeakMap()
export const index=(s,x,y)=>x<0||x>=s.n||y<0||y>=s.n?-1:y*s.n+x
export const point=(s,i)=>({x:i%s.n,y:Math.floor(i/s.n)})
export const area=e=>defs[e.kind]?.size||1
export function distance(a,b){
  const dx=Math.max(0,a.x-b.x-area(b)+1,b.x-a.x-area(a)+1)
  const dy=Math.max(0,a.y-b.y-area(b)+1,b.y-a.y-area(a)+1)
  return Math.max(dx,dy)
}
export function squares(s,e,fn){
  for(let y=e.y;y<e.y+area(e);y++) for(let x=e.x;x<e.x+area(e);x++)fn(index(s,x,y))
}
export function grid(s){
  let g=caches.get(s)
  if(!g){
    g={land:[],air:[],byId:new Map()}
    caches.set(s,g)
    for(const e of s.entities)occupy(s,e)
  }
  return g
}
export const get=(s,id)=>grid(s).byId.get(id)
export function occupy(s,e,remove=false){
  const g=grid(s),layer=defs[e.kind].domain==='air'?g.air:g.land
  // Workers inside share the building tile. Only reserve land on the way out.
  const visit=e.mine||e.delivery
  if(!visit||visit.leaving)squares(s,e,i=>layer[i]=remove?undefined:e)
  if(remove)g.byId.delete(e.id)
  else g.byId.set(e.id,e)
}
export function near(s,c,r,fn){
  const g=grid(s),seen=new Set()
  for(let y=Math.max(0,c.y-r);y<=Math.min(s.n-1,c.y+r+area(c)-1);y++)
  for(let x=Math.max(0,c.x-r);x<=Math.min(s.n-1,c.x+r+area(c)-1);x++){
    const i=y*s.n+x
    const a=g.land[i],b=g.air[i]
    if(a&&!seen.has(a)){seen.add(a);fn(a)}
    if(b)fn(b)
  }
}
export function pass(s,i,domain,ignoreUnits=false){
  if(i<0||i>=s.n*s.n)return false
  const g=grid(s),e=domain==='air'?g.air[i]:g.land[i]
  if(e&&(!ignoreUnits||defs[e.kind].building))return false
  if(domain==='air')return true
  const t=s.map[i]
  return domain==='sea'?t===2||t===7:t===0||t===1||t===8||t===9
}
export function vacant(s,target,domain,radius=6){
  for(let r=1;r<=radius;r++)for(let y=target.y-r;y<target.y+area(target)+r;y++)
  for(let x=target.x-r;x<target.x+area(target)+r;x++)
    if(distance({x,y},target)===r&&pass(s,index(s,x,y),domain))return {x,y}
}
const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
export function stepLegal(s,from,to,domain,ignore=false){
  const dx=to.x-from.x,dy=to.y-from.y
  return pass(s,index(s,to.x,to.y),domain,ignore)&&(!dx||!dy||domain==='air'||
    pass(s,index(s,from.x,to.y),domain,true)&&pass(s,index(s,to.x,from.y),domain,true))
}
// Eight-way A* with a binary heap. Return the closest visited tile for blocked destinations.
export function path(s,e,target,range=0,ignore=false){
  const start=index(s,e.x,e.y),domain=defs[e.kind].domain
  const cache=grid(s)
  cache.search??={cost:new Int32Array(s.n*s.n),parent:new Int32Array(s.n*s.n)}
  const {cost,parent}=cache.search
  cost.fill(2147483647);cost[start]=0
  // Stop at a neighboring cell for an occupied move target.
  if(!range&&!pass(s,index(s,target.x,target.y),domain,ignore))range=1
  let best=start,closest=distance(e,target),heap=[]
  const size=area(target)
  function push(i,f){
    let k=heap.length
    while(k>0){
      const p=(k-1)>>1
      if(heap[p].f<=f)break
      heap[k]=heap[p];k=p
    }
    heap[k]={i,f}
  }
  function pop(){
    const root=heap[0],tail=heap.pop()
    if(heap.length){
      let k=0
      while(2*k+1<heap.length){
        let child=2*k+1
        if(heap[child+1]?.f<heap[child].f)child++
        if(heap[child].f>=tail.f)break
        heap[k]=heap[child];k=child
      }
      heap[k]=tail
    }
    return root.i
  }

  push(start,0)
  while(heap.length){
    const i=pop()
    if(cost[i]<0)continue
    const traveled=cost[i];cost[i]=-1
    const a=point(s,i),d=distance(a,target)
    if(d<closest){closest=d;best=i}
    if(d<=range){best=i;break}
    for(const [dx,dy] of dirs){
      const b={x:a.x+dx,y:a.y+dy},j=index(s,b.x,b.y)
      if(j<0)continue
      const g=traveled+(dx&&dy?14:10)
      if(g>=cost[j]||!stepLegal(s,a,b,domain,ignore))continue
      cost[j]=g;parent[j]=i
      const hx=Math.max(0,target.x-b.x,b.x-target.x-size+1)
      const hy=Math.max(0,target.y-b.y,b.y-target.y-size+1)
      push(j,g+10*Math.max(hx,hy)+4*Math.min(hx,hy))
    }
  }
  const out=[]
  while(best!==start){out.push(best);best=parent[best]}
  return out.reverse()
}
