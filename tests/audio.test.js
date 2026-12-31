import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSound} from '../src/sound.js'
import {Car} from '../src/sim.js'

// Small Web Audio stand-in records gain changes without requiring an output device.
function param(){return {value:0,setTargetAtTime(value){this.value=value}}}
function fixture(blocked){
  let context,state
  const page=new EventTarget()
  globalThis.document=page
  globalThis.addEventListener=page.addEventListener.bind(page)
  globalThis.AudioContext=class extends EventTarget{
    state='suspended'
    currentTime=0
    sampleRate=120
    attempts=0
    constructor(){super();context=this}
    async resume(){
      this.attempts++
      if(blocked)return
      this.state='running'
      this.dispatchEvent(new Event('statechange'))
    }
    async suspend(){this.state='suspended'}
    createBuffer(){return {getChannelData:()=>new Float32Array(16)}}
    createPeriodicWave(){}
    createOscillator(){return {connect(){},start(){},frequency:param(),setPeriodicWave(){}}}
    createBufferSource(){return this.createOscillator()}
    createBiquadFilter(){return {frequency:param(),Q:param(),connect(){}}}
    createGain(){
      const gain=param()
      this.master??=gain
      return {gain,connect(){}}
    }
  }
  const sound=makeSound(next=>state=next),car=new Car()
  return {context,page,sound,state:()=>state,allow:()=>blocked=false,
    frame:()=>sound.update(car,{},1/60,0)}
}

test('Engine idles before any gesture, fades on pause and respects mute across visibility changes',()=>{
  const {context,page,sound,state,frame}=fixture(false)
  assert.equal(context.attempts,1)
  frame()
  assert.equal(state(),'on')
  assert.ok(context.master.value>0)
  sound.pause(true)
  assert.equal(context.master.value,0)
  sound.pause(false);frame()
  assert.ok(context.master.value>0)
  sound.toggle()
  page.hidden=true;page.dispatchEvent(new Event('visibilitychange'))
  page.hidden=false;page.dispatchEvent(new Event('visibilitychange'))
  page.dispatchEvent(new Event('pointerdown'))
  frame()
  assert.equal(state(),'muted')
  assert.equal(context.master.value,0)
  sound.toggle();frame()
  assert.ok(context.master.value>0)
})

test('A blocked tab retries once on the speaker button or a non-driving gesture',()=>{
  for(const action of ['speaker','pointerdown']){
    const {context,page,sound,state,frame,allow}=fixture(true)
    for(let i=0;i<120;i++)frame()
    assert.equal(context.attempts,1)
    assert.equal(state(),'waiting')
    assert.equal(context.master.value,0)
    allow()
    if(action==='speaker')sound.toggle()
    else page.dispatchEvent(new Event(action))
    frame()
    assert.equal(context.attempts,2)
    assert.equal(state(),'on')
    assert.ok(context.master.value>0)
  }
})
