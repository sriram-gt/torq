import * as T from 'three'

// Connected components measured on the decoded, indexed GLBs. Each row is
// a Shell material ID followed by pairs of first triangle and triangle count.
// Only the moulded-in stationary wipers are removed. Lens triangles are copied
// so that the exact curved outline and the housing remain intact.
export const glazing={
  scorpio:{
    left:[1,24010,273],
    right:[1,25569,267],
    rear:[35,0,96],
    remove:[[2,19423,1212,20662,944,22292,770,98016,191,98327,92,98421,563,110003,5]],
  },
  roxx:{
    left:[19,705,51],
    right:[19,595,51],
    remove:[[2,31702,202,32490,244,33575,202]],
  },
  xuv:{
    left:[4,8923,42],
    right:[4,10498,42],
    rear:[4,12002,24],
    remove:[[29,3674,29,3820,174,4004,272,4330,195,4763,444,14607,239]],
  },
  lc300:{
    left:[7,38,134],
    right:[7,172,134],
    rear:[7,0,38],
    remove:[[0,0,156,168,8,217,254,498,197,844,138,1161,276,1477,383]],
  },
  fortuner:{
    left:[13,2706,152],
    right:[13,2934,152],
    rear:[13,568,28],
    remove:[[0,69227,214,69537,294,70243,1050,72215,1942],[1,64073,388]],
  },
  hilux:{
    left:[34,50,113],
    right:[34,163,139],
    rear:[34,0,50],
    remove:[[0,339,134,840,139,14000,486,31067,2,31070,672]],
  },
  wrangler:{
    left:[18,0,46],
    right:[18,46,46],
    remove:[[2,13422,162,13692,32,13832,1170,15026,162,15296,32,15436,1170]],
  },
  willys:{
    remove:[[14,235,24]],
  },
  jay:{
    left:[8,0,110],
  },
}

export function removeParkedBlades(id,parts){
  for(const [material,...runs] of glazing[id]?.remove??[]){
    const g=parts.get('Shell_'+material).geometry,index=g.index
    const result=new index.array.constructor(index.count)
    let read=0,write=0
    for(let i=0;i<runs.length;i+=2){
      const start=3*runs[i],end=start+3*runs[i+1]
      if(start<read||end>index.count)throw Error('Check wiper geometry for '+id)
      result.set(index.array.subarray(read,start),write)
      write+=start-read
      read=end
    }
    result.set(index.array.subarray(read),write)
    g.setIndex(new T.BufferAttribute(result.subarray(0,write+index.count-read),1))
  }
}

export function lensGeometry(parts,[material,first,count]){
  const {geometry:g,lensIndex}=parts.get('Shell_'+material)
  const index=lensIndex||g.index
  const p=g.attributes.position,v=new T.Vector3(),data=new Float32Array(9*count)
  for(let i=0;i<count*3;i++){
    v.fromBufferAttribute(p,index.getX(first*3+i)).toArray(data,3*i)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(data,3))
  geometry.computeBoundingBox()
  const center=geometry.boundingBox.getCenter(new T.Vector3())
  geometry.center()
  return {center,geometry}
}
