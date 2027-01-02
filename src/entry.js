import {mapsFor,trails,vehicles} from './catalog.js'
import {createPicker} from './picker.js'

const $=id=>document.getElementById(id)
const entry=$('entry')
const modes=[...entry.querySelectorAll('[data-mode]')]
$('fleetSize').textContent=vehicles.length+' vehicles'
$('mapTotal').textContent=trails.length+' maps'
const params=new URLSearchParams(location.search)
// Leave the garage and its thumbnails unloaded until the first selection.
let picker,highlighted
function preview(button){
  if(highlighted===button)return
  highlighted=button
  entry.dataset.preview=button.dataset.mode
  for(const choice of modes)choice.setAttribute('aria-current',choice===button)
}
function enter(button){
  preview(button)
  const mode=button.dataset.mode,offroad=mode==='offroad'
  const start=mapsFor(mode).find(t=>t.id===(offroad?'ford':'mesa'))
  picker??=createPicker()
  picker.open(start,vehicles.find(v=>v.id===(offroad?'wrangler':'hilux')),
    params.get('time')??(offroad?'night':'sunset'),params.get('weather')==='rain')
}
for(const button of modes){
  button.querySelector('.mapCount').textContent=String(mapsFor(button.dataset.mode).length).padStart(2,'0')+' maps'
  button.onpointerenter=event=>{
    if(event.pointerType==='touch'||$('selection').open)return
    if(entry.contains(document.activeElement))button.focus({preventScroll:true})
    preview(button)
  }
  button.onfocus=()=>preview(button)
  button.onclick=()=>enter(button)
}
document.addEventListener('keydown',event=>{
  if($('selection').open||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey)return
  const step={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[event.key]
  if(step){
    event.preventDefault()
    const next=modes[(modes.indexOf(highlighted)+step+modes.length)%modes.length]
    next.focus()
    preview(next)
  }else if((event.key==='Enter'||event.key===' ')&&!entry.contains(document.activeElement)){
    // Accept the starting selection before the player has tabbed or moved.
    // Once focused, the buttons handle Enter and Space natively.
    event.preventDefault()
    if(!event.repeat){
      highlighted.focus()
      highlighted.click()
    }
  }
})
const requested=modes.find(button=>button.dataset.mode===params.get('mode'))
preview(requested??modes[0])
entry.hidden=false
if(requested)enter(requested)
