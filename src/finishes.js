import * as T from 'three'
import {winter,forest,coast} from './catalog.js'
import {random,clamp} from './world.js'

// R: pits and fine orange peel. G: brushed striations. B: scuffs. A: oxidation.
function workshopMap(){
  const n=512,rng=random(3479),data=new Uint8Array(n*n*4)
  const tile=(x,y)=>4*((x&511)+n*(y&511))
  for(let y=0;y<n;y++){
    let brush=rng()
    for(let x=0;x<n;x++){
      const k=tile(x,y)
      brush=brush*.95+rng()*.05
      data[k]=rng()*255
      data[k+1]=clamp(brush*2-.5)*255
      data[k+3]=128
    }
  }
  for(let i=0;i<1450;i++){
    const x=rng()*n,y=rng()*n,l=2+65*rng()**4,slope=(rng()-.5)*.4
    for(let j=0;j<l;j++)data[tile(x+j,y+slope*j)+2]=255*Math.sin(Math.PI*j/l)*rng()
  }
  for(let size=128;size>=4;size/=2){
    const grid=Float32Array.from({length:(n/size)**2},()=>rng()-.5)
    const w=n/size,at=(x,y)=>grid[(x%w)+(y%w)*w]
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=x/size|0,b=y/size|0,u=x/size-a,v=y/size-b,k=tile(x,y)+3
      const f=(1-v)*((1-u)*at(a,b)+u*at(a+1,b))+v*((1-u)*at(a,b+1)+u*at(a+1,b+1))
      data[k]=clamp(data[k]+61*f,0,255)
    }
  }
  const t=new T.DataTexture(data,n,n)
  t.name='Torq surface detail'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  t.anisotropy=4
  return t
}

// Domed drops and short runnels in a seamless height field. Project these
// onto paint and glazing only. The wiper owns the front pane.
function dropMap(){
  const n=512,rnd=random(959),data=new Uint8Array(n*n)
  for(let i=0;i<2650;i++){
    const x=Math.floor(n*rnd()),y=Math.floor(n*rnd()),r=.7+3.6*rnd()**4
    const tail=rnd()<.055?rnd()*36:0
    for(let j=-Math.ceil(r);j<=r+tail;j++)for(let k=-Math.ceil(r);k<=r;k++){
      const h=Math.sqrt(Math.max(0,1-(k*k+j*j)/(r*r)))
      const streak=j>0&&j<tail?.31*(1-j/tail)*Math.max(0,1-k*k/(r*r*.32)):0
      const at=((x+k)&511)+n*((y+j)&511)
      data[at]=Math.max(data[at],255*h,255*streak)
    }
  }
  const tex=new T.DataTexture(data,n,n,T.RedFormat)
  tex.name='Rain on clearcoat'
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

// Mesh-local projection keeps detail attached to moving shafts and tire lugs.
// Each material controls roughness variation, micro-relief, abrasion and dust.
const finishes={
  'Tint':[.015,.002,0,0],
  'Body enamel':[.08,.018,.05,.06],
  'Saffron enamel':[.075,.014,.035,.05], 'Powder coat':[.14,.058,.12,.22],
  'Rubber':[.18,.13,.04,.45], 'Tread':[.19,.17,.07,.53],
  'ROXX rubber':[.17,.14,.036,.21],
  'Sidewall':[.16,.078,.02,.032],
  'Steel':[.25,.027,.38,.13], 'Brushed skid alloy':[.45,.062,.94,.39],
  'Cast iron':[.32,.16,.26,.52], 'Heat stained stainless':[.36,.05,.33,.34],
  'Graphite':[.21,.07,.19,.27], 'Forged bronze':[.15,.04,.2,.21],
  'Cobalt alloy':[.13,.031,.16,.12], 'Drawn tube':[.13,.046,.11,.19],
  'Recovery':[.22,.074,.21,.15], 'Spring enamel':[.089,.03,.11,.09]
}
export function applyFinishes(truck){
  const map=workshopMap(),drops=winter?null:dropMap(),seen=new Set()
  const dust=new T.Color(winter?0xd7ebff:forest?0x876e55:coast?0xac987c:0x9c6f4c)
  const mud=new T.Color(forest?0x38291e:coast?0x504338:0x5e3927)
  const film=new T.Vector4(dust.r,dust.g,dust.b,0),soil=new T.Color()
  truck.traverse(o=>{
    const m=o.material
    if(!m||seen.has(m))return
    seen.add(m)
    if(m.panelCoating)m.panelCoating.film=film
    const finish=finishes[m.name]
    if(!finish)return
    const glass=m.name==='Tint'
    const beads=(glass||m.name==='Body enamel'||m.name==='Saffron enamel')?drops:null
    m.surfaceDetail={map,finish,film,beads,glass}
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-surface'+(beads?(glass?'-glass':'-paint'):'')
    m.onBeforeCompile=(shader,renderer)=>{
      previous.call(m,shader,renderer)
      shader.uniforms.finishFilm={value:film}
      if(beads)shader.uniforms.beads={value:beads}
      shader.uniforms.finishMap={value:map}
      shader.uniforms.finishResponse={value:new T.Vector4(...finish)}
      const vary='varying vec3 localPoint,localAxis;\n'
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localPoint=position; localAxis=normal;`)
      shader.fragmentShader=vary+(beads?'uniform sampler2D beads;':'')+'uniform vec4 finishFilm; uniform sampler2D finishMap; uniform vec4 finishResponse;\n'+
        shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec3 w=localAxis*localAxis;
          w*=w; w/=max(.001,w.x+w.y+w.z);
          vec3 q=localPoint*1.58;
          vec4 patina=texture2D(finishMap,q.zy)*w.x+texture2D(finishMap,q.zx)*w.y+texture2D(finishMap,q.xy)*w.z;
          float film=finishFilm.a;
          float bead=0.;
          ${beads?`bead=texture2D(beads,vec2(q.x+q.z,q.y+.88*q.z*w.y)*1.27).r
            *film*${glass?'(1.-w.z)':'1.'};`:''}
          float abrasion=patina.b*finishResponse.z;
          float grime=smoothstep(.43,.88,patina.a)*finishResponse.w;
          roughnessFactor=clamp(roughnessFactor+finishResponse.x*dot(patina.rga-.5,vec3(.65,.8,.78))
              +grime*.42-abrasion*.22,.12,1.);
          roughnessFactor=mix(roughnessFactor,.092,film*(.59+.35*bead));
          diffuseColor.rgb=mix(diffuseColor.rgb,finishFilm.rgb,grime*.68)*(1.-film*.132);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.49,.41),abrasion*.69);
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec3 tx=cross(dy,normal),ty=cross(normal,dx);
          float det=dot(dx,tx);
          float h=dot(patina.rgb,vec3(.83,.43,-.48))*.0015*finishResponse.y+.00125*bead;
          normal=normalize(normal-sign(det)*(tx*dFdx(h)+ty*dFdy(h))/max(1.e-9,abs(det)));
          metalnessFactor*=1.-grime;
        `).replace('#include <clearcoat_normal_fragment_maps>',`
          #include <clearcoat_normal_fragment_maps>
          #ifdef USE_CLEARCOAT
            clearcoatNormal=normal;
          #endif
        `)
    }
  })
  function update(rain,water){
    soil.copy(dust).lerp(mud,water)
    film.set(soil.r,soil.g,soil.b,Math.max(rain,.45*water))
  }
  update.glass=drops?{drops,film}:null
  return update
}
