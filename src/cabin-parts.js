import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function coat(color,metalness=.05,roughness=.62){
  return new T.MeshStandardMaterial({color,metalness,roughness,
    emissive:new T.Color(color).multiplyScalar(.064)})
}
export function group(parent,x=0,y=0,z=0){
  const obj=new T.Group()
  parent.add(obj);obj.position.set(x,y,z)
  return obj
}
export function piece(parent,geo,mat,x,y,z){
  const obj=new T.Mesh(geo,mat)
  obj.receiveShadow=true
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
export function box(parent,m,x,y,z,w,h,d,r=.006){
  return piece(parent,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function oval(parent,m,x,y,z,w,h,d){
  return piece(parent,new T.SphereGeometry(1,32,20).scale(w,h,d),m,x,y,z)
}
export function rim(parent,m,x,y,z,r,t){
  return piece(parent,new T.TorusGeometry(r,t,12,64),m,x,y,z)
}
export function disk(parent,m,x,y,z,r,d,n=32){
  return piece(parent,new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2),m,x,y,z)
}
export function panel(parent,m,x,y,z,w,h){
  return piece(parent,new T.PlaneGeometry(w,h),m,x,y,z)
}
// Collapse static trim by material, preserving pivots for hands, steering and helmet.
export function batch(parent){
  const sets=new Map()
  for(const o of [...parent.children]){
    if(!o.isMesh)continue
    o.updateMatrix()
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geo.applyMatrix4(o.matrix)
    if(!sets.has(o.material))sets.set(o.material,[])
    sets.get(o.material).push(geo)
    parent.remove(o)
  }
  for(const [m,parts] of sets)piece(parent,mergeGeometries(parts),m,0,0,0)
}
