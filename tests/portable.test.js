import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {create,spawn} from '../src/world.js'
import {TICK,BABY,campaigns} from '../src/data.js'
import {encode} from '../src/storage.js'
import '../build.js'

// Exercise the actual packed script with an in-memory menu surface. Canvas
// rendering is checked in a browser separately. No third-party test runtime.
test('single-file edition initializes and exposes every game mode offline',async()=>{
  const html=readFileSync('dist/Ironvale.html','utf8')
  assert.ok(!html.includes('src="assets/'))
  assert.ok(!html.includes('src="src/'))
  const code=html.split('<script type="module">')[1].split('</script>')[0]
  const nodes=new Map()
  class Element{
    constructor(){
      this.children=[];this.style={};this.dataset={};this.classList={toggle(){}}
      this.clientWidth=800;this.clientHeight=600;this.width=224
    }
    querySelector(){return new Element()}
    get firstChild(){return this.children[0]||new Element()}
    focus(){document.activeElement=this}
    blur(){}
    prepend(...items){this.children.unshift(...items)}
    replaceChildren(...items){this.children=items}
    append(...items){this.children.push(...items)}
    add(option){this.append(option)}
    setAttribute(k,v){this[k]=v}
    getContext(){return {
      fillRect(){},strokeRect(){},drawImage(){},save(){},restore(){},translate(){},scale(){},rotate(){},
      getImageData(){return {data:[]}},putImageData(){},clearRect(){}
    }}
    toDataURL(){return 'data:,'}
    addEventListener(){}
  }
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,new Element())
    return nodes.get(id)
  }
  const document={
    activeElement:{blur(){}},createElement:()=>new Element(),getElementById:get,querySelector:key=>get(key.slice(1)),
    documentElement:{style:{setProperty(){}}},addEventListener(){}
  }
  let scheduled
  const store=new Map()
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
  class Image{
    async decode(){assert.ok(this.src.startsWith('data:image/png;base64,iVBOR'))}
  }
  class Option{
    constructor(text,value,defaultSelected,selected){Object.assign(this,{text,value,selected})}
  }
  await runInNewContext('(async()=>{'+code+'})()',{
    setTimeout(){},clearTimeout(){},structuredClone,document,Image,Option,localStorage,window:new Element(),requestAnimationFrame(frame){scheduled=frame}
  })
  assert.ok(scheduled)
  assert.deepEqual(get('panel').children.map(e=>e.textContent||e.children[1].textContent),['Ironvale','Campaigns','Custom Game','Game Modes','Load Game','Settings'])
  const [,campaign,custom]=get('panel').children
  const options=()=>get('panel').children.find(e=>e.textContent==='Difficulty').children[0].children
  custom.onclick()
  assert.deepEqual(options().map(o=>[o.text,o.value]),[['Baby',3],['Easy',0],['Normal',1],['Hard',2]])
  assert.equal(options().find(o=>o.selected).text,'Normal')
  // Save this setup as a mode, rename it, copy it and delete the original.
  const press=label=>get('panel').children.at(-1).children.find(b=>b.textContent===label).onclick()
  const field=()=>get('panel').children.find(e=>e.textContent==='Name').children[0]
  const saved=()=>JSON.parse(store.get('ironvale.modes'))
  const choose=(name,value)=>{const e=get('panel').children.find(e=>e.textContent===name).children[0];e.value=value;e.onchange()}
  const modeRow=i=>get('panel').children.slice(1,-1)[i].children
  choose('Map type','1');choose('Opponents','3')
  press('Save Mode');press('Save')
  assert.equal(store.get('ironvale.modes'),undefined)
  field().value=' Forest brawl ';press('Save')
  assert.deepEqual([saved()[0].name,saved()[0].fresh,saved()[0].setup.layout,saved()[0].setup.opponents],['Forest brawl',true,1,3])
  modeRow(0).find(b=>b.textContent==='Edit').onclick()
  choose('Opponents','5');press('Save Changes')
  assert.equal(field().value,'Forest brawl')
  field().value='Big brawl';press('Save Changes')
  assert.deepEqual(saved().map(m=>[m.name,m.setup.opponents]),[['Big brawl',5]])
  modeRow(0).find(b=>b.textContent==='Edit').onclick()
  press('Save Changes');field().value='big BRAWL';press('Save as New')
  assert.equal(saved().length,1)
  field().value='Copy';press('Save as New')
  assert.equal(saved().length,2)
  modeRow(0).find(b=>b.textContent==='Delete').onclick()
  press('Delete')
  assert.deepEqual(saved().map(m=>m.name),['Copy'])
  press('Back')
  campaign.onclick()
  const books=()=>get('panel').children[1].children.slice(1)
  const chapters=()=>get('panel').children[2].children.at(-1).children
  assert.equal(books().length,10)
  const arrow=(b,key)=>b.onkeydown({key,preventDefault(){}})
  arrow(books()[0],'ArrowUp')
  assert.equal(document.activeElement,books().at(-1))
  arrow(books().at(-1),'ArrowRight')
  assert.equal(document.activeElement,chapters()[0])
  arrow(chapters()[0],'ArrowLeft')
  assert.equal(document.activeElement,books().at(-1))
  const picker=get('panel').children[1].children[0].children[0]
  picker.value='5';picker.onchange()
  assert.equal(books()[5]['aria-pressed'],'true')
  for(let i=books().length-1;i>=0;i--){
    books()[i].onclick()
    assert.equal(books()[i]['aria-pressed'],'true')
    assert.deepEqual(chapters().map(e=>e.disabled),campaigns[i].chapters.map((_,j)=>j>0))
    chapters()[0].onclick()
    assert.deepEqual(options().map(o=>o.text),['Baby',i?'Normal':'Easy'])
    if(i)get('panel').children.at(-1).children[0].onclick()
  }
  assert.deepEqual(options().map(o=>o.text),['Baby','Easy'])
  assert.equal(options().find(o=>o.selected).text,'Easy')

  // Resume a near-win from another browser with progress on the first campaign.
  const s=create({mission:3,difficulty:BABY})
  s.profile={music:10,fx:10,edge:false,zoom:2,unlocked:2}
  s.players[0].bank[2]=480
  spawn(s,0,'ship',16,22);spawn(s,0,'ship',18,23)
  const loadGame=()=>{
    const panel=get('panel')
    panel.children.find(e=>e.children[1]?.textContent==='Load Game').onclick()
    panel.children[1].children[1].onclick()
  }
  const clickAction=label=>get('panel').children.at(-1).children.find(b=>b.textContent===label).onclick()
  store.set('ironvale.slot0',JSON.stringify({saved:100,game:{result:''}}))
  store.set('ironvale.slot1',JSON.stringify({...JSON.parse(encode(s)),saved:30}))
  clickAction('Back');clickAction('Main Menu')
  const recent=get('panel').children[1].children[1]
  assert.equal(recent.textContent,'Continue')
  assert.match(recent.children[0].textContent,/Blackwater Quay/)
  get('panel').children[1].onclick()
  scheduled(100)
  assert.equal(get('panel').children[0].textContent,'Victory')
  assert.deepEqual(JSON.parse(store.get('ironvale.campaign')),[2,1,0,0,0,0,0,0,0,0])
  clickAction('Next Mission')
  assert.equal(get('panel').children[0].textContent,'The Teeth')
  assert.equal(options().find(o=>o.selected).text,'Baby')
  clickAction('Back')
  assert.deepEqual(chapters().map(e=>e.disabled),[false,false,true])
  clickAction('Main Menu')

  // Completing a finale must end that story without jumping to the next one.
  const last=create({mission:11})
  last.time=TICK
  last.profile={...s.profile,unlocked:[0,0,0,2]}
  last.entities=last.entities.filter(e=>!e.landmark)
  store.set('ironvale.slot1',encode(last))
  loadGame()
  scheduled(200)
  assert.equal(get('panel').children[2].textContent,'The Hollow Crown complete')
  assert.deepEqual(JSON.parse(store.get('ironvale.campaign')),[2,1,0,3,0,0,0,0,0,0])
  assert.ok(!get('panel').children.at(-1).children.some(b=>b.textContent==='Next Mission'))
  clickAction('Main Menu')
  const third=create({mission:31})
  third.time=240*TICK
  store.set('ironvale.slot1',encode(third))
  loadGame()
  scheduled(300)
  assert.equal(get('panel').children[0].textContent,'Victory')
  clickAction('Next Mission')
  assert.equal(get('panel').children[0].textContent,'Return to Highgate')
  clickAction('Back')
  assert.equal(chapters()[3].children[0].textContent,'IV')
  assert.deepEqual(chapters().map(e=>e.disabled),[false,false,false,false])
  books()[4].onclick()
  chapters()[0].onclick()
  assert.equal(get('panel').children[0].textContent,'Cold Forges')
  clickAction('Begin Mission')
  scheduled(400)
  assert.equal(get('overlay').hidden,true)
  assert.equal(store.get('ironvale.lastBook'),'4')
  assert.match(get('status').textContent,/Repair both Forges/)
})
