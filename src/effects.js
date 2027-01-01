import * as T from 'three'
import {clamp,ground,noise,random,smooth} from './sim.js'
import {makeTracks} from './tracks.js'
import {forest,coast,vehicle} from './catalog.js'

const surface={
  // imprint strength, airborne fines, thrown stones, coating, dust colour
  dirt:   {print:.87,dust:1,   chips:.15,soil:1,   tint:new T.Color(0xe4ae82)},
  gravel: {print:.66,dust:.68, chips:1,  soil:.64, tint:new T.Color(0xd7b397)},
  sand:   {print:1,  dust:1.52,chips:.03,soil:1.31,tint:new T.Color(0xf4cb92)},
  rock:   {print:.12,dust:.13, chips:.08,soil:.09, tint:new T.Color(0xc68f74)}
}

if(forest||coast)for(const material of Object.values(surface)){
  material.tint.lerp(new T.Color(forest?0x85755d:0xb9b4a4),.79)
  material.dust*=forest?.42:.74
}

surface.snow={print:1,dust:1.28,chips:.03,soil:.41,tint:new T.Color(0xd8edff)}
surface.ice={print:.08,dust:.11,chips:0,soil:0,tint:new T.Color(0xc2e7f9)}

// A shared texture stores fine specks, low-frequency streaks and the soft,
// irregular silhouette of an airborne puff. Only generated at startup.
const mudColor=new T.Color(0x633d25),sprayColor=new T.Color(0xacc4cf)
function dustMap(){
  const n=128,bytes=new Uint8Array(n*n*4),rnd=random(4614)
  for(let i=0;i<n*n;i++){
    const u=(i%n+.5)/n,v=(Math.floor(i/n)+.5)/n
    const r=Math.hypot(2*u-1,2*v-1)
    const f=.48*noise(5*u,5*v)+.26*noise(11*u,11*v)+.17*noise(26*u,26*v)+.09*noise(57*u,57*v)
    bytes[i*4]=255*rnd()
    bytes[i*4+1]=255*clamp(.5+f*(1-smooth(.35,.5,Math.max(Math.abs(u-.5),Math.abs(v-.5)))))
    bytes[i*4+2]=255*clamp((1-smooth(.03,.98,r))*(.68+.72*f))
    bytes[i*4+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// The batched body mesh is authored in vehicle space. The four accumulation
// channels remain fixed to the corresponding corners as the body articulates.
function coatPanels(truck,map){
  const deposits={value:new T.Vector4(0,0,0,0)}
  const panels=new Set(['Saffron enamel','Body enamel','Powder coat','Graphite','Steel','Gasket','Rubber','Recovery'])
  truck.getObjectByName('Body_mesh').traverse(obj=>{
    if(!obj.isMesh||!panels.has(obj.material.name))return
    // Some panels share materials with suspension links and the spare.
    const source=obj.material, mat=obj.material=source.clone()
    mat.panelCoating={map,deposits}
    const key=source.customProgramCacheKey(),compile=source.onBeforeCompile
    mat.customProgramCacheKey=()=>key+'-panel-dust'
    mat.onBeforeCompile=(shader,renderer)=>{
      compile.call(mat,shader,renderer)
      shader.uniforms.soilTint={value:mat.panelCoating.film}
      shader.uniforms.soilAmount=deposits
      shader.uniforms.soilMap={value:map}
      const vary='varying vec3 panelPoint;\n'
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npanelPoint=position;')
      shader.fragmentShader=vary+'uniform vec4 soilTint; uniform vec4 soilAmount; uniform sampler2D soilMap;\n'+shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        vec3 pDust=panelPoint;
        vec2 axles=mix(soilAmount.xy,soilAmount.zw,smoothstep(-.35,1.2,pDust.z));
        float deposit=mix(axles.x,axles.y,smoothstep(-.5,.5,pDust.x));
        vec2 sheet=vec2(pDust.z+.87*pDust.x,pDust.y+.16*pDust.z+.13*pDust.x);
        vec2 dust=texture2D(soilMap,sheet*vec2(.5,1.47)).rg;
        vec2 grains=texture2D(soilMap,sheet*vec2(1.89,1.21)).rg;
        float arches=1.-smoothstep(.4,1.,abs(abs(pDust.z)-1.5));
        float line=.41+deposit*.8+.24*arches+.44*(dust.y-.5)+.28*(grains.y-.5);
        float specks=smoothstep(.61,.93,grains.x*.76+dust.x*.24);
        float mask=1.-smoothstep(line-.28,line+.27,pDust.y-.36*specks);
        float coating=min(.96,deposit*(.13+.69*mask+.31*specks*mask));
        vec3 earth=soilTint.rgb*(.63+.52*dust.y+.27*grains.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,earth,coating);
        roughnessFactor=mix(roughnessFactor,.94-.51*soilTint.a,coating);
        metalnessFactor*=1.-coating;`)
    }
  })
  return deposits.value
}

function clouds(scene,map,limit){
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geo.instanceCount=0
  function attribute(name,n){
    const a=new T.InstancedBufferAttribute(new Float32Array(limit*n),n).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name,a)
    return a
  }
  const center=attribute('centerSize',4),color=attribute('tintAlpha',4),rotation=attribute('turn',2)
  const mat=new T.ShaderMaterial({
    uniforms:{dustMap:{value:map},dustLight:{value:new T.Color()}},transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 centerSize,tintAlpha;
      attribute vec2 turn;
      varying vec4 shade; varying vec2 sampleUV;
      void main(){
        vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
        vec2 q=mat2(turn.x,turn.y,-turn.y,turn.x)*position.xy;
        float nearFade=smoothstep(.55,2.9,-p.z);
        p.xy+=q*centerSize.w*vec2(1.09,.83)*sqrt(nearFade);
        shade=tintAlpha;
        shade.a*=nearFade;
        sampleUV=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform sampler2D dustMap;
      uniform vec3 dustLight;
      varying vec4 shade; varying vec2 sampleUV;
      void main(){
        vec3 t=texture2D(dustMap,sampleUV).rgb;
        gl_FragColor=vec4(shade.rgb*dustLight*(.88+t.g*.34),shade.a*t.b);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Windblown dust'
  mesh.frustumCulled=false;mesh.visible=false
  scene.add(mesh)
  function write(i,p,t,clearance){
    // A rotated corner can reach half a diagonal times the horizontal stretch.
    const radius=Math.min(p.size*(.47+2.35*t),clearance*Math.SQRT2/1.09)
    const opacity=p.alpha*(1-t)*(1-t)*smooth(.01,.105,t)
    center.setXYZW(i,p.x,p.y,-p.s,radius)
    rotation.setXY(i,Math.cos(p.angle),Math.sin(p.angle))
    color.setXYZW(i,p.tint.r,p.tint.g,p.tint.b,opacity)
  }
  function commit(count){
    geo.instanceCount=count
    mesh.visible=count>0
    if(count)center.needsUpdate=rotation.needsUpdate=color.needsUpdate=true
  }
  return {write,commit}
}

function gravel(scene,limit){
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),limit)
  const stone=new T.Object3D(),color=new T.Color()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Kicked gravel'
  mesh.frustumCulled=false;mesh.visible=false
  scene.add(mesh)
  function write(i,p,t){
    const r=p.size*(1-smooth(.7,1,t))
    stone.position.set(p.x,p.y,-p.s)
    stone.scale.set(r,.61*r,.83*r)
    stone.rotation.set(p.angle,p.angle*.81,p.angle*.26)
    stone.updateMatrix()
    mesh.setMatrixAt(i,stone.matrix)
    mesh.setColorAt(i,color.copy(p.tint).multiplyScalar(p.alpha))
  }
  function commit(count){
    mesh.count=count;mesh.visible=count>0
    if(count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
  return {write,commit}
}

export function makeEffects(scene,truck,tracks=makeTracks(scene)){
  const seal=scene.userData.cabinSeal
  const map=dustMap(),dirt=coatPanels(truck,map)
  const puffs=Array.from({length:144},()=>({life:0}))
  const chips=Array.from({length:92},()=>({life:0}))
  const dust=clouds(scene,map,puffs.length),stones=gravel(scene,chips.length)
  const wheels=Array.from({length:4},()=>({dust:0,stone:0}))
  let nextDust=0,nextChip=0,time=0,rnd=random(371)
  let contacts
  function reset(full){
    tracks.reset(full)
    for(const w of wheels)w.dust=w.stone=0
    for(const p of puffs)p.life=0
    for(const p of chips)p.life=0
    nextDust=nextChip=0
    dust.commit(0);stones.commit(0)
    if(full){dirt.setScalar(0);time=0;rnd=random(371)}
  }
  function step(car,dt){
    // An automatic out-of-bounds recovery also creates a new contact set.
    if(contacts!==car.contacts){
      if(contacts)reset(false)
      contacts=car.contacts
    }
    const sn=Math.sin(car.angle),cs=Math.cos(car.angle)
    for(let i=0;i<4;i++){
      const w=car.contacts[i],meter=wheels[i],surfaceType=surface[w.surface]
      const x=car.x+cs*w.right+sn*w.forward,s=car.s+cs*w.forward-sn*w.right
      const angle=car.angle+w.steer
      const load=clamp(w.load/5925,0,2.5)
      const slip=clamp(w.slip,0,1)
      tracks.stamp(i,w,x,s,angle,(surfaceType.print+.31*w.mud)*clamp(Math.sqrt(load)*.93+slip*.18))
      if(!w.grounded)continue
      const speed=Math.hypot(car.speed-car.yaw*w.u,car.slide+car.yaw*w.v)
      const spin=w.omega*vehicle.radius
      const churn=Math.max(speed,Math.abs(spin))*(1+slip*1.4)
      const impact=clamp((load-1.25)*.61+Math.max(0,w.compression-.08)*2.9)
      const work=Math.max(0,churn-.38)*clamp(Math.sqrt(load),0,1.32)+impact*6
      if(work<=0)continue
      const amount=dirt.getComponent(i)
      dirt.setComponent(i,amount+(1-amount)*work*(surfaceType.soil+3*w.mud)*dt*.0042)
      const spray=w.surface==='snow'?.42+1.7*w.powder:1
      meter.dust+=dt*(surfaceType.dust*spray*(1-w.wet)+w.wet*.64)*Math.min(33,work*1.12)
      meter.stone+=dt*(surfaceType.chips+1.7*w.mud)*Math.min(31,work*.92)
      if(meter.dust<1&&meter.stone<1)continue
      const a=Math.sin(angle),b=Math.cos(angle)
      const dir=Math.sign(Math.abs(spin)>.45?spin:car.speed)||1
      const kick=clamp(work/18)
      for(let j=0;j<2;j++){
        const solid=j===1
        if(solid?meter.stone<1:meter.dust<1)continue
        const p=solid?chips[nextChip++%chips.length]:puffs[nextDust++%puffs.length]
        if(solid)meter.stone--;else meter.dust--
        const side=(rnd()-.5)*.32,back=dir*(.11+rnd()*.15)
        const lateral=(rnd()-.5)*2.6+w.u*(.45+kick)+car.slide*.22
        const trail=-dir*(.41+kick*2.6)*(.42+rnd())
        p.x=x+b*side-a*back;p.s=s-a*side-b*back;p.y=w.terrain+(solid?.11:.21)
        p.vx=lateral*b+trail*a;p.vs=trail*b-lateral*a
        p.vy=solid?.97+rnd()*(1.34+2.2*kick):.61+rnd()*(.72+kick)
        p.age=0;p.life=solid?.76+rnd()*.53:1.17+rnd()*.59
        p.angle=rnd()*6.28;p.turn=(rnd()-.5)*(solid?51:2.3)
        p.size=solid?.014+rnd()*.033:.68+rnd()*.58+slip*.32
        p.alpha=solid?.13+rnd()*.39:(.19+.17*kick+slip*.12)*(.76+rnd()*.35)
        p.tint=surfaceType.tint
        if(w.wet>.32){
          p.tint=solid||w.mud>.51?mudColor:sprayColor
          p.life*=solid?.8:.36
          p.size*=solid?1+1.35*w.mud:.57
          p.vy+=kick*.85
          p.vs-=dir*cs*kick*2
          p.vx-=dir*sn*kick*2
        }
        p.bounced=false
      }
    }
  }
  function update(car,dt){
    time+=dt
    const wind=.93+.61*Math.sin(time*.84)+.29*Math.cos(time*1.57)
    const drag=1-Math.exp(-2.4*dt)
    let count=0
    for(const p of puffs){
      if(!p.life)continue
      p.age+=dt
      if(p.age>=p.life){p.life=0;continue}
      p.vx+=drag*(wind+.38*Math.sin(.42*p.s+time)-p.vx)
      p.vs+=drag*(.49*Math.cos(.37*p.x+time)-p.vs)
      p.vy+=drag*(.36-p.vy)
      p.x+=dt*p.vx;p.s+=dt*p.vs;p.y+=dt*p.vy;p.angle+=dt*p.turn
      // Fully dispersed puffs otherwise consume the most screen space.
      const clearance=seal?seal.clearance(p):Infinity
      if(clearance>0&&p.age<p.life*.9)dust.write(count++,p,p.age/p.life,clearance)
      else p.life=0
    }
    dust.commit(count)
    count=0
    for(const p of chips){
      if(!p.life)continue
      p.age+=dt
      if(p.age>=p.life){p.life=0;continue}
      p.x+=dt*p.vx;p.s+=dt*p.vs;p.angle+=dt*p.turn
      p.y+=dt*(p.vy-4.905*dt);p.vy-=9.81*dt
      const floor=ground(p.x,p.s)+p.size*.78
      if(p.y<floor){
        if(p.bounced||p.vy>0){p.life=0;continue}
        p.bounced=true;p.y=floor
        p.vx*=.57;p.vs*=.57;p.vy*=-.33;p.turn*=.56
      }
      if(seal&&seal.clearance(p)<p.size){p.life=0;continue}
      stones.write(count++,p,p.age/p.life)
    }
    stones.commit(count)
  }
  return {step,update,reset}
}
