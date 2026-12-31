import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene} from 'three'
import {uniform} from 'three/tsl'
import {shutter} from '../src/gpu.js'
import {gpuLandscape} from '../src/gpu-terrain.js'
import {landscape} from '../src/land.js'
import {makeTracks} from '../src/tracks.js'
import {Car} from '../src/sim.js'

test('Motion blur ignores stationary frames and stalls, and scales symmetrically in reverse',()=>{
  assert.equal(shutter(0,18),0)
  assert.equal(shutter(1/60,0),0)
  assert.equal(shutter(.12,16),0)
  assert.equal(shutter(1/60,-9),shutter(1/60,9))
  assert.ok(shutter(1/60,6)<shutter(1/60,16))
  // Equivalent movement produces a similar streak length at 60 and 120 Hz.
  assert.equal(shutter(1/60,16)*2,shutter(1/120,16))
  assert.ok(shutter(.001,40)<=1.25)
})

test('WebGPU landscape uses height, slope and track data with shared wind materials',()=>{
  const scene=new Scene()
  const car=new Car(landscape(scene))
  makeTracks(scene)
  const wind=uniform(0)
  const update=gpuLandscape(scene,wind)
  update(car)
  const map=scene.userData.surfaces.grain.userData.heightMap
  assert.equal(map.image.width,512)
  assert.ok(map.image.data.some(h=>h>180)&&map.image.data.some(h=>h<50))
  assert.ok(scene.userData.prints.field.isDataArrayTexture)
  const terrain=scene.getObjectByName('Trail 0').material
  const rock=scene.getObjectByName('Boulders').material
  for(const m of [terrain,rock]){
    assert.ok(m.isMeshStandardNodeMaterial)
    assert.ok(m.colorNode&&m.normalNode&&m.roughnessNode)
  }
  const grass=scene.children.filter(o=>o.name==='Bunchgrass')
  assert.ok(grass.length>1)
  assert.ok(grass[0].material.positionNode)
  assert.ok(grass.every(o=>o.material===grass[0].material))
  assert.ok(!rock.positionNode)
})
