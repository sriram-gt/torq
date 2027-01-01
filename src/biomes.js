import {splitLine} from './lines.js'
import * as T from 'three'
import {base,clamp,random,noise,road,offset,ground,smooth,end} from './sim.js'
import {trail,winter} from './catalog.js'
import {frost} from './surfaces.js'
import {sprayMap} from './sprays.js'
import {sunDir} from './materials.js'

// Ragged granite ridgelines. Elevation, exposure and local slope determine
// how much snow lodges on a face. Simple distant geometry keeps the cost fixed.
export function ridges(scene){
  if(trail.terrain)return highlands(scene)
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

// Broad, overlapping foothills with an exposed rock band at the crest. Sample
// in world metres so the terrain across the valley stays fixed on hairpins.
function highlands(scene){
  const span=end+1380,shelf=trail.terrain==='shelf'
  const geo=new T.PlaneGeometry(1420,span,304,Math.ceil(span/4.8)).rotateX(-Math.PI/2)
  const p=geo.attributes.position,c=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),s=end/2-p.getZ(i)
    const side=Math.hypot(x,Math.max(s-end,-s,0))
    const rise=smooth(75,247,side),spine=smooth(170,460,side)
    const warp=22*noise(.0081*x,.011*s)
    const stone=1-Math.abs(noise(.0063*x+.84,.0057*s+.17))
    const saddle=noise((x+warp)*.009,.0084*s)
    const crags=8*noise(.037*x,.026*s)+3.1*noise(.071*x,.072*s)
    const datum=shelf?54+.051*s:trail.id==='ford'?11+.009*s:18+.031*s
    const h=datum-90+rise*(87+36*saddle+14*stone+crags)+spine*(19+72*stone+27*noise(.012*x,.012*s))
    p.setXYZ(i,x,h,-s)
    geo.attributes.uv.setXY(i,(x+.36*h)/38,(s+.62*h)/38)
    const rock=smooth(.49,.93,stone+crags*.027)*rise
    const tint=.73+.34*noise(.089*x,.066*s)+.26*saddle
    c.push(tint*(.048+.193*rock),tint*(.092+.132*rock),tint*(.063+.137*rock))
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
  geo.computeVertexNormals()
  const face=scene.userData.scans?.face
  const m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,map:face??null}))
  if(face)m.material.color.setRGB(5.8,6.3,6.7)
  m.name='Valley skyline'
  scene.add(m)
  if(shelf)valleyFirs(scene)
}

// Beyond the individual boughs, small clusters of offset crowns break up
// the sunlit slope. The buried skirts bridge the coarser far terrain mesh.
function valleyFirs(scene){
  const rng=random(811),matrix=new T.Matrix4(),v=new T.Vector3()
  const p=[],color=[],indices=[]
  for(let layer=0;layer<3;layer++){
    const bottom=layer*.27-.19,radius=.22-.04*layer
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3+layer*2.4,i=p.length/3
      p.push(Math.cos(a)*radius,bottom+rng()*.08,Math.sin(a)*radius,0,.51+.245*layer,0)
      color.push(.021,.042,.032,.073,.143,.095)
      indices.push(i,i+1,k===5?i-10:i+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  for(let start=-256;start<end+256;start+=128){
    const batch=new T.InstancedMesh(g,mat,1750)
    batch.count=0
    for(let i=0;i<1750;i++){
      const s=start+128*rng(),x=road(s)+76+154*rng()
      const cover=noise(.034*x,.032*s)+.37*noise(.139*x,.098*s)
      if(cover<-.19||cover<rng()*.55-.25)continue
      const h=6.1+rng()*7.1
      matrix.makeRotationY(6.28*rng()).scale(v.set(h,h,h)).setPosition(x,ground(x,s)-1.1,-s)
      batch.setMatrixAt(batch.count++,matrix)
    }
    batch.name='Valley firs'
    batch.userData={center:start+64,radius:373}
    scene.add(batch)
  }
}

// Overlapping sprays with a bright leading edge, drooping tips and deep shade
// at the trunk. All firs in a stand share one of two instanced meshes.
export function fir(rng,near,atlas){
  const p=[],c=[],index=[],uv=[]
  function point(x,y,z,r,g,b){p.push(x,y,z);c.push(r,g,b);return p.length/3-1}
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    for(const [y,r] of [[-.17,.023],[.89,.006]]){
      if(atlas){
        point(r*Math.cos(a),y,r*Math.sin(a),.89,.87,.78)
        uv.push(.005+.11*(j%4)/3,y<0?.008:.993)
      }else{
        point(r*Math.cos(a),y,r*Math.sin(a),.14,.068,.032)
        uv.push(.018,.026)
      }
    }
    const k=2*j,l=(k+2)%16
    index.push(k,k+1,l,l,k+1,l+1)
  }
  const tiers=atlas?(near?21:11):near?15:8,arms=near?9:6
  for(let i=0;i<tiers;i++){
    const t=i/tiers
    for(let j=0;j<arms;j++){
      const a=(j+.46*rng())*Math.PI*2/arms+i*1.7
      const r=(.202-.178*t)*(.65+.61*rng()),y=.157+t*.828+rng()*.067
      const u=Math.cos(a),v=Math.sin(a),shade=(.6+.48*t)*(.71+.42*rng())
      // Alternate the pitch and twist of neighbouring boughs. Each half
      // folds down from a ridge, with an irregular skirt of hanging tips.
      const fall=(.042+.063*(1-t))*(.85+.33*Math.sin(7*a+i))
      const tilt=.14*Math.sin(13*a),breadth=near?.45:.62
      function leaf(d,w,h,f){
        const col=f*shade
        uv.push(atlas?.5625+.435*w:.5+.5*w,d)
        if(atlas)return point((u*d-v*w*breadth)*r,y+(.43-d)*fall+(h+w*tilt)*r,(v*d+u*w*breadth)*r,
          col*.99,col*1.26,col*1.53)
        const cap=winter?(trail.id==='summit'?.84:.39)*shade*(h<0?.38:1):0
        const width=w*breadth
        return point((u*d-v*width)*r,y+(.43-d)*fall+(h+w*tilt)*r,(v*d+u*width)*r,
          .11*col+cap,.235*col+cap*1.04,.094*col+cap*1.14)
      }
      const base=leaf(0,0,0,.34),tip=leaf(1,0,.046,1.67)
      for(const side of [-1,1]){
        const root=leaf(0,side,-.17,.64)
        const end=leaf(1,side,-.21,1.14)
        if(side<0)index.push(base,tip,end,base,end,root)
        else index.push(base,end,tip,base,root,end)
      }
      if(near){
        const shadow=leaf(0,.03,-.02,.41)
        const low=leaf(1,.09,-.38,.77)
        const a=leaf(.17,-.93,-.21-rng()*.09,.83)
        const b=leaf(.14,.93,-.18-rng()*.09,.98)
        index.push(shadow,low,a,shadow,b,low)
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
  const atlas=scene.userData.scans?.foliage
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:atlas??sprayMap('fir'),alphaTest:atlas?.235:.35})
  mat.name='Silver fir'
  const types=[fir(rng,true,atlas),fir(rng,false,atlas)]
  for(let start=-80;start<end+80;start+=32){
    const stands=[[],[]]
    for(let i=0;i<167;i++){
      const s=start+32*rng(),x=road(s)+(rng()-.5)*175,d=Math.abs(offset(x,s))
      if(d<5.3+(atlas?Math.abs(splitLine(s))*.6:0)||noise(x*.106,s*.081)<-.44||d<14&&rng()<.48)continue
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
export function ocean(scene,grain,shoals=[]){
  const uniforms={time:{value:0},storm:{value:0},wave:{value:grain},dark:{value:0},source:{value:sunDir}}
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:`
      attribute float bed;
      uniform float time;
      varying vec3 surface;
      void main(){
        surface=vec3(position.xz,bed);
        vec3 p=position;
        p.y+=.19*sin(dot(p.xz,vec2(.28,.086))+time*1.59)+.0855*sin(dot(p.xz,vec2(.23,-.39))+time*2.05);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 surface;
      uniform sampler2D wave;
      uniform float time;
      uniform float dark,storm;
      uniform vec3 source;
      void main(){
        vec3 eye=cameraPosition-vec3(surface.x,0.,surface.y);
        vec2 p=surface.xy;
        float distanceToEye=max(.001,length(eye));
        vec3 v=eye/distanceToEye;
        vec4 a=texture2D(wave,p*vec2(.021,.014)+vec2(.009,.001)*time);
        vec4 b=texture2D(wave,p*vec2(.078,.047)+vec2(-.013,.009)*time);
        vec4 c=texture2D(wave,mat2(.21,.07,-.04,.19)*p+vec2(.014,-.03)*time+.07*b.r);
        float roll=dot(p,vec2(.28,.086))+time*1.59;
        float crossSea=dot(p,vec2(.23,-.39))+time*2.05;
        float breaker=sin(roll)+.45*sin(crossSea);
        float depth=surface.z+.19*breaker+1.46*(a.r-.5);
        float fine=1.0-smoothstep(.09,.78,fwidth(p.x)+fwidth(p.y));
        vec2 slope=vec2(.0532,.01634)*cos(roll)+vec2(.01967,-.03335)*cos(crossSea)
              +(a.ba-.5)*.24+(b.ba-.5)*.26+(c.ba-.5)*.41*fine;
        vec3 n=normalize(vec3(-slope.x,1.0,-slope.y));
        vec3 reflected=reflect(-v,n);
        float fresnel=.021+.979*pow(1.0-clamp(dot(v,n),0.0,1.0),5.0);
        float path=max(0.0,depth)/max(.38,v.y);
        vec3 water=mix(vec3(.006,.073,.119),vec3(.035,.46,.393),exp(-.14*path));
        float luminous=mix(1.0,.128,dark)*(1.0-.61*storm);
        float sun=clamp(dot(-v,source),0.0,1.0);
        float nearSun=pow(sun,4.0);
        vec3 lit=mix(vec3(.76,.90,1.04),vec3(1.72,1.26,.89),nearSun)
          +vec3(1.0,.78,.51)*.33*pow(sun,8.0);
        vec3 horizon=mix(lit,vec3(.065,.108,.19),dark)
          +vec3(1.26,.34,.066)*4.0*dark*(1.0-dark)*(.14+.86*nearSun);
        vec3 haze=mix(horizon,vec3(.52,.63,.75)*(1.0-.93*dark),storm);
        vec3 sky=mix(haze,vec3(.07,.26,.51)*luminous,smoothstep(.0,.6,reflected.y));
        vec3 waterLight=water*(.59+.63*a.r+.26*b.r+.093*breaker)*luminous;
        vec3 col=mix(waterLight,sky*(.36+.36*clamp(reflected.y,0.0,1.0)),fresnel);
        // Whitewater breaks over shoals and wraps around the actual stack footprints.
        float wash=depth+.73*sin(2.45*depth+1.64*time+4.0*a.r)+2.8*(b.r-.5);
        float crest=smoothstep(1.13,1.54,breaker+.54*(b.r-.5)+.53*(a.r-.5));
        float lace=smoothstep(.23,.72,c.r+.31*(b.r-.5));
        float foam=(1.0-smoothstep(.36,3.25,wash))*(.49+.51*lace)+crest*(.02+.33*lace)*smoothstep(.32,.69,a.r);
        col=mix(col,vec3(.84,.96,1.0)*luminous,clamp(foam,0.0,1.0));
        float glint=clamp(dot(reflected,source),0.0,1.0);
        col+=mix(vec3(1.0,.84,.64),vec3(.57,.76,1.0),dark)*
              (pow(glint,256.0)*4.5+pow(glint,46.0)*.36)*(1.0-.85*storm)*(1.0-.61*dark);
        gl_FragColor=vec4(mix(col,haze,smoothstep(64.0,462.0,distanceToEye)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  scene.userData.cabinSeal?.clipWater(mat)
  for(let start=-520;start<end+520;start+=256){
    // Concentrate samples in the first 200 m and stretch the far grid into haze.
    const nx=196,nz=88
    const geo=new T.PlaneGeometry(1,256,nx,nz).rotateX(-Math.PI/2).translate(0,0,-start-128)
    const p=geo.attributes.position,bed=new Float32Array(p.count)
    for(let i=0;i<p.count;i++){
      const col=i%(nx+1),x=-88+col*1.6+Math.max(0,col-165)**2*.6
      p.setX(i,x)
      bed[i]=x>86?9:clamp(-ground(x,-p.getZ(i)),-3,9)
    }
    // Stamp the same oriented footprints as the basalt fins. Extend the
    // apron beyond the waterline so displaced waves break against the rock.
    for(const {x,s,rx,rz,angle} of shoals){
      const radius=Math.max(rx,rz)*1.45+8
      if(s+radius<start||s-radius>start+256)continue
      const ca=Math.cos(angle),sa=Math.sin(angle)
      const row=(start+256-s)*nz/256
      const l=Math.max(0,Math.floor((x-radius+88)/1.6)),r=Math.min(nx,Math.ceil((x+radius+88)/1.6))
      for(let j=Math.max(0,Math.floor(row-radius*nz/256));j<=Math.min(nz,row+radius*nz/256);j++){
        for(let k=l;k<=r;k++){
          const i=j*(nx+1)+k,dx=p.getX(i)-x,dz=p.getZ(i)+s
          const a=(dx*ca+dz*sa)/rx,b=(dz*ca-dx*sa)/rz
          const shore=(Math.hypot(a,b)-1.09)*Math.min(rx,rz)
          bed[i]=Math.min(bed[i],Math.max(-2,shore*.76))
        }
      }
    }
    geo.setAttribute('bed',new T.Float32BufferAttribute(bed,1))
    const sea=new T.Mesh(geo,mat)
    sea.name='Coastal waters'
    sea.userData={center:start+128,radius:860}
    scene.add(sea)
  }
  scene.userData.tide=dt=>uniforms.time.value+=dt
  scene.userData.lightSea=(dark,source,rain)=>{
    uniforms.storm.value=rain
    uniforms.dark.value=dark
    uniforms.source.value=source
  }
}
