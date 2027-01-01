import * as T from 'three'

// The source splits each tyre between Shell_2 (upper arcs) and a rotating
// wheel (lower arcs). Triangle ranges are half-open, after wiper removal.
// Preserve the hubs, hardware, spare carrier and dark exterior mouldings.
const shellCuts=[[0,5665],[6389,7882],[7908,10835],[33781,33839],[41375,42477]]
const tyreCuts=[
  [[0,827],[967,2817]],
  [[0,2086],[2810,2873],[2981,3509]],
  [[0,2523],[2891,3046]],
  [[0,2179],[2903,3276],[3384,3510]]
]
const axleFaces=[[827,859],[3509,3541],[2523,2783],[3510,3748]]
function removeRubber(geometry,cuts){
  const {array}=geometry.index
  const count=cuts.reduce((n,[a,b])=>n-3*(b-a),array.length)
  const keep=new array.constructor(count)
  let read=0,write=0
  for(const [a,b] of cuts){
    if(3*a<read||3*b>array.length)throw Error('Check ROXX tyre face ranges')
    keep.set(array.subarray(read,3*a),write)
    write+=3*a-read
    read=3*b
  }
  keep.set(array.subarray(read),write)
  geometry.setIndex(new T.BufferAttribute(keep,1))
}

// Millimetres in the axle frame. A closed carcass continues under the
// tread channels, shoulder cuts and moulded sidewall ribs, even at full lock.
function casing(radius){
  const p=[],idx=[],tau=2*Math.PI,steps=96
  function point(x,r,a){
    p.push(x*.001,r*Math.cos(a)*.001,r*Math.sin(a)*.001)
    return p.length/3-1
  }
  const outer=radius*1000
  const side=[[116,245],[136,245],[139,251],[141,256],[139,260],[142,267],
    [144,278],[145,280],[144,282],[144,304],[143,318],[144,320],[142,322],
    [140,335],[136,350],[130,362],[120,outer-17],[109,outer-12],[82,outer-10],[52,outer-9]]
  const profile=[...side.map(([x,r])=>[-x,r]),[0,outer-9],...side.reverse()]
  for(let i=0;i<profile.length;i++){
    for(let j=0;j<steps;j++){
      const [x,r]=profile[i],a=point(x,r,tau*j/steps),b=i*steps+(j+1)%steps
      const d=(a+steps)%(steps*profile.length),c=(b+steps)%(steps*profile.length)
      idx.push(a,b,d,b,c,d)
    }
  }
  // Four staggered blocks per pitch. Each face has its own normals so
  // the raised crown catches light separately from the recessed groove.
  function quad(a,b,c,d){
    const i=p.length/3
    for(const v of [a,b,c,d])point(...v)
    idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  for(let j=0;j<54;j++)for(let row=0;row<4;row++){
    const shoulder=row===0||row===3,sign=row<2?-1:1
    const pitch=tau/54,phase=pitch*(j+[.3,.1,.57,.8][row])
    const lo=[-126,-54,5,62][row],hi=[-62,-5,54,126][row]
    const block=(x,leading,top)=>{
      const lip=Math.max(0,Math.abs(x)-89)*.34
      return [x,outer-lip-(top?0:16),phase+(leading?1:-1)*pitch*(top?.415:.46)+sign*x*(shoulder?.00047:-.00054)]
    }
    const ring=top=>[block(lo,false,top),block(lo,true,top),block(hi,true,top),block(hi,false,top)]
    const base=ring(false),cap=ring(true)
    quad(...cap)
    for(let k=0;k<4;k++){
      const h=(k+1)%4
      quad(base[k],base[h],cap[h],cap[k])
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function alloy(m,id){
  const color={0:0x48505b,7:0x807e78,8:0x384048,9:0x343944,11:0x83858a,
    13:0xc3c7cb,15:0x494b50,16:0x85898c}[id]
  if(!color)return
  m.color.set(color)
  m.roughness=id===13?.26:id===7?.44:.38
  m.metalness=id===9?.39:.74
}

export function fitRoxxTyres(parts,wheels,radius){
  removeRubber(parts.get('Shell_2').geometry,shellCuts)
  const geometry=casing(radius)
  const rubber=new T.MeshStandardMaterial({name:'ROXX rubber',color:0x252628,roughness:.91})
  function fit(parent){
    const tyre=new T.Mesh(geometry,rubber)
    tyre.name='ROXX all-terrain tyre'
    tyre.castShadow=tyre.receiveShadow=true
    parent.add(tyre)
    return tyre
  }
  // Use the actual centre of each rim ring. The scanned hubs were about
  // 20 mm above the spin axis, with different offsets at the two axles.
  const scale=.252/.292
  for(const [i,wheel] of wheels.entries()){
    const rim=wheel.getObjectByName(wheel.name+'_16').geometry
    rim.computeBoundingBox()
    const center=rim.boundingBox.getCenter(new T.Vector3())
    for(const mesh of [...wheel.children]){
      const id=Number(mesh.name.split('_')[1]),g=mesh.geometry
      g.translate(0,-center.y,-center.z).scale(1,scale,scale)
      if(id===2){
        // The exported axle ends share the hub material. Spinning those
        // vertices with the tyre would swing the links through the floor.
        const [start,end]=axleFaces[i],axle=new T.BufferGeometry()
        axle.attributes={...g.attributes}
        axle.setIndex(new T.BufferAttribute(g.index.array.slice(3*start,3*end),1))
        const link=new T.Mesh(axle,mesh.material)
        link.name='ROXX axle end'
        link.castShadow=link.receiveShadow=true
        wheel.parent.add(link)
        removeRubber(g,[...tyreCuts[i],axleFaces[i]].sort((a,b)=>a[0]-b[0]))
      }
      alloy(mesh.material,id)
      // Caliper and backing plate steer with the knuckle, not the rotor.
      if(id===8||id===9)wheel.parent.add(mesh)
    }
    fit(wheel)
  }
  // The tailgate wheel faces +Z. The alloy shares some materials with
  // the doors, so only resize vertices inside the spare's barrel.
  for(const id of [0,11,13,15,16]){
    const mesh=parts.get('Shell_'+id),p=mesh.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-.003,y=p.getY(i)-1.084
      if(p.getZ(i)>2.18&&x*x+y*y<.30*.30)p.setXY(i,.003+x*scale,1.084+y*scale)
    }
    if(id!==0&&id!==15)alloy(mesh.material,id)
  }
  const spare=fit(parts.get('Shell_2').parent)
  spare.rotation.y=-Math.PI/2
  spare.position.set(.003,1.084,2.328)
}
