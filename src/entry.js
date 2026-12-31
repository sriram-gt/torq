import {mapsFor,vehicles} from './catalog.js'
import {createPicker} from './picker.js'

const $=id=>document.getElementById(id)
$('emblem').innerHTML=$('brand').innerHTML
$('fleetSize').textContent=vehicles.length+' vehicles'
$('entry').hidden=false
const params=new URLSearchParams(location.search)
const picker=createPicker()
function enter(mode){
  const start=mapsFor(mode)[0]
  if(!start)return
  picker.open(start,mode==='offroad'?vehicles.find(v=>v.id==='wrangler'):vehicles[0],
    params.get('time')==='night',params.get('weather')==='rain')
}
for(const button of document.querySelectorAll('[data-mode]')){
  const mode=button.dataset.mode
  button.querySelector('.mapCount').textContent=String(mapsFor(mode).length).padStart(2,'0')+' maps'
  button.onclick=()=>enter(mode)
}
if(params.has('mode'))enter(params.get('mode'))
