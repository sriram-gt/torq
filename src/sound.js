import {vehicle} from './catalog.js'
import {stream,centre,halfWidth,current} from './expedition.js'
// All sources run in the Web Audio graph. The game loop only sets targets.
const unit=x=>Math.min(1,Math.max(0,x))
const surface={
  // Tire noise centre frequency and relative level
  dirt:[490,.72], gravel:[950,1], sand:[315,.60], rock:[670,.82], snow:[275,.69], ice:[1710,.38]
}
// Synthesised firing pulses per two crank revolutions, pulse unevenness,
// exhaust cutoff and induction resonance. These are listening presets.
const voices={
  kestrel:[8,.024,225,158],gannet:[6,.033,192,137],viper:[8,.046,342,197],
  scorpio:[4,.024,231,148],roxx:[4,.033,262,156],xuv:[4,.013,297,181],
  lc300:[6,.019,188,124],fortuner:[4,.027,224,141],hilux:[4,.038,205,132],
  wrangler:[6,.031,316,172],willys:[4,.064,357,208],jay:[4,.052,319,191],
  buggy:[6,.058,392,231],polaris:[2,.095,521,309]
}
const [cylinders,uneven,cutoff,resonance]=voices[vehicle.id]
function build(ctx){
  const master=ctx.createGain()
  master.gain.value=0
  master.connect(ctx.destination)
  function layer(source,type,hz,q){
    const filter=ctx.createBiquadFilter(),amp=ctx.createGain()
    filter.type=type;filter.frequency.value=hz;filter.Q.value=q
    amp.gain.value=0
    source.connect(filter);filter.connect(amp);amp.connect(master)
    return {hz:filter.frequency,gain:amp.gain}
  }

  // Uneven firing strength leaves low harmonics under the firing order.
  const real=new Float32Array(65),imag=new Float32Array(65)
  const pulses=[1,.53,.86,.60,.49,.95,.62,.91]
  for(let k=2;k<real.length;k++){
    for(let i=0;i<cylinders;i++){
      const phase=2*Math.PI*k*(i+uneven*(i%3))/cylinders
      const strength=pulses[i]/(1+.005*k*k)
      real[k]+=strength*Math.cos(phase)
      imag[k]+=strength*Math.sin(phase)
    }
  }
  const motor=ctx.createOscillator()
  motor.setPeriodicWave(ctx.createPeriodicWave(real,imag))
  motor.frequency.value=820/120
  const exhaust=layer(motor,'lowpass',245,-1)
  motor.start()

  // Share one short stereo loop across the combustion, tire and impact bands.
  const buffer=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.7),ctx.sampleRate)
  for(let c=0;c<2;c++){
    const data=buffer.getChannelData(c)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  const noise=ctx.createBufferSource()
  noise.buffer=buffer;noise.loop=true
  const intake=ctx.createGain()
  intake.gain.value=1
  motor.connect(intake.gain)
  noise.connect(intake)
  const combustion=layer(intake,'bandpass',160,1.4)
  const road=layer(noise,'bandpass',490,.85)
  const scrub=layer(noise,'bandpass',1350,1.5)
  const rain=layer(noise,'bandpass',3800,.57)
  const rapids=stream?layer(noise,'bandpass',910,.4):null
  const splatter=layer(noise,'lowpass',510,.78)
  const thump=layer(noise,'bandpass',95,1.1)
  const winch=layer(noise,'bandpass',680,5)
  noise.start()
  return {master:master.gain,rpm:motor.frequency,exhaust,combustion,road,scrub,thump,rain,rapids,splatter,winch}
}

export function makeSound(onState=()=>{}){
  let ctx,mix,enabled=true,audible=false,paused=false,sleepTimer
  let lastContacts,lastSpeed,lastPeak,lastRange,lastLock,impact=0
  // Create the graph during loading. The first simulation frame fades in
  // the idle RPM even if the player never touches a driving control.
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
  try{
    ctx=new Audio()
    mix=build(ctx)
  }catch{
    ctx?.close()
    onState('unavailable')
    return {toggle:()=>false,pause(){},update(){}}
  }
  const active=()=>enabled&&!paused&&!document.hidden
  function report(){
    const waiting=active()&&ctx.state!=='running'
    onState(!enabled?'muted':waiting?'waiting':'on')
  }
  function wake(){
    clearTimeout(sleepTimer)
    if(ctx.state!=='running')ctx.resume().catch(report)
  }
  function sync(){
    if(active())wake()
    else{
      audible=false;lastContacts=null;impact=0
      mix.master.setTargetAtTime(0,ctx.currentTime,.012)
      // Let the fade finish before handing back the audio hardware.
      clearTimeout(sleepTimer)
      sleepTimer=setTimeout(()=>{if(!active())ctx.suspend().catch(()=>{})},150)
    }
    report()
  }
  function pause(value){
    if(paused===value)return
    paused=value
    sync()
  }
  function toggle(){
    // If the browser blocked playback, the first click should start it.
    if(active()&&ctx.state!=='running'){wake();return true}
    enabled=!enabled
    sync()
    return enabled
  }
  // Tabs with autoplay restrictions can resume on any permitted gesture.
  // Leave the speaker and M to toggle() so a single press never toggles twice.
  function unlock(e){
    if(!active()||ctx.state==='running'||e.code==='KeyM'||e.target?.closest?.('#audio'))return
    wake()
  }
  ctx.addEventListener('statechange',report)
  document.addEventListener('visibilitychange',sync)
  for(const event of ['pointerdown','keydown','touchend'])addEventListener(event,unlock,true)
  sync()
  function update(car,input,dt,mode){
    if(!active()||ctx.state!=='running')return
    const now=ctx.currentTime
    if(!audible){
      audible=true
      mix.master.setTargetAtTime(.68,now,.04)
    }
    const hood=mode===2,cabin=mode===4&&!vehicle.open
    const damp=cabin?.56:1
    const speed=Math.hypot(car.speed,car.slide),travel=unit(speed/19)
    const revs=unit((car.rpm-820)/3780)
    const load=input.brake?0:unit(car.engineLoad??0)
    const flutter=Math.sin(15*now)*.007+Math.sin(27*now)*.004
    mix.rpm.setTargetAtTime(car.rpm/120*vehicle.pitch*(1+flutter*(1-revs)),now,.023)
    mix.exhaust.hz.setTargetAtTime((cutoff+435*revs+310*load)*damp,now,.07)
    mix.exhaust.gain.setTargetAtTime((.102+.086*load+.025*revs)*(hood?.84:damp),now,.05)
    mix.combustion.hz.setTargetAtTime(resonance+275*revs+load*90,now,.043)
    mix.combustion.gain.setTargetAtTime((.14+.29*load)*(hood?1.35:1),now,.05)

    let contact=0,hz=0,level=0,slip=0,peak=0
    for(const w of car.contacts){
      if(!w.grounded)continue
      const weight=unit(w.load/5900)*.25
      const material=surface[w.surface]
      contact+=weight
      hz+=weight*material[0]
      level+=weight*material[1]
      slip+=weight*unit((w.slip-.06)*2.8)
      peak=Math.max(peak,(w.load-9900)/14500,(w.velocity-car.vertical-1.4)/4)
    }
    const dampness=car.contacts.reduce((n,w)=>n+w.wet*.25,0)
    const mud=car.contacts.reduce((n,w)=>n+w.mud*.25,0)
    const reeling=car.line?.rate||0
    mix.winch.gain.setTargetAtTime(reeling?.19+.15*unit(car.line.load/26000):0,now,.045)
    mix.winch.hz.setTargetAtTime(330+reeling*294,now,.042)
    mix.rain.gain.setTargetAtTime(car.weather.rain*(cabin?.037:.079),now,.12)
    mix.splatter.gain.setTargetAtTime((.21*dampness+.34*mud)*Math.sqrt(travel),now,.065)
    mix.splatter.hz.setTargetAtTime(1210-800*mud,now,.06)
    if(mix.rapids){
      const distance=Math.max(0,Math.abs(centre(car.s)-car.x)-halfWidth(car.s))
      const ford=car.contacts.reduce((q,w)=>q+unit(w.depth*5)*.25,0)
      const eddy=(.88+.12*Math.sin(3*now+.78*Math.sin(1.49*now)))*(.56+.45*current(car.s))
      mix.rapids.gain.setTargetAtTime(damp*(.052*eddy/(1+distance*.38)+ford*.174*unit(speed/8)),now,.08)
      mix.rapids.hz.setTargetAtTime(692*eddy+ford*95*Math.min(speed,16),now,.11)
    }
    const tone=contact?hz/contact:490
    const scrape=unit(car.skid/16000)*unit(speed/4)
    mix.road.hz.setTargetAtTime(tone*(.72+.65*travel),now,.08)
    mix.road.gain.setTargetAtTime(.29*damp*level*(1-.6*dampness)*Math.sqrt(travel),now,.05)
    mix.scrub.hz.setTargetAtTime(580+tone+440*travel,now,.045)
    mix.scrub.gain.setTargetAtTime(.33*damp*unit(slip+scrape),now,.035)

    // Trigger on rising suspension loads, hard decelerations and transfer
    // case changes. Replaced contacts mark a recovery, not a collision.
    impact*=Math.exp(-dt*15)
    if(lastContacts===car.contacts){
      const hit=(lastSpeed-speed-13*dt)/6
      const clunk=car.range!==lastRange||car.locked!==lastLock
      impact=Math.max(impact,unit(peak-lastPeak),unit(hit),clunk?.36:0)
    }else impact=0
    lastContacts=car.contacts;lastSpeed=speed;lastPeak=peak
    lastRange=car.range;lastLock=car.locked
    mix.thump.gain.setTargetAtTime(1.85*impact,now,.009)
    mix.thump.hz.setTargetAtTime(85+90*impact,now,.012)
  }
  return {toggle,pause,update}
}
