import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {mapsFor,vehicles} from '../src/catalog.js'

// Exercise the real picker and URL builder without creating a renderer.
async function menu(t,search=''){
  const elements={},handlers={}
  function element(){
    const attributes={}
    return {dataset:{},style:{},children:[],
      append(){},appendChild(child){this.children.push(child)},
      setAttribute(key,value){attributes[key]=String(value)},
      getAttribute(key){return attributes[key]},
      click(){this.onclick()},focus(){document.activeElement=this;this.onfocus()}}
  }
  const get=id=>elements[id]??=element()
  const choices=['offroad','trails'].map(mode=>{
    const button=element()
    button.dataset.mode=mode
    button.querySelector=()=>get(mode+'Count')
    return button
  })
  const entry=get('entry'),dialog=get('selection')
  entry.querySelectorAll=()=>choices
  entry.contains=node=>choices.includes(node)
  dialog.showModal=()=>{dialog.open=true}
  dialog.close=()=>{dialog.open=false}
  globalThis.location={search}
  globalThis.document={getElementById:get,createElement:element,addEventListener:(key,fn)=>handlers[key]=fn}
  t.after(()=>{delete globalThis.document;delete globalThis.location})
  await import('../src/entry.js?'+encodeURIComponent(search))
  return {entry,get,choices,key:key=>handlers.keydown({key,preventDefault(){}})}
}

test('Mode previews are lightweight and each choice opens the correct garage',async t=>{
  const {entry,get,choices,key}=await menu(t)
  assert.equal(entry.dataset.preview,'offroad')
  assert.equal(get('vehicles').children.length,0)
  for(const choice of choices){
    const mode=choice.dataset.mode
    assert.equal(parseInt(get(mode+'Count').textContent),mapsFor(mode).length)
    const jpg=await readFile('assets/menu-'+mode+'.jpg')
    assert.equal(jpg.readUInt16BE(0),0xffd8)
  }
  key('ArrowDown')
  assert.equal(entry.dataset.preview,'trails')
  assert.equal(get('vehicles').children.length,0)
  choices[1].click()
  assert.equal(get('trails').dataset.id,'mesa')
  assert.equal(get('vehicles').dataset.id,'hilux')
  assert.equal(get('sunset').getAttribute('aria-pressed'),'true')
  key('ArrowUp')
  assert.equal(entry.dataset.preview,'trails','dialog owns keyboard input')
  get('cancelDrive').click()
  choices[0].onpointerenter({pointerType:'mouse'})
  assert.equal(entry.dataset.preview,'offroad')
  choices[0].click()
  assert.equal(get('trails').dataset.id,'ford')
  assert.equal(get('vehicles').dataset.id,'wrangler')
  assert.equal(get('night').getAttribute('aria-pressed'),'true')
  assert.equal(get('vehicles').children.length,vehicles.length)
})

test('Sunset and rain survive a deep link and opening a drive',async t=>{
  const {get,entry}=await menu(t,'?mode=trails&time=sunset&weather=rain&quality=Quality')
  assert.equal(get('selection').open,true)
  assert.equal(entry.dataset.preview,'trails')
  assert.equal(get('sunset').getAttribute('aria-pressed'),'true')
  get('startDrive').click()
  assert.deepEqual(Object.fromEntries(new URLSearchParams(location.search)),{
    mode:'trails',vehicle:'hilux',trail:'mesa',time:'sunset',weather:'rain',quality:'Quality'})
})
