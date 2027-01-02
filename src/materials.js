import * as T from 'three'
import {forest,coast,winter,trail} from './catalog.js'
import {clamp,mix,random,end} from './sim.js'

function texture(data,w,h,format=T.RGBAFormat){
  const t=new T.DataTexture(data,w,h,format)
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}

// One seamless, linear texture for the entire valley. R stores fractal noise,
// G stores stone / sand albedo, BA store the two signed slopes of the relief.
// Baking slopes avoids several dependent height fetches per shaded pixel.
export function grainTexture(){
  const n=512,mask=n-1,rnd=random(68182)
  const noise=new Float32Array(n*n),height=new Float32Array(n*n),tone=new Float32Array(n*n)
  const data=new Uint8Array(n*n*4)
  for(let size=4,amp=.32;size<=256;size*=2,amp*=.58){
    const grid=Float32Array.from({length:size*size},()=>rnd()*2-1)
    for(let y=0,i=0;y<n;y++){
      const a=y*size/n,j=Math.floor(a),t=a-j,v=t*t*(3-2*t)
      const row=j*size,next=(j+1)%size*size
      for(let x=0;x<n;x++,i++){
        const b=x*size/n,k=Math.floor(b),l=(k+1)%size,s=b-k,u=s*s*(3-2*s)
        const f=mix(mix(grid[row+k],grid[row+l],u),mix(grid[next+k],grid[next+l],u),v)
        noise[i]+=f*amp
        height[i]+=f*(size<32?.35:.12)
        tone[i]+=f*(size<32?.025:.068)
      }
    }
  }
  // Embedded chips have shallow rims, a darker contact ring and a chipped dome.
  for(let i=0;i<5400;i++){
    const x=rnd()*n|0,y=rnd()*n|0,r=1+Math.pow(rnd(),4)*7
    const a=rnd()*Math.PI,c=Math.cos(a)/r,s=Math.sin(a)/r,b=1.04+rnd()*.86
    const value=(rnd()-.44)*.49,w=Math.ceil(r*1.2)
    for(let j=-w;j<=w;j++)for(let k=-w;k<=w;k++){
      const t=((x+k)&mask)+n*((y+j)&mask)
      const q=(k*c+j*s)**2+((j*c-k*s)*b)**2+rnd()*.21
      if(q>1.36)continue
      const f=clamp((1.36-q)*2.7)
      height[t]+=r*.19*Math.min(.7,Math.max(0,1-q))
      tone[t]=mix(tone[t],value-.21*clamp((q-.6)*2.9),f*.91)
    }
  }
  for(let i=0;i<height.length;i++){
    const grit=rnd()-.5
    height[i]+=grit*.19
    tone[i]+=grit*.225
  }
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
    const dx=height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)]
    const dy=height[((y-1)&mask)*n+x]-height[((y+1)&mask)*n+x]
    data[i*4]=clamp(.5+noise[i])*255
    data[i*4+1]=clamp(.5+tone[i])*255
    data[i*4+2]=clamp(.5+dx*.93)*255
    data[i*4+3]=clamp(.5+dy*.93)*255
  }
  const t=texture(data,n,n)
  // Retain the original height, independent of the baked slope and albedo.
  const displacement=texture(Uint8Array.from(height,h=>255*clamp(.31+h*.84)),n,n,T.RedFormat)
  displacement.wrapS=displacement.wrapT=T.RepeatWrapping
  t.userData.heightMap=displacement
  t.name='Desert grain and relief'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  return t
}

// Soft contact occlusion is stable even outside the moving sun shadow volume.
// Metres map to 6 texels and tile edges stay white for the distant terrain.
export function contactField(){
  const scale=end>500?.875:6,w=192*scale,h=Math.ceil((end+64)*scale),data=new Uint8Array(w*h).fill(255)
  function stamp(x,s,r,strength){
    const u=(x+96)*scale,v=(s+50)*scale,d=Math.max(1,r*scale),inv=1/(d*d)
    const xmax=Math.min(w-2,u+d),ymax=Math.min(h-2,v+d)
    for(let j=Math.max(1,Math.ceil(v-d));j<=ymax;j++)for(let i=Math.max(1,Math.ceil(u-d));i<=xmax;i++){
      const a=1-((i-u)**2+(j-v)**2)*inv
      if(a>0)data[j*w+i]=Math.max(82,data[j*w+i]*(1-strength*a*a))
    }
  }
  const map=texture(data,w,h,T.RedFormat)
  map.name='Static terrain occlusion'
  return {map,stamp,length:end+64}
}

export function trailMaterial(grain,contacts,scans){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95})
  if(winter)mat.defines.WINTER=1
  if(forest||coast)mat.defines[forest?'PINE':'BASALT']=1
  mat.water={value:new T.Vector3()}
  mat.name='Trail • clay, sand, gravel and slickrock'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grainMap={value:grain}
    shader.uniforms.storm=mat.water
    if(scans){
      for(const name of ['trail','relief','bank','bankNormal'])shader.uniforms['sample_'+name]={value:scans[name]}
      shader.vertexShader='attribute vec2 shore; varying vec2 shoreline;\n'+shader.vertexShader.replace('#include <project_vertex>','shoreline=shore;\n#include <project_vertex>')
      shader.fragmentShader='varying vec2 shoreline; uniform sampler2D sample_trail,sample_relief,sample_bank,sample_bankNormal;\n'+shader.fragmentShader
    }
    shader.uniforms.contactMap={value:contacts.map}
    const vary=(winter?'varying float snowPack;\n':'')+'varying vec2 retention; varying float coverage; varying vec4 pathCoord; varying vec3 materialField;\n'
    shader.vertexShader=vary+(winter?'attribute float deposit;\n':'')+'attribute vec2 soilWater; attribute float frost; attribute float lane; attribute vec3 weights;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      pathCoord=vec4(position.x,-position.z,position.y,lane);
      ${winter?'snowPack=deposit;':''}
      materialField=weights;coverage=frost;retention=soilWater;`)
    shader.fragmentShader=vary+'uniform vec3 storm; uniform sampler2D grainMap; uniform sampler2D contactMap;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 st=pathCoord.xy;
      float y=st.y;
      vec4 large=texture2D(grainMap,st*.013);
      vec4 soil=texture2D(grainMap,st*.078);
      vec4 chips=texture2D(grainMap,st*.265+soil.r*.031);
      vec4 fine=texture2D(grainMap,mat2(.73,.57,-.57,.73)*st);
      float skyAccess=texture2D(contactMap,(st+vec2(96.,50.))/vec2(192.,${contacts.length.toFixed(2)})).r;
      float speckle=soil.r*.6+chips.r*.4-.5;
      float d=abs(pathCoord.w+.074*sin(y*.76)+.1*sin(y*.36)+.21*speckle);
      float edge=smoothstep(2.72,3.77,d+1.63*speckle+.73*(large.r-.5));
      float rut=1.-smoothstep(.076,.415,abs(d-1.035)+.19*(fine.r-.5));
      float scour=texture2D(grainMap,vec2(pathCoord.w*.84,y*.094)).r-.5;
      float outer=1.-smoothstep(.01,.34,abs(d-1.85+.22*sin(y*.45)));
      float nearFade=1.-smoothstep(5.,22.,vViewPosition.z);
      float tread=smoothstep(.14,.78,sin(39.*y-12.*abs(d-1.04)+fine.r*2.))*nearFade;
      float sand=materialField.x,gravel=materialField.y,stone=materialField.z;
      float clay=max(0.,1.-sand-gravel-stone);
      float band=pathCoord.z+soil.r*.21+large.r*1.8+st.x*.082-y*.053;
      vec4 seams=texture2D(grainMap,vec2(st.x*.034,band*.315));
      float split=1.-smoothstep(.014,.065,abs(seams.r-.51));
      float vein=clamp(1.+(seams.r-.5)*.59-.18*split,.58,1.32);
      vec3 colorClay=mix(vec3(.46,.208,.099),vec3(.336,.133,.06),edge);
      vec3 colorSand=vec3(.651,.395,.197)*(1.+.21*speckle);
      vec3 colorGravel=mix(vec3(.335,.215,.148),vec3(.392,.19,.096),edge);
      vec3 colorRock=vec3(.397,.162,.084)*vein;
      vec3 bed=clay*colorClay+sand*colorSand+gravel*colorGravel+stone*colorRock;
      #if defined(PINE) || defined(BASALT)
        float peat=smoothstep(.26,.73,soil.r*.63+chips.r*.37);
        vec3 grass=mix(vec3(.049,.077,.019),vec3(.196,.223,.057),peat);
        #ifdef PINE
          vec3 loam=vec3(.192,.108,.053)*(.74+.52*peat);
          bed=loam*clay+vec3(.36,.237,.121)*sand+vec3(.223,.174,.131)*gravel+vec3(.23,.237,.221)*stone*vein;
          float wet=(1.-smoothstep(.26,.55,soil.r*.53+chips.r*.3+.17*large.r-.12*rut))*(1.-edge);
        #else
          vec3 loam=vec3(.275,.208,.119);
          bed=loam*clay+vec3(.57,.402,.216)*sand+vec3(.272,.246,.207)*gravel+vec3(.135,.133,.14)*stone*vein;
          float wet=1.-smoothstep(.4,2.,pathCoord.z);
          grass*=vec3(1.5,1.37,1.13);
        #endif
        float turf=edge*smoothstep(.24,.57,soil.r+speckle*.61)*(1.-stone*.66);
        bed=mix(bed,grass,turf)*(1.-.41*wet);
      #endif
      #ifdef WINTER
        float ice=smoothstep(1.1,1.9,coverage);
        float snow=smoothstep(.15,.86,coverage);
        float veinIce=1.-smoothstep(.004,.022,abs(soil.r+.06*chips.r-.52));
        float loose=smoothstep(.025,.56,snowPack);
        float wind=sin(dot(st,vec2(8.6,3.7))+soil.r*3.+large.r*16.);
        vec3 powder=mix(vec3(.43,.56,.69),vec3(.94,.963,1.),clamp(.15+large.r*.45+loose*.53,0.,1.));
        powder*=1.+.048*wind*loose*(1.-smoothstep(9.,37.,vViewPosition.z));
        vec3 glaze=vec3(.066,.172,.258)+.12*large.r+.15*veinIce
          +smoothstep(.1,.28,scour)*rut*.21+edge*.09;
        bed=mix(bed,mix(powder,glaze,ice),snow);
        wet=mix(wet,ice,snow);
      #endif
      ${scans?`
      vec2 scanUV=st*.291+soil.r*.014;
      vec2 bankUV=st*.19+large.g*.027;
      float grassBlend=smoothstep(.12,.89,shoreline.x+speckle*.59);
      wet=max(shoreline.y,.12*wet);
      vec3 albedo=mix(texture2D(sample_trail,scanUV).rgb*1.14,texture2D(sample_bank,bankUV).rgb*vec3(.83,1.04,.74),grassBlend);
      bed=albedo*(1.-.42*wet)*(.86+.27*large.g);
      `:''}
      float water=min(1.,storm.y*retention.x);
      float mud=smoothstep(.13,.82,water)*retention.y;
      float wetFilm=min(1.,water*(.52+.48*retention.y)+.28*storm.x);
      float pools=smoothstep(.465,.695,water+.38*speckle+.096*rut)
        *smoothstep(.16,.68,retention.y)*smoothstep(.24,.58,storm.y);
      bed=mix(bed,vec3(.112,.056,.026)*(.67+.63*soil.r),mud*.91)*(1.-.38*wetFilm);
      bed=mix(bed,vec3(.067,.058,.042)+.025*soil.r,pools);
      float tracks=(rut*(.28+.17*tread+.36*scour)+.11*outer)*(1.-.72*stone);
      float shade=(1.+(large.r-.5)*.36+speckle*.69)*(1.-tracks)*(1.-.126*edge);
      float flecks=(chips.g-.5)*(.69+gravel*1.13-sand*.43)+(fine.g-.5)*(.79-sand*.28);
      diffuseColor.rgb*=bed*shade*skyAccess*max(.36,1.+flecks*(1.-.81*pools));
      vec2 relief=(chips.ba-.5)*(.71+gravel*.96-sand*.47)+(soil.ba-.5)*(.31+.42*stone);
      relief+=mat2(.73,-.57,.57,.73)*(fine.ba-.5)*.44;
      relief.y+=(seams.a-.5)*stone*.62;
      ${scans?`
      relief=.36*relief+.91*(mix(texture2D(sample_relief,scanUV).rg,texture2D(sample_bankNormal,bankUV).rg,grassBlend)-.5);`:''}
      `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(.87+.09*sand+.045*gravel-.22*stone-.13*tracks
        +.14*(chips.g-.5)+.11*split*stone,.52,1.);
      #if defined(PINE) || defined(BASALT)
        roughnessFactor=mix(roughnessFactor,.245,wet);
        relief*=1.-.66*wet;
        #ifdef WINTER
          roughnessFactor=mix(roughnessFactor,.103+.13*scour,ice);
        #endif
      #endif
      roughnessFactor=mix(roughnessFactor,.27,wetFilm*.83);
      roughnessFactor=mix(roughnessFactor,.078,pools);
      relief*=1.-.96*pools;
      #ifndef WINTER
        vec2 cell=st*1.73;
        float seed=fract(sin(dot(floor(cell),vec2(17.17,37.21)))*317.5);
        vec2 localDrop=fract(cell)-.5+(vec2(seed,fract(seed*43.))-.5)*.22;
        float age=fract(storm.z*1.83+seed*8.);
        float delta=length(localDrop)-age*.31;
        float ring=sin(delta*87.)*(1.-smoothstep(.008,.069,abs(delta)));
        relief+=localDrop*ring*(1.-age)*storm.x*pools*(1.-smoothstep(6.,22.,vViewPosition.z))*.63;
      #endif
      `).replace('#include <normal_fragment_maps>',`
      normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,0.,-relief.y));`)
  }
  return mat
}

// Project bedding on the vertical faces and cap separately. World-space
// sampling keeps strata continuous across adjoining blocks and buried scree.
export function sandstoneMaterial(grain){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85})
  mat.name='Weathered sandstone'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grainMap={value:grain}
    const vary='varying vec3 rockPosition;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 localRock=vec4(position,1.);
      #ifdef USE_INSTANCING
        localRock=instanceMatrix*localRock;
      #endif
      rockPosition=(modelMatrix*localRock).xyz;`)
    shader.fragmentShader=vary+'uniform sampler2D grainMap;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',`
      vec3 p=rockPosition;
      vec3 w=abs(inverseTransformDirection(normal,viewMatrix));
      w=w*w; w/=max(.001,w.x+w.y+w.z);
      float wash=texture2D(grainMap,p.xz*.023).r-.5;
      float h=p.y+.058*p.x+.032*p.z+wash*.96;
      vec4 grainX=texture2D(grainMap,p.zy*.152);
      vec4 grainY=texture2D(grainMap,p.xz*.152);
      vec4 grainZ=texture2D(grainMap,p.xy*.152);
      vec4 grain=grainX*w.x+grainY*w.y+grainZ*w.z;
      float u=(p.x+p.z*.83)*.038;
      float lamina=h+grain.r*.23;
      float beds=texture2D(grainMap,vec2(u*.29,lamina*.052)).r;
      float shale=texture2D(grainMap,vec2(u,lamina*.427)).r;
      float varnish=texture2D(grainMap,vec2(u*2.3,p.y*.019)).r;
      float fissure=(1.-smoothstep(.005,.053,abs(beds-.338)))*smoothstep(.3,.61,shale);
      float stain=smoothstep(.5,.8,varnish)*smoothstep(.28,.67,beds);
      vec3 mineral=mix(vec3(.88,.81,.78),vec3(1.13,1.22,1.34),smoothstep(.23,.78,beds));
      float strata=1.+.39*(shale-.5)-.3*fissure-.26*stain+wash*.24;
      float rough=1.+.65*(grain.r-.5)+.77*(grain.g-.5);
      diffuseColor.rgb*=mineral*strata*rough;
      roughnessFactor=clamp(.86-.26*stain+.12*fissure+.2*(grain.r-.5),.54,1.);
      vec3 slope=vec3(0.,grainX.a-.5,grainX.b-.5)*w.x
                +vec3(grainY.b-.5,0.,grainY.a-.5)*w.y
                +vec3(grainZ.b-.5,grainZ.a-.5,0.)*w.z;
      normal=normalize(normal+mat3(viewMatrix)*(slope*.93));`)
  }
  return mat
}

export const sunDir=(trail.terrain==='shelf'?new T.Vector3(47,48,21):
  trail.terrain==='gorge'?new T.Vector3(-18,62,-22):forest?new T.Vector3(-37,48,-26):coast?new T.Vector3(46,31,-47):new T.Vector3(-54,43,-32)).normalize()
export const moonDir=new T.Vector3(.544,.206,-.814).normalize()
export function sky(scene,grain){
  const dome=new T.Mesh(new T.SphereGeometry(1024,24,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{grainMap:{value:grain},night:{value:0},storm:{value:0},clock:{value:0},source:{value:sunDir}},
    vertexShader:`varying vec3 d;
    void main(){
      d=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`varying vec3 d;
    uniform sampler2D grainMap;
    uniform float night,storm,clock;
    uniform vec3 source;
    float stars(vec3 ray,float scale){
      vec3 p=ray*scale;
      vec3 cell=floor(p);
      vec3 seed=fract(cell*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      float value=fract((seed.x+seed.y)*seed.z);
      float d2=dot(fract(p)-.5,fract(p)-.5);
      return smoothstep(.953,1.,value)*exp(-d2*58.);
    }
    void main(){
      vec3 v=normalize(d);
      float h=max(0.,v.y);
      vec3 lightDir=source;
      float sun=clamp(dot(v,lightDir),0.,1.);
      float dusk=4.0*night*(1.0-night);
      vec3 warmth=vec3(1.26,0.34,0.066)*dusk;
      float nearSun=pow(sun,4.0);
      vec3 horizon=mix(vec3(.76,.90,1.04),vec3(1.72,1.26,.89),nearSun);
      vec3 sky=mix(vec3(.096,.36,.79),vec3(.024,.086,.26),smoothstep(.01,.78,h));
      vec3 col=mix(horizon,sky,1.0-exp(-h*12.5));
      // Two wind layers. Warp the low cloud base and sample towards the key
      // light for a self-shadowed belly, edge transmission and a silver fringe.
      vec2 p=v.xz/(h+.104)*vec2(.111,.145)+vec2(.00105,.00032)*clock;
      float curl=texture2D(grainMap,p*.76).r;
      vec2 uv=p+vec2(curl,-curl)*.087;
      float bulk=texture2D(grainMap,uv).r;
      float billow=texture2D(grainMap,uv*2.87).r;
      float detail=texture2D(grainMap,uv*8.6).r;
      float wisps=texture2D(grainMap,uv*18.2).r;
      float cloud=bulk*.62+billow*.23+detail*.11+wisps*.04;
      float edge=texture2D(grainMap,uv+source.xz*.062).r*.7+
            texture2D(grainMap,uv*2.87+source.xz*.043).r*.3;
      float thin=texture2D(grainMap,p*vec2(.78,3.1)-vec2(.00067,0.0)*clock).r;
      float cover=smoothstep(.008,.123,h);
      float mask=smoothstep(.47-.19*storm,.646-.09*storm,cloud)*cover;
      float scatter=smoothstep(-.12,.21,cloud-edge);
      float rim=smoothstep(.45,.55,cloud)*(1.0-smoothstep(.55,.66,cloud));
      vec3 vapour=mix(vec3(.27,.37,.51),vec3(1.62,1.59,1.5),scatter)
                  +vec3(1.0,.87,.72)*(rim*(.29+1.15*nearSun)+.34*detail);
      col=mix(col,vec3(.82,.92,1.05),cover*smoothstep(.43,.81,thin)*.33);
      col=mix(col,vapour,.97*mask);
      col+=vec3(1.0,.78,.51)*(.33*pow(sun,8.0)+1.54*pow(sun,147.0)+10.0*pow(sun,2400.0)+
            24.0*smoothstep(.99987,.99996,sun))*(1.0-.83*mask);
      // Same low sun scattering as the WebGPU atmosphere.
      float low=dusk*dusk*smoothstep(0.,.06,h);
      float amber=exp(-3.7*h)*(.43+.57*sun);
      vec3 rimLight=vec3(1.75,.55,.11)*amber*(.66+2.3*rim+.45*scatter);
      vec3 dayColor=mix(col,col*vec3(.32,.22,.28)+rimLight,low);
      if(night>0.){
        vec3 twilight=mix(vec3(.065,.108,.19),vec3(.004,.012,.044),1.-exp(-h*7.5));
        float band=exp(-13.*abs(dot(v,normalize(vec3(.62,-.28,.32)))));
        float field=stars(v,169.)+.42*stars(v+4.83,313.);
        twilight+=vec3(.55,.7,1.)*smoothstep(.025,.22,h)*smoothstep(.61,.95,night)*
                  (field*(1.+band)+band*.035*curl);
        col=mix(twilight,vec3(.047,.072,.13)+.095*pow(sun,13.),mask*.75);
        vec2 disc=(v.xy-source.xy)*19.;
        float maria=texture2D(grainMap,disc).r;
        float moon=1.-smoothstep(.014,.0155,length(v-source));
        col+=vec3(.55,.74,1.)*(.12*pow(sun,28.)+.31*pow(sun,530.)+
             (.94+2.2*maria)*moon)*(1.-.52*mask);
      }
      vec3 banks=mix(vec3(.56,.64,.76),vec3(.075,.108,.162),smoothstep(.01,.57,h));
      vec3 overcast=mix(vec3(.52,.63,.75),banks*(1.45-.93*cloud-.47*mask+.33*detail+.16*thin),cover);
      vec3 afterglow=warmth*(.14+.86*nearSun)*exp(-5.4*h)*(1.0+.51*rim*cover);
      gl_FragColor=vec4(mix(mix(dayColor,col,night)+afterglow,overcast*(1.0-.93*night),storm),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  dome.name='Desert sky'
  dome.frustumCulled=false
  dome.renderOrder=5
  scene.add(dome)
}
