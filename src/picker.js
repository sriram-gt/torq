import {vehicles,trails,isWinter} from './catalog.js'
const $=id=>document.getElementById(id)
const pressed=(id,value)=>$(id).setAttribute('aria-pressed',value)
const active=id=>$(id).getAttribute('aria-pressed')==='true'
export const periods=['day','sunset','night']
export const periodFor=value=>periods.includes(value)?value:'day'
export function rainButton(id,on){
  pressed(id,on)
  $(id).textContent=on?'Rain · On':'Rain · Off'
}

// The entry page and garage share one chooser. Request just the selected
// photo, leaving 3D model loading and rendering until the drive starts.
export function createPicker(running=()=>false,configure=()=>{}){
  const dialog=$('selection')
  const photo=$('pairPhoto')
  function preview(){
    const vehicle=$('vehicles').dataset.id,trail=$('trails').dataset.id
    const url='./assets/garage/'+trail+'-'+vehicle+'.webp'
    if(photo.getAttribute('src')!==url)photo.setAttribute('src',url)
  }
  // A missing photo should never prevent selecting a route or starting a drive.
  photo.onerror=()=>{
    if(photo.getAttribute('src')?.endsWith('.webp'))photo.setAttribute('src','./assets/'+$('vehicles').dataset.id+'.jpg')
  }
  function group(id,items,key,tabs){
    const parent=$(id),choices=new Map()
    const buttons=items.map(item=>{
      const button=document.createElement('button')
      const caption=document.createElement('span')
      const detail=document.createElement('em')
      caption.textContent=item.name
      detail.textContent=item.type
      if(item.gates)button.dataset.gates=(item.km?item.km+' KM  ·  ':'')+item.gates.length+' GATES'
      button.title=item.name+' · '+item.type
      button.append(caption,detail)
      if(item.gates)button.style.backgroundImage='linear-gradient(90deg,#090b10e8, #090b1060 70%, #090b10c9),url(./assets/'+item.id+'.jpg)'
      button.onclick=()=>select(item)
      parent.appendChild(button)
      return button
    })
    function select(item){
      if(!item.gates){
        $('selectedCar').textContent=item.name
        $('setup').textContent=item.setup.mass.toLocaleString('en-US')+' kg · '+item.setup.character+' · '+item.setup.section+' mm tyres'
      }
      choices.set(item[key],item)
      parent.dataset.id=item.id
      if(item.gates){
        $('selectedMap').textContent=item.name
        $('rainChoice').hidden=isWinter(item)
        $('pickerTitle').textContent=item.mode==='offroad'?'Offroad':'Trails'
        $('driveNote').textContent=item.name+' · '+item.gates.length+' gates'+(running()?' · Resets drive':'')
      }
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',items[i]===item))
      if(dialog.open)preview()
    }
    function show(item){
      const category=item[key]
      for(const [name,button] of tabs)button.setAttribute('aria-pressed',category===name)
      buttons.forEach((b,i)=>b.hidden=items[i][key]!==category)
      parent.dataset.count=buttons.filter(b=>!b.hidden).length
      select(item)
    }
    for(const [name,button] of tabs)button.onclick=()=>show(choices.get(name)??items.find(i=>i[key]===name))
    parent.onkeydown=event=>{
      const step={ArrowUp:-1,ArrowDown:1}[event.key]
      if(!step)return
      const visible=buttons.filter(b=>!b.hidden)
      const next=visible[(visible.indexOf(event.target)+step+visible.length)%visible.length]
      event.preventDefault()
      next.focus()
      next.click()
    }
    return show
  }
  const fleetTabs=[...new Set(vehicles.map(v=>v.series))].map(series=>{
    const b=document.createElement('button')
    b.textContent=series
    $('fleetTabs').append(b)
    return [series,b]
  })
  const chooseVehicle=group('vehicles',vehicles,'series',fleetTabs)
  const chooseMap=group('trails',trails,'mode',[['trails',$('classic')],['offroad',$('trials')]])
  function period(time){
    for(const id of periods)pressed(id,id===time)
  }
  for(const id of periods)$(id).onclick=()=>period(id)
  $('rainChoice').onclick=()=>rainButton('rainChoice',!active('rainChoice'))
  $('cancelDrive').onclick=()=>dialog.close()
  $('startDrive').onclick=()=>{
    const trail=trails.find(t=>t.id===$('trails').dataset.id)
    const options=new URLSearchParams({mode:trail.mode,vehicle:$('vehicles').dataset.id,trail:trail.id,
      time:periods.find(active)})
    const params=new URLSearchParams(location.search)
    for(const key of ['quality','renderer','blur'])if(params.has(key))options.set(key,params.get(key))
    if(!isWinter(trail)&&active('rainChoice'))options.set('weather','rain')
    configure(options)
    location.search=options.toString()
  }
  return {open(trail,vehicle,time,rain){
    chooseVehicle(vehicle);chooseMap(trail);period(periodFor(time));rainButton('rainChoice',rain)
    preview()
    dialog.showModal()
    dialog.scrollTop=0
    $('picks').scrollTop=0
    for(const id of ['vehicles','trails']){
      const list=$(id),active=list.querySelector?.('[aria-pressed=true]')
      if(active)list.scrollTop=active.offsetTop>list.clientHeight-active.offsetHeight?active.offsetTop:0
    }
  }}
}
