// Web Audio score and effects. Only mix events heard by the local player.
let ac,music,fx,noise,next=0,beat=0
export function volume(prefs){
  if(!ac)return
  music.gain.value=prefs.music/100;fx.gain.value=prefs.fx/100
}
export function unlock(prefs){
  if(!window.AudioContext)return
  if(!ac){
    ac=new AudioContext()
    music=ac.createGain();fx=ac.createGain()
    music.connect(ac.destination);fx.connect(ac.destination)
    noise=ac.createBuffer(1,Math.floor(ac.sampleRate*.35),ac.sampleRate)
    const samples=noise.getChannelData(0)
    let seed=719
    for(let j=0;j<samples.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      samples[j]=seed/2147483648-1
    }
    volume(prefs)
  }
  if(ac.state==='suspended')ac.resume()
}
function note(hz,duration,type,gain,bus,at=0,end=hz,attack=.012){
  const osc=ac.createOscillator(),amp=ac.createGain(),t=ac.currentTime+at
  osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration)
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(gain,t+attack);amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
  osc.connect(amp);amp.connect(bus);osc.start(t);osc.stop(t+duration+.01)
}
export function score(f){
  if(!ac||ac.currentTime<next)return
  next=ac.currentTime+.43
  const base=[146.83,110,130.81,98,146.83,174.61,130.81,110][beat>>3]*(f?.75:1)
  if(beat%4===0){
    note(base/2,3.8,'triangle',.21,music,0,base/2,.38)
    note(base*1.5,3.1,'sine',.08,music,0,base*1.5,.38)
  }
  const n=base*[2,3,4,3.56,3,2.38,3,1.5][beat%8]
  note(n,1.7,'triangle',.084,music)
  beat=(beat+1)%64
}
// Filtered noise adds wood, metal and string transients to combat cues.
function transient(freq,len,gain,delay=0){
  const t=ac.currentTime+delay,src=ac.createBufferSource(),filter=ac.createBiquadFilter(),env=ac.createGain()
  src.buffer=noise;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=1.3
  env.gain.setValueAtTime(gain,t);env.gain.exponentialRampToValueAtTime(.0001,t+len)
  src.connect(filter);filter.connect(env);env.connect(fx);src.start(t);src.stop(t+len)
}
// Short pitched calls with changing vowel formants. No speech service or samples.
function response(f,move){
  const t=ac.currentTime,length=move?.34:.26
  const src=ac.createOscillator(),env=ac.createGain()
  src.type='sawtooth'
  const pitch=f?86:137
  src.frequency.setValueAtTime(pitch,t)
  src.frequency.linearRampToValueAtTime(pitch*(move?1.22:1.05),t+.09)
  src.frequency.exponentialRampToValueAtTime(pitch*(move?.76:1.38),t+length)
  env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(.37,t+.04)
  env.gain.setValueAtTime(.28,t+length*.72);env.gain.exponentialRampToValueAtTime(.001,t+length)
  env.connect(fx)
  const start=f?[510,890,2330]:[720,1240,2650],end=move?[330,1990,2510]:[470,1070,2370]
  for(let i=0;i<3;i++){
    const filter=ac.createBiquadFilter()
    filter.type='bandpass';filter.frequency.setValueAtTime(start[i],t)
    filter.frequency.linearRampToValueAtTime(end[i],t+length*.8)
    filter.Q.value=5+i*2;src.connect(filter);filter.connect(env)
  }
  if(f)note(pitch/2,length,'triangle',.13,fx,0,pitch*.4)
  src.start(t);src.stop(t+length)
}
const last={}
export function sound(k,f=0){
  if(!ac||ac.currentTime-(last[k]??-1)<.075)return
  last[k]=ac.currentTime
  const h=f?112:182
  if(k==='select'||k==='move'){
    response(f,k==='move')
  }else if(k==='ready'||k==='magic'||k==='alarm'){
    const tones=k==='alarm'?[370,277,370]:k==='magic'?[520,780,990,1320]:[330,495,660]
    tones.forEach((v,j)=>note(v,.48,'triangle',.17,fx,j*.12))
  }else{
    const [freq,to,len]=({strike:[990,75,.19],chop:[250,85,.11],hammer:[1220,340,.15],bow:[760,140,.16],death:[h,32,.49],click:[570,170,.09]})[k]||[150,45,.2]
    if(k==='strike'||k==='hammer')transient(3900,.16,.55)
    if(k==='bow')transient(2100,.27,.3)
    if(k==='chop'||k==='death')transient(570,.2,.72)
    note(freq,len,'sawtooth',.066,fx,0,to)
    note(freq*1.46,len,'triangle',.09,fx,.01,to)
  }
}
