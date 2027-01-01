import * as T from 'three'

// Surveyed outer lens paths in millimetres on the decoded GLBs. Each run
// starts with the diffuser width, then follows the curved lens from the
// inside corner out. Split tailgate lenses leave a gap at the panel seam.
const paths={
  scorpio:[
    [16,590,895,-2061,640,902,-2032,690,910,-2009,740,918,-1984,790,925,-1957],
    [18,675,1135,2250,706,1135,2229,738,1135,2201,769,1135,2171,800,1135,2126]],
  roxx:[
    [21,693,920,-1966,783,920,-1966],
    [21,738,1057,2147,860,1057,2147]],
  xuv:[
    [15,578,990,-2181,639,1000,-2129,700,1010,-2073,761,1020,-2012,823,1030,-1947],
    [14,450,1180,2351,511,1180,2312,573,1180,2296,634,1180,2277,695,1180,2252],
    [14,742,1180,2259,761,1180,2246,779,1180,2231,797,1180,2216,815,1180,2195]],
  lc300:[
    [26,593,972,-2229,662,979,-2201,731,985,-2167,801,991,-2128,870,997,-2081],
    [19,505,1155,2528,559,1155,2515,613,1155,2499,666,1155,2480,720,1155,2459],
    [19,745,1152,2447,771,1152,2436,796,1151,2421,822,1151,2404,847,1150,2380]],
  hilux:[
    [22,785,1007,-2137,785,1026,-2131,785,1045,-2120,785,1064,-2105,785,1083,-2083],
    [54,712,932,2704,732,932,2701,751,932,2697,771,932,2693,790,932,2690]],
  fortuner:[
    [16,500,947,-2129,565,955,-2091,630,962,-2046,673,942,-2018,711,945,-1987,750,947,-1951],
    [20,698,1148,2188,731,1148,2166,764,1148,2142,797,1148,2100,830,1148,2012]],
  wrangler:[
    [31,712,883,-1702,754,884,-1694,795,885,-1686,836,886,-1675,878,888,-1663],
    [36,670,1013,1930,726,1013,1929,783,1013,1926]]
}

// One draw for all four corners. The bright filament and the softer light
// diffused by the lens use the same depth-tested strip, under the body pivot.
export function flashers(body,id){
  if(!Object.hasOwn(paths,id))return null
  const points=[],colors=[],index=[]
  const profile=[[-1.6,0],[-.6,.52],[-.36,1],[.36,1],[.6,.52],[1.6,0]]
  for(const [width,...line] of paths[id])for(const side of [-1,1]){
    const vertical=line[0]===line[3],stride=profile.length
    for(let i=0;i<line.length;i+=3){
      const x=line[i],y=line[i+1],z=line[i+2]
      for(let j=0;j<stride;j++){
        const [t,f]=profile[j],k=points.length/3
        const dx=vertical?width*t:0,dy=vertical?0:width*t
        points.push(side*(x+dx)/1000,(y+dy)/1000,(z+Math.sign(z)*(vertical?15:9))/1000)
        colors.push(3.2,.44,.006,f)
        if(j&&i)index.push(k-stride-1,k-stride,k,k,k-1,k-stride-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.setIndex(index)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,side:T.DoubleSide})
  mat.forceSinglePass=true
  const lights=new T.Mesh(g,mat)
  lights.name='Four-way indicators'
  lights.visible=false
  lights.renderOrder=3
  body.add(lights)
  let phase=0
  return {
    lights,
    toggle(car){
      phase=0
      car.hazards=!car.hazards
      lights.visible=car.hazardLit=car.hazards
    },
    update(car,dt){
      if(!car.hazards)return
      phase=(phase+dt)%(2/3)
      lights.visible=car.hazardLit=phase<1/3
    }
  }
}

export function telltales(ctx,x,y,spacing){
  ctx.save()
  ctx.translate(x,y)
  ctx.fillStyle='#69ff91'
  for(const side of [-1,1]){
    ctx.save()
    ctx.translate(side*spacing,0)
    ctx.scale(side,1)
    ctx.beginPath();ctx.moveTo(-15,-6);ctx.lineTo(0,-6)
    ctx.lineTo(0,-15);ctx.lineTo(17,0);ctx.lineTo(0,15)
    ctx.lineTo(0,6);ctx.lineTo(-15,6);ctx.closePath();ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}
