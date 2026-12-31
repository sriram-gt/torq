// Fixed-tick cost under the actual landscape colliders. Includes the test driver.
// Optional first argument is a relative path to an earlier build of the project.
import {Scene} from 'three'
import {performance} from 'node:perf_hooks'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=process.argv[2]||'.'
const load=file=>import(pathToFileURL(resolve(root,'src',file)))
const {Car,clamp,road,dir,offset}=await load('sim.js')
const {landscape}=await load('land.js')
const start=performance.now()
const obstacles=landscape(new Scene())
const built=performance.now()-start
const c=new Car(obstacles)
const costs=[]
for(let run=0;run<13;run++){
  c.restart()
  const then=performance.now()
  let n=0,maxDeviation=0
  while(!c.finished&&n<13200){
    const look=5.3*Math.cos(dir(c.s))
    const turn=clamp((Math.atan2(road(c.s+look)-c.x,look)-c.angle)*2.9,-1,1)
    c.step({turn,gas:c.speed<8?1:0,brake:c.speed>10},1/120)
    maxDeviation=Math.max(maxDeviation,Math.abs(offset(c.x,c.s)))
    n++
  }
  const us=1000*(performance.now()-then)/n
  if(!c.finished)throw Error('Route not completed')
  if(run>=2)costs.push(us)
  if(run===12)console.log({time:c.time,maxDeviation,steps:n})
}
costs.sort((a,b)=>a-b)
console.log({terrainBuildMs:built,colliders:obstacles.length,medianUsPerTick:costs[5],rangeUs:[costs[0],costs[10]]})
