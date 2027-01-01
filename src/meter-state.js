// Each group is a main menu with one or more vertical pages. Jeep uses
// up/down for main menus and left/right for the pages within each one.
const mahindra=[
  ['Drive Info','a','b','clock'],['Fuel Info','fuel','economy'],
  ['Vehicle Info','drive','tilt'],['Digital Speed','speed'],['Navigation','nav']
]
const toyota=[
  ['Drive info','speed','economy','fuel'],['Vehicle info','drive','tilt','temperature'],
  ['Trip information','a','b'],['Settings','brightness']
]
const jeep=[
  ['Speedometer','speed'],['Vehicle Info','temperature','fuel'],
  ['Off Road','drive','tilt'],['Fuel Economy','economy'],['Trip Info','a','b']
]
const digital=[...mahindra,['Display Layout','layout']]
export const layouts=['Normal','Information','Minimal']
const capacities={scorpio:57,xuv:60,roxx:57,lc300:110,fortuner:80,hilux:80,wrangler:66}
const fresh=()=>({km:0,seconds:0,litres:0})
function readTrip(data){
  const trip=fresh()
  for(const k of Object.keys(trip))if(Number.isFinite(data?.[k])&&data[k]>=0)trip[k]=data[k]
  return trip
}

export function meterFamily(id){
  if(id==='wrangler')return 'jeep'
  if(['scorpio','roxx','xuv'].includes(id))return 'mahindra'
  if(['lc300','fortuner','hilux'].includes(id))return 'toyota'
}

export class MeterState{
  constructor(id,storage){
    this.id=id
    this.family=meterFamily(id)
    this.groups={mahindra,toyota,jeep}[this.family]
    if(id==='xuv'||id==='roxx')this.groups=digital
    this.key='torq.meters.1.'+id
    this.storage=storage
    let data
    try{data=JSON.parse(storage?.getItem(this.key)||'{}')}catch{}
    this.odo=readTrip(data?.odo)
    this.a=readTrip(data?.a)
    this.b=readTrip(data?.b)
    this.brightness=[.5,.65,.8,1].includes(data?.brightness)?data.brightness:1
    this.favourite=this.groups.some(g=>g.indexOf(data?.favourite)>0)?data.favourite:'speed'
    this.layout=layouts.includes(data?.layout)?data.layout:'Normal'
    this.highlight=layouts.indexOf(this.layout)
    this.previous='a'
    this.offRoadPage=2
    this.menu=0;this.index=0;this.counter=0
    this.imperial=false;this.minimal=false
    this.revision=0;this.hold=0;this.dirty=false
    // Virtual gauges only. A new drive starts with a warm engine and fuel.
    this.capacity=capacities[id]
    this.remaining=this.capacity*.82
    this.coolant=71
    this.rate=0
  }
  get title(){return this.groups[this.menu][0]}
  get page(){return this.groups[this.menu][this.index+1]}
  get trip(){return this.page==='a'||this.page==='b'?this[this.page]:null}
  get holdTime(){return this.family==='jeep'?2000:1500}
  get counterLabel(){return ['ODO','TRIP A','TRIP B'][this.counter]}
  get counterValue(){return [this.odo.km.toFixed(0),this.a.km.toFixed(1),this.b.km.toFixed(1)][this.counter]}
  save(){
    if(!this.dirty)return
    this.dirty=false
    const {odo,a,b,favourite,brightness,layout}=this
    try{this.storage?.setItem(this.key,JSON.stringify({odo,a,b,favourite,brightness,layout}))}catch{}
  }
  // Integrate absolute distance in the physics loop. Recovery, practice
  // starts and jumping to a checkpoint never add miles to the odometer.
  step(car,dt){
    const load=Math.min(1,Math.abs(car.engineLoad||0))
    const speed=Math.hypot(car.speed,car.slide)
    const km=speed*dt/1000
    const rate=(.74+load*(2.5+car.rpm*.004))*(this.id==='lc300'?1.28:1)
    this.rate+=(rate-this.rate)*(1-Math.exp(-dt*2.5))
    this.coolant+=(87+load*12-Math.min(5,speed*.25)-this.coolant)*(1-Math.exp(-dt/51))
    if(!car.running)return
    const litres=rate*dt/3600
    this.remaining=Math.max(0,this.remaining-litres)
    accumulate(this.odo,km,dt,litres)
    accumulate(this.a,km,dt,litres)
    accumulate(this.b,km,dt,litres)
    this.dirty=true
  }
  select(page){
    for(const [i,group] of this.groups.entries()){
      const at=group.indexOf(page)
      if(at>0){this.menu=i;this.index=at-1;return}
    }
  }
  press(key,long=false){
    const group=this.groups[this.menu],n=group.length-1
    const horizontal=key==='left'||key==='right'
    const delta=key==='left'||key==='up'?-1:1
    const mahindra=this.family==='mahindra'
    let message
    const before=this.page
    if(long&&key==='right'&&this.groups===digital){
      this.select('layout')
    }else if(horizontal||key==='up'||key==='down'){
      if(horizontal===(this.family!=='jeep')){
        this.menu=(this.menu+this.groups.length+delta)%this.groups.length
        this.index=0
      }else if(this.page==='layout'){
        this.highlight=(this.highlight+delta+layouts.length)%layouts.length
      }else if(this.page==='brightness'){
        const levels=[.5,.65,.8,1]
        this.brightness=levels[(levels.indexOf(this.brightness)-delta+4)%4]
        this.dirty=true
      }else this.index=(this.index+n+delta)%n
    }else if(key==='back'){
      if(this.page==='layout')this.select(this.previous)
      else if(this.index)this.index=0
      else this.menu=0
    }else if(key==='star'&&mahindra){
      if(long){this.favourite=this.page;this.dirty=true;message='Favourite saved'}
      else this.select(this.favourite)
    }else if(key==='odo'&&this.family==='toyota'){
      if(long&&this.counter){
        this[this.counter===1?'a':'b']=fresh();this.dirty=true
        message=this.counterLabel+' reset'
      }else if(!long)this.counter=(this.counter+1)%3
    }else if(key==='ok'){
      if(this.page==='layout'){
        this.layout=layouts[this.highlight];this.select(this.previous);this.dirty=true
      }else if(long&&this.trip){
        message='Trip '+this.page.toUpperCase()+' reset'
        this[this.page]=fresh();this.dirty=true
      }else if(this.page==='speed'&&mahindra&&long&&this.id!=='scorpio'){
        this.minimal=!this.minimal
      }else if(!long&&this.family==='jeep'&&this.page==='speed'){
        this.imperial=!this.imperial
      }else if(!long&&this.page==='brightness'){
        this.select('speed')
      }else if(!long&&this.trip)message='Hold OK to reset Trip '+this.page.toUpperCase()
    }
    if(this.page==='layout'&&before!=='layout'){
      this.previous=before;this.highlight=layouts.indexOf(this.layout)
    }
    if(this.page!=='speed')this.minimal=false
    this.revision++
    if(this.dirty)this.save()
    return message
  }
}

function accumulate(trip,km,dt,litres){
  trip.km+=km;trip.seconds+=dt;trip.litres+=litres
}

export function meterReading(car,state,night,brake){
  const speed=Math.hypot(car.speed,car.slide)*3.6
  const gear=car.gear<0?'R':car.gear?'D'+car.gear:car.parked?'P':'N'
  const volts=12.6+1.6*Math.min(1,car.rpm/1150)-night*.25-(car.hazardLit?.12:0)
  return {state,speed,rpm:car.rpm,gear,range:car.range,night,brake,flash:car.hazardLit,volts,
    locked:car.locked,line:car.line,pitch:car.pitch,roll:car.roll,steer:car.steer,
    fuel:state.remaining/state.capacity,temp:Math.min(1,Math.max(0,(state.coolant-50)/80)),
    slip:car.contacts.some(w=>w.grounded&&w.slip>.36)&&speed>2}
}
