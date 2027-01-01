import {Raycaster,Vector3} from 'three'

// Centres of the switch faces in millimetres relative to each rotating
// steering assembly. Mahindra uses the right bank. Toyota moves its pad
// to the opposite spoke on the left-hand-drive Land Cruiser.
const banks={
  scorpio:{right:[112,-10,20],up:[130,2,19],ok:[132,-10,24],down:[135,-21,29],star:[112,-31,32]},
  xuv:{right:[110,10,9],up:[135,10,6],ok:[131,-5,15],down:[142,-21,24],star:[114,-20,22]},
  roxx:{right:[99,21,37],up:[135,20,37],ok:[99,2,37],down:[132,-19,37],star:[97,-17,37]},
  hilux:{up:[106,6,11],left:[94,-4,15],ok:[106,-4,17],right:[118,-3,19],down:[106,-15,21],back:[133,4,17]},
  fortuner:{up:[104,32,-5],left:[93,22,1],ok:[104,22,1],right:[115,22,3],down:[104,11,5],back:[130,29,1]},
  lc300:{up:[-116,7,17],left:[-137,-6,24],ok:[-116,-6,24],right:[-94,-6,24],down:[-116,-19,28],back:[-120,16,12]},
  wrangler:{up:[-120,1,6],left:[-134,-14,17],ok:[-116,-11,11],right:[-99,-8,4],down:[-113,-23,15]}
}

export function wheelButton(id,root,camera,rect,x,y){
  if(!rect.width||!rect.height)return
  const p=new Vector3()
  let closest=Math.min(20,Math.max(9,rect.height*.022)),key
  for(const [name,point] of Object.entries(banks[id])){
    p.fromArray(point).multiplyScalar(.001).applyMatrix4(root.matrixWorld).project(camera)
    if(p.z<0||p.z>1)continue
    const px=rect.left+(1+p.x)*rect.width/2,py=rect.top+(1-p.y)*rect.height/2
    const dist=Math.hypot(x-px,y-py)
    if(dist<closest){key=name;closest=dist}
  }
  return key
}

const keyMap={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok',
  NumpadEnter:'ok',Backspace:'back',KeyO:'odo',KeyK:'star'}
const captions={left:'Previous menu',right:'Next menu',up:'Previous page',down:'Next page',ok:'Confirm',back:'Back',odo:'Odometer / Trip',star:'Favourite'}

export function meterControls(canvas,camera,rig,state,showDash,notice,hazards){
  const root=state.id==='roxx'?rig.body.getObjectByName('ROXX steering wheel'):rig.steering
  const screen=rig.body.getObjectByName('Wrangler Off Road Pages')
  const ray=screen&&new Raycaster()
  const dock=document.getElementById('meters')
  const toggle=document.getElementById('meterToggle'),pad=document.getElementById('meterPad')
  const hint=document.getElementById('meterHelp'),buttons=new Map()
  const mahindra=state.family==='mahindra',toyota=state.family==='toyota'
  const layout=mahindra?{right:'Menu',up:'▲',ok:'OK',down:'▼',star:'★'}:
    {left:'◀',up:'▲',ok:'OK',down:'▼',right:'▶',...(toyota?{back:'↩',odo:'ODO'}:{})}
  let available=false,inside=false,open=false,pending
  function explain(){
    const type=state.page
    hint.textContent=state.trip?'Hold OK to reset Trip '+type.toUpperCase():
      type==='layout'?'▲ ▼  Display layout · OK to apply':
      type==='brightness'?'▲ ▼  Brightness · OK to save':
      type==='speed'&&state.family==='jeep'?'OK  ·  km/h or mph':
      type==='speed'&&mahindra&&state.id!=='scorpio'?'Hold OK to toggle dials':
      mahindra?'Menu · ▲ ▼ Pages · Hold ★ to save':
      toyota?'◀ ▶ Menu · ▲ ▼ Pages · Hold ODO to reset trip':'▲ ▼ Menu · ◀ ▶ Pages'
  }
  function send(key,long=false){
    if(key==='hazards')return hazards()
    if(key.startsWith('tab')){
      state.offRoadPage=Number(key[3]);state.revision++
      return
    }
    const message=state.press(key,long)
    if(message)notice(message)
    explain()
  }
  function cancel(){
    state.hold=0
    if(pending)buttons.get(pending.key)?.classList.remove('pressed')
    pending=null
  }
  function begin(key,token,pointer){
    if(pending||!inside||!available)return
    pending={key,token,start:performance.now(),pointer,done:false}
    buttons.get(key)?.classList.add('pressed')
  }
  function advance(now){
    if(!pending||pending.done)return
    const menu=pending.key==='right'&&mahindra&&state.id!=='scorpio'
    if(!menu&&!['ok','odo','star'].includes(pending.key))return
    state.hold=Math.max(0,Math.min(1,(now-pending.start)/state.holdTime))
    if(state.hold>=1){
      pending.done=true;state.hold=0
      send(pending.key,true)
    }
  }
  function end(token){
    if(!pending||pending.token!==token)return
    advance(performance.now())
    const {key,done}=pending
    cancel()
    if(!done)send(key)
  }
  function expand(value){
    cancel()
    open=value
    pad.hidden=hint.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
    toggle.textContent=open?'×  Close':'I  ·  Instruments'
    if(open)explain()
  }
  function change(){
    if(!available)return
    if(!inside)showDash()
    expand(!open)
  }
  for(const [key,label] of Object.entries(layout)){
    const button=document.createElement('button')
    button.textContent=label;button.dataset.meter=key
    let description=captions[key]
    if(state.family==='jeep')description=({left:'Previous page',right:'Next page',up:'Previous menu',down:'Next menu'})[key]||description
    button.title=description;button.setAttribute('aria-label',description)
    button.onpointerdown=e=>{
      if(e.button!==0)return
      button.setPointerCapture(e.pointerId);begin(key,e.pointerId)
    }
    button.onpointerup=e=>end(e.pointerId)
    button.onlostpointercapture=e=>{if(pending?.token===e.pointerId)cancel()}
    button.onclick=e=>{if(e.detail===0)send(key)}
    buttons.set(key,button);pad.appendChild(button)
  }
  toggle.onclick=change
  // Only take the arrows while the controls are expanded. WASD keeps
  // driving and Esc returns the arrows to steering before pausing.
  addEventListener('keydown',e=>{
    if(!available||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('dialog,input,textarea'))return
    if(e.code==='KeyI'||(open&&e.code==='Escape')){
      if(!e.repeat)change()
    }else if(open&&keyMap[e.code]){
      const key=keyMap[e.code]
      if(key==='odo'&&!toyota||key==='star'&&!mahindra)return
      if(!e.repeat)begin(key,e.code)
    }else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  addEventListener('keyup',e=>end(e.code))
  addEventListener('blur',cancel)
  function hit(e){
    if(!inside||!available)return
    const rect=canvas.getBoundingClientRect()
    const button=wheelButton(state.id,root,camera,rect,e.clientX,e.clientY)
    if(button||!screen)return button
    const tab=offRoadButton(ray,screen,camera,rect,e.clientX,e.clientY)
    if(tab)return tab
    const p=new Vector3(.001,1.139,-.031).applyMatrix4(rig.body.matrixWorld).project(camera)
    if(p.z>0&&p.z<1&&Math.hypot(rect.left+(p.x+1)*rect.width/2-e.clientX,
      rect.top+(1-p.y)*rect.height/2-e.clientY)<12)return 'hazards'
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    const key=hit(e)
    if(key)begin(key,e.pointerId,[e.clientX,e.clientY])
  })
  canvas.addEventListener('pointermove',e=>{
    if(pending?.pointer&&Math.hypot(e.clientX-pending.pointer[0],e.clientY-pending.pointer[1])>6)cancel()
    canvas.style.cursor=hit(e)?'pointer':''
  })
  canvas.addEventListener('pointerup',e=>end(e.pointerId))
  canvas.addEventListener('lostpointercapture',e=>{if(pending?.token===e.pointerId)cancel()})
  return {
    view(mode,enabled){
      cancel()
      available=enabled;inside=mode===4||mode===6
      dock.hidden=!inside||!enabled
      document.body.classList.toggle('meterView',!dock.hidden&&mode===6)
      if(dock.hidden){expand(false);canvas.style.cursor=''}
    },
    advance
  }
}

export function offRoadButton(ray,screen,camera,rect,x,y){
  // WebGL's cascaded shadows put the truck on layer 1. Cast against
  // the screen's own layer, whichever renderer created the scene.
  ray.layers.mask=screen.layers.mask
  ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera)
  const uv=ray.intersectObject(screen,false)[0]?.uv
  if(uv&&uv.x*720>=65&&uv.x*720<=215){
    const i=Math.floor(((1-uv.y)*288-81)/39)
    if(i>=0&&i<3)return 'tab'+i
  }
}
