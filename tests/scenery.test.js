import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene,PerspectiveCamera,Vector3,Mesh,MeshStandardMaterial,Group,ShaderLib} from 'three'
import {verge} from '../src/verge.js'
import {offset} from '../src/world.js'
import {sprayMap} from '../src/sprays.js'
import {ocean} from '../src/biomes.js'
import {snowfall} from '../src/rain.js'
import {applyFinishes} from '../src/finishes.js'

test('Streaming preserves the verge on a return trip and keeps the driving line clear',()=>{
  const scene=new Scene()
  verge(scene)
  const refresh=scene.userData.updateVerge
  const positions=()=>scene.children.map(o=>o.instanceMatrix.array.slice(0,o.count*16))
  const baseline=positions()
  refresh(7134,true)
  assert.equal(scene.children.filter(o=>o.visible).length,6)
  refresh(0)
  assert.deepEqual(positions(),baseline)
  assert.ok(baseline.some(a=>a.length>0))
  for(const a of baseline)for(let i=0;i<a.length;i+=16){
    assert.ok(Math.abs(offset(a[i+12],-a[i+14]))>3.05)
  }
})

test('Foliage cutouts have transparent gaps and an opaque sample for branch wood',()=>{
  for(const kind of ['fir','leaf']){
    const {image,generateMipmaps}=sprayMap(kind)
    const alpha=image.data.filter((_,i)=>i%4===3)
    assert.ok(generateMipmaps)
    assert.equal(alpha[Math.floor(.026*image.height)*image.width+Math.floor(.018*image.width)],255)
    const coverage=alpha.filter(a=>a>0).length/alpha.length
    assert.ok(coverage>.09&&coverage<.88)
  }
})

test('A basalt footprint adds shoals on both sides of a water tile boundary',()=>{
  const scene=new Scene()
  ocean(scene,null,[{x:120,s:248,rx:12,rz:8,angle:.65}])
  const tiles=scene.children.filter(m=>Math.abs(m.userData.center-248)===128)
  assert.equal(tiles.length,2)
  for(const tile of tiles){
    const {position:p,bed}=tile.geometry.attributes
    let samples=0
    for(let i=0;i<p.count;i++)if(p.getZ(i)===-248&&Math.abs(p.getX(i)-120)<.01){
      assert.ok(bed.getX(i)<0)
      samples++
    }
    assert.equal(samples,1)
  }
  scene.userData.tide(.125)
  scene.userData.lightSea(.83,new Vector3(0,1,0),.6)
  const u=tiles[0].material.uniforms
  assert.deepEqual([u.time.value,u.dark.value,u.storm.value],[.125,.83,.6])
})

test('Snow wraps on recovery without entering the cabin or accumulating new meshes',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),snow=snowfall(scene,true)
  const mesh=scene.children[0]
  for(const s of [0,7900,25]){
    camera.position.set(0,1.75,-s)
    snow({x:0,y:0,s},1/60,.8,camera)
    assert.ok(mesh.count>500)
    const a=mesh.instanceMatrix.array
    for(let i=0;i<mesh.count*16;i+=16){
      const dist=Math.hypot(a[i+12],a[i+14]+s)
      assert.ok(dist<19.01)
      assert.ok(a[i+13]>=2.55||dist>2.78)
    }
  }
  assert.equal(scene.children.length,1)
})

test('The fleet shares a drying curve while clearcoat and rubber have different wet detail',()=>{
  const truck=new Group()
  const materials=['Body enamel','Tread','Tint'].map(name=>new MeshStandardMaterial({name}))
  for(const m of materials)truck.add(new Mesh(undefined,m))
  const update=applyFinishes(truck)
  const [body,tread,glass]=materials.map(m=>m.surfaceDetail)
  assert.ok(body.beads&&glass.beads===body.beads&&!tread.beads)
  assert.equal(body.film,tread.film)
  const dry=body.film.clone()
  update(1,.8)
  assert.equal(body.film.w,1)
  assert.ok(body.film.x<dry.x)
  update(0,.4)
  assert.ok(body.film.w>0&&body.film.w<1)
  update(0,0)
  assert.deepEqual(body.film,dry)
  const shader={...ShaderLib.physical,uniforms:{}}
  materials[0].onBeforeCompile(shader)
  assert.equal(shader.uniforms.finishFilm.value,body.film)
  assert.equal(shader.uniforms.beads.value,body.beads)
})
