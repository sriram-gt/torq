import * as T from 'three'
import {base,clamp,random,noise,road,offset,ground,smooth,end} from './sim.js'
import {trail,winter} from './catalog.js'
import {frost} from './surfaces.js'
import {sunDir} from './materials.js'

// Ragged granite ridgelines. Elevation, exposure and local slope determine
// how much snow lodges on a face. Simple distant geometry keeps the cost fixed.
export function ridges(scene){
  const span=trail.km?end+600:1090
  const geo=new T.PlaneGeometry(920,span,164,Math.ceil(span/6)).rotateX(-Math.PI/2)
  const p=geo.attributes.position,color=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)-end/2,s=-z
    const rim=smooth(42,184,Math.hypot(x,Math.max(s-end,-s,0)))
    const crest=1-Math.abs(noise(.014*x,.013*s)+.29*noise(.033*x,.028*s))
    const h=base(s)-22+rim*(91*crest+42*noise(.015*x,.018*s)+54+13*noise(.072*x,.068*s))
    p.setXYZ(i,x,h,z)
  }
  geo.computeVertexNormals()
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),s=-p.getZ(i)
    const snow=smooth(66,90,y-base(s)+34*geo.attributes.normal.getY(i)+12*noise(p.getX(i),s))
    const v=.112+.073*noise(p.getX(i)*.12,s*.15)
    color.push(v*.87+snow*.73,v+snow*.78,v*1.08+snow*.81)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const range=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}))
  range.name='Granite divide'
  scene.add(range)
}

// Coverage and needle tone for a single whorl. The lower-left texel is
// reserved for solid trunk geometry, including its shadow pass.
function needles(){
  const rng=random(411),n=256,data=new Uint8Array(n*n*4)
  function stem(x,y,u,v,w,value){
    const steps=Math.ceil(Math.hypot(x-u,y-v))
    for(let j=0;j<=steps;j++){
      const f=j/steps,a=Math.round(x+(u-x)*f),b=Math.round(y+(v-y)*f)
      const r=Math.round(w*(1-f*.86))
      for(let i=a-r;i<=a+r;i++)for(let k=b-r;k<=b+r;k++){
        if(i<0||i>=n||k<0||k>=n)continue
        const l=4*(i+n*k)
        data[l]=data[l+1]=data[l+2]=value
        data[l+3]=255
      }
    }
  }
  stem(127,0,128,255,14,146)
  for(const sign of [-1,1])for(let i=0;i<37;i++){
    const y=5+i*6,dx=sign*(1-y/270)*(.71+.42*rng())*148,dy=(.6+.31*rng())*Math.abs(dx)
    stem(128,y,128+dx,y+dy,3,149)
    for(let k=0;k<42;k++){
      const t=k/42,x=128+t*dx,h=y+t*dy
      const length=(.46+rng())*(1-t*.66)*(24-y*.069)
      stem(x,h,x+(k%2?-.13:1.14)*sign*length,h+length*(k%2?1:.17),2,118+136*rng())
    }
  }
  stem(3,0,3,8,6,230)
  const texture=new T.DataTexture(data,n,n)
  texture.generateMipmaps=texture.needsUpdate=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  return texture
}

// Overlapping sprays with a bright leading edge, drooping tips and deep shade
// at the trunk. All firs in a stand share one of two instanced meshes.
function fir(rng,near){
  const p=[],c=[],index=[],uv=[]
  function point(x,y,z,r,g,b){p.push(x,y,z);c.push(r,g,b);return p.length/3-1}
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    for(const [y,r] of [[-.17,.023],[.89,.006]]){
      point(r*Math.cos(a),y,r*Math.sin(a),.14,.068,.032)
      uv.push(.012,.012)
    }
    const k=2*j,l=(k+2)%16
    index.push(k,k+1,l,l,k+1,l+1)
  }
  const tiers=near?15:8,arms=near?9:6
  for(let i=0;i<tiers;i++){
    const t=i/tiers
    for(let j=0;j<arms;j++){
      const a=(j+.46*rng())*Math.PI*2/arms+i*1.7
      const r=(.202-.178*t)*(.65+.61*rng()),y=.157+t*.828+rng()*.067
      const u=Math.cos(a),v=Math.sin(a),shade=(.6+.48*t)*(.71+.42*rng())
      function leaf(d,h,w,f){
        const col=f*shade
        uv.push(.5+.96*w,d-.43*Math.abs(w))
        const cap=winter&&h>0?(trail.id==='summit'?.82:.49)*shade:0
        return point((u*d-v*w)*r,y+h,(v*d+u*w)*r,.094*col+cap,.169*col+cap,.078*col+cap*1.1)
      }
      const stem=leaf(0,.114*(1-t)+.065,0,.23)
      const l=leaf(.63,-.019,-.46,.7),rr=leaf(.63,-.021,.46,.53)
      const apex=leaf(.56,.042,0,1.07),tip=leaf(1,-.075*(1-t),0,1.43)
      index.push(stem,l,apex,stem,apex,rr,l,tip,apex,apex,tip,rr)
      if(near)for(const d of [-1,1]){
        const ear=leaf(.71+rng()*.15,-.082*(1-t),.51*d,1.29)
        index.push(d===1?rr:l,ear,apex)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
}

export function firs(scene,obstacles,contacts){
  const rng=random(90489),obj=new T.Object3D()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:needles(),alphaTest:.39})
  mat.name='Silver fir'
  const types=[fir(rng,true),fir(rng,false)]
  for(let start=-80;start<end+80;start+=32){
    const stands=[[],[]]
    for(let i=0;i<167;i++){
      const s=start+32*rng(),x=road(s)+(rng()-.5)*175,d=Math.abs(offset(x,s))
      if(d<5.3||noise(x*.106,s*.081)<-.44||d<14&&rng()<.48)continue
      const h=3.1+Math.pow(rng(),.71)*11.6,w=h*(.73+rng()*.47)
      const y=ground(x,s)
      obj.position.set(x,y-.11,-s)
      obj.rotation.set(.078*(rng()-.5),rng()*6.28,.089*(rng()-.5))
      obj.scale.set(w,h,w);obj.updateMatrix()
      const tint=new T.Color().setRGB(.62+.62*rng(),.71+.45*rng(),.7+.55*rng())
      if(winter&&frost(x,s,d)>.5)tint.multiplyScalar(1.65)
      stands[d<20?0:1].push([obj.matrix.clone(),tint])
      contacts.stamp(x,s,w*.247,.72)
      if(d<40)obstacles.push({x,s,r:w*.024})
    }
    stands.forEach((trees,i)=>{
      if(!trees.length)return
      const mesh=new T.InstancedMesh(types[i],mat,trees.length)
      trees.forEach(([m,color],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,color)})
      mesh.castShadow=!i;mesh.receiveShadow=true
      mesh.userData={center:start+16,radius:i?264:165}
      mesh.name='Fir stand'
      scene.add(mesh)
    })
  }
}

// Shore distance is sampled from the same elevation function as the tires.
// The foam band follows each inlet as the wind shifts the short ripples.
export function ocean(scene,grain){
  const uniforms={time:{value:0},wave:{value:grain},dark:{value:0},source:{value:sunDir}}
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:`
      attribute float bed;
      varying vec3 surface;
      void main(){
        surface=vec3(position.xz,bed);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 surface;
      uniform sampler2D wave;
      uniform float time;
      uniform float dark;
      uniform vec3 source;
      void main(){
        vec2 p=surface.xy;
        vec3 eye=cameraPosition-vec3(p.x,0.,p.y);
        float d=length(eye);
        vec3 v=eye/d;
        vec4 a=texture2D(wave,p*vec2(.029,.015)+vec2(.014*time,.001*time));
        vec4 b=texture2D(wave,p*vec2(.094,.043)+vec2(-.018*time,.012*time));
        vec4 ripple=texture2D(wave,mat2(.21,.07,-.04,.19)*p+vec2(.014*time,-.03*time)+.07*b.r);
        float phase=1.7*p.x+.34*p.y+time*1.04+11.*a.r+4.*b.r;
        vec2 slope=(a.ba-.5)*.22+(b.ba-.5)*.26+(ripple.ba-.5)*.37;
        slope+=vec2(.033,.016)*cos(phase)+vec2(.006,.028)*sin(2.*p.y+time+7.*b.r);
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        float fresnel=pow(1.-max(0.,dot(v,n)),4.)*.73;
        float depth=surface.z+1.81*(a.r-.5)+.31*sin(phase);
        vec3 water=mix(vec3(.043,.38,.332),vec3(.006,.105,.159),smoothstep(0.,4.5,depth));
        vec3 haze=mix(vec3(1.28,1.1,.91),vec3(.065,.108,.19),dark);
        vec3 col=mix(water*(.49+.6*a.r+.4*b.r)*(mix(1.,.143,dark)),haze*vec3(.37,.62,.92),fresnel*.66);
        float foam=1.-smoothstep(.11,.93,depth+2.*(b.r-.5));
        col=mix(col,vec3(mix(.92,.164,dark)),foam);
        col+=vec3(1.,.89,.77)*pow(max(0.,dot(reflect(-v,n),source)),311.)*(mix(5.6,.94,dark));
        gl_FragColor=vec4(mix(col,haze,smoothstep(38.,341.,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  for(let start=-520;start<end+520;start+=256){
    const geo=new T.PlaneGeometry(884,256,196,64).rotateX(-Math.PI/2).translate(354,0,-start-128)
    const p=geo.attributes.position,bed=[]
    for(let i=0;i<p.count;i++)bed.push(p.getX(i)>86?9:clamp(-ground(p.getX(i),-p.getZ(i)),-3,9))
    geo.setAttribute('bed',new T.Float32BufferAttribute(bed,1))
    const sea=new T.Mesh(geo,mat)
    sea.name='Coastal waters'
    sea.userData={center:start+128,radius:860}
    scene.add(sea)
  }
  scene.userData.tide=dt=>uniforms.time.value+=dt
  scene.userData.lightSea=(dark,source)=>{
    uniforms.dark.value=dark
    uniforms.source.value=source
  }
}
