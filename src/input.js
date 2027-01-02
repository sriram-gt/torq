// Standard gamepad layout. Start has priority over simultaneous presses.
const buttons=[[9,'pause'],[3,'recover'],[2,'lock'],[4,'range'],[5,'camera']]
function deadzone(value,zone){
  if(!value||Math.abs(value)<=zone)return 0
  return Math.sign(value)*Math.min(1,(Math.abs(value)-zone)/(1-zone))
}
let gamepadBlocked=false
function gamepad(){
  if(gamepadBlocked)return
  // A permissions policy can block polling even when the API is present.
  try{
    const pads=globalThis.navigator?.getGamepads?.()
    if(pads)for(const p of pads)if(p?.mapping==='standard'&&p.connected!==false)return p
  }catch(error){
    if(error.name==='SecurityError')gamepadBlocked=true
  }
}

// Device-specific events live here. The solver receives signed axes and a brake.
export function controls(canvas,actions){
  const keys=new Set()
  const touches=new Set()
  const held=(a,b=a)=>keys.has(a)||keys.has(b)||touches.has(a)
  const state={turn:0,gas:0,brake:false}
  const bindings={KeyJ:'hazards',KeyH:'bearing',KeyT:'rain',KeyV:'cabin',KeyQ:'unhook',KeyB:'cycleAnchor',KeyU:'inspect',KeyN:'time',KeyR:'recover',KeyM:'sound',KeyC:'camera',KeyP:'pause',Escape:'pause',KeyL:'range',KeyX:'lock'}
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(document.querySelector?.('dialog[open]'))return
    if(e.code==='Space'&&e.target?.closest?.('#menu, #inspection'))return
    if(e.code==='KeyG'&&!e.repeat)return actions.garage()
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyY')return actions.fog()
    if(/^Digit[123]$/.test(e.code))return actions.range(['2H','4H','4L'][Number(e.code.at(-1))-1])
    if(e.code==='KeyF')actions.winch()
    if(bindings[e.code])actions[bindings[e.code]](e)
    else keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  let dragging=null,vertical=0,looking=false,focused=true
  canvas.onpointerdown=e=>{
    dragging=e.clientX
    vertical=e.clientY
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(dragging===null)return
    actions.drag(e.clientX-dragging,e.clientY-vertical)
    dragging=e.clientX
    vertical=e.clientY
  }
  canvas.onlostpointercapture=()=>{dragging=null;if(!looking)actions.release()}
  for(const button of document.querySelectorAll('[data-code]')){
    const key=button.dataset.code
    button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);touches.add(key);if(key==='KeyF')actions.winch()}
    button.onlostpointercapture=()=>touches.delete(key)
  }
  let index=-1,previous=0,lastTime=0
  // Retain the button latch if an action clears the controls mid-press.
  function clear(){
    keys.clear();touches.clear()
    dragging=null;looking=false;actions.release()
    state.turn=state.gas=0;state.brake=false;delete state.reel
  }
  function disconnect(){
    index=-1
    if(looking&&dragging===null)actions.release()
    looking=false
  }
  addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===index)disconnect()})
  addEventListener('blur',()=>{focused=false;clear();disconnect()})
  addEventListener('focus',()=>{focused=true})
  function read(){
    state.turn=+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
    state.gas=+held('KeyW','ArrowUp')-held('KeyS','ArrowDown')
    state.brake=held('Space')
    if(held('KeyF')||held('KeyE'))state.reel=true
    else if(state.reel)delete state.reel
    const pad=focused&&!document.hidden&&gamepad()
    if(!pad){
      if(index!==-1)disconnect()
      return state
    }
    const b=pad.buttons
    let down=0
    for(const [i] of buttons)if(b[i]?.pressed)down|=1<<i
    const now=performance.now()
    if(index!==pad.index){
      // Connecting or returning to this tab with a button held is not a press.
      index=pad.index;previous=down;lastTime=now
    }
    const pressed=down&~previous
    previous=down
    const dt=Math.min(.08,(now-lastTime)/1000)
    lastTime=now
    if(pressed)for(const [i,name] of buttons)if(pressed&(1<<i)){
      actions[name]()
      if(name==='pause'||name==='recover')return state
    }
    const horizontal=(b[15]?.pressed?1:0)-(b[14]?.pressed?1:0)
    const vertical=(b[12]?.pressed?1:0)-(b[13]?.pressed?1:0)
    state.turn||=horizontal||deadzone(pad.axes[0],.15)
    state.gas||=vertical||deadzone(b[7]?.value,.05)-deadzone(b[6]?.value,.05)
    state.brake||=!!b[0]?.pressed
    const look=deadzone(pad.axes[2],.18)
    if(look&&dragging===null)actions.drag(look*dt*345)
    else if(looking&&dragging===null)actions.release()
    looking=!!look
    return state
  }
  return {read,clear}
}
