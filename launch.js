// Windows game launcher. Isolate Torq from Chrome's existing GPU process.
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'

const env=process.env
const url='http://127.0.0.1:'+Number(env.PORT||43184)+'/'
async function ready(){
  try{
    const page=await fetch(url,{signal:AbortSignal.timeout(800)})
    return page.ok&&(await page.text()).includes('<title>Torq')
  }catch{return false}
}
function start(exe,args,windowsHide){
  const child=spawn(exe,args,{cwd:fileURLToPath(new URL('.',import.meta.url)),detached:true,stdio:'ignore',windowsHide})
  child.unref()
}
if(!await ready()){
  start(process.execPath,['server.js'],true)
  for(let i=0;i<25&&!await ready();i++)await sleep(150)
  if(!await ready())throw Error('Could not start the Torq server at '+url+' Check the port or set PORT to another number.')
}
const chrome=[env.ProgramFiles,env['ProgramFiles(x86)'],env.LOCALAPPDATA].filter(Boolean)
  .map(root=>join(root,'Google','Chrome','Application','chrome.exe')).find(existsSync)
if(chrome){
  start(chrome,['--user-data-dir='+join(env.LOCALAPPDATA,'Torq','Chrome'),'--no-first-run','--no-default-browser-check',
    '--force_high_performance_gpu','--use-angle=d3d11','--start-maximized','--app='+url],false)
}else{
  console.log('Chrome was not found. Open '+url+' in a WebGL 2 browser.')
  process.exitCode=1
}
