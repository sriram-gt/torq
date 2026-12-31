import * as T from 'three'
import {trail} from './catalog.js'
import {road,dir,ground,checkpoints,finish} from './sim.js'

// Same 1.20 m exposed height and 15 cm base as the original delineators.
export function edgeFlags(scene,contacts){
  const p=[],colors=[],index=[],weights=[]
  const iron=new T.Color(0x222832),amber=new T.Color(0xff820a)
  const cream=new T.Color(0xfff6ce)
  function vertex(x,y,z,c,k=0){
    p.push(x,y,z);colors.push(c.r,c.g,c.b);weights.push(k)
    return weights.length-1
  }
  function sleeve(y,top,r,c){
    const start=weights.length
    for(let j=0;j<=10;j++){
      const a=j*Math.PI/5,x=r*Math.cos(a),z=r*Math.sin(a)
      const i=vertex(x,y,z,c)
      vertex(x,top,z,c)
      if(i>start)index.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  sleeve(-.27,.147,.074,iron)
  sleeve(.147,.803,.027,iron)
  sleeve(.22,.29,.03,cream)
  sleeve(.77,1.18,.032,amber)
  sleeve(1.16,1.2,.041,iron)
  for(const y of [.83,1.12])sleeve(y,y+.026,.037,cream)
  // Double-sided pennant with a contrast hem and a reinforced hoist.
  for(let i=0;i<16;i++)for(let j=0;j<6;j++){
    const c=i<2?iron:i===3||i===4?cream:j===0||j===5?iron:amber
    const start=weights.length
    for(const [du,dv] of [[0,0],[1,0],[0,1],[1,1]]){
      const u=(i+du)/16,v=(j+dv)/6
      vertex(.02+.53*u,1.143-.315*v*(1-.66*u)-.14*u,.049*u*Math.sin(u*7),c,u)
    }
    index.push(start,start+2,start+1,start+1,start+2,start+3)
  }
  const g=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(p,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide})
  mat.emissive.setRGB(.039,.021,.008)
  const groups=new Map(),obj=new T.Object3D()
  const width=trail.terrain==='shelf'?2.71:trail.terrain==='gorge'?3.06:4.25
  // Sparse survey pennants replace the two lines of flags in Offroad.
  const stations=trail.km?checkpoints.filter((s,i)=>i%3===0&&s<finish):[]
  if(!trail.km)for(let s=12;s<finish;s+=16){
    if(!checkpoints.some(t=>Math.abs(t-s)<6))stations.push(s)
  }
  for(const s of stations){
    const tile=Math.floor(s/128)
    if(!groups.has(tile))groups.set(tile,[])
    for(const sign of trail.km?[(Math.floor(s)%2?1:-1)]:[-1,1]){
      const x=road(s)+sign*width/Math.cos(dir(s))
      contacts?.stamp(x,s,.41,.64)
      obj.position.set(x,ground(x,s),-s)
      obj.rotation.y=-dir(s)+(sign<0?Math.PI:0)
      obj.updateMatrix()
      groups.get(tile).push(obj.matrix.clone())
    }
  }
  const meshes=[]
  for(const [tile,matrices] of groups){
    const mesh=new T.InstancedMesh(g,mat,matrices.length)
    mesh.name='Route pennants'
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData.center=tile*128+64
    scene.add(mesh);meshes.push(mesh)
  }
  let phase=0
  return (s,dt)=>{
    for(const mesh of meshes)mesh.visible=Math.abs(mesh.userData.center-s)<330
    if(!dt)return
    phase+=dt
    for(let i=0;i<weights.length;i++){
      const u=weights[i]
      if(!u)continue
      pos.setZ(i,u*(.075*Math.sin(8*u-5*phase)+.043*Math.sin(4*u-8*phase)))
      pos.setY(i,p[3*i+1]+u*.022*Math.sin(6*u-4*phase))
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
}
