import * as T from 'three/webgpu'
import {wgslFn,sampler,uniform,texture,positionGeometry,cameraPosition,positionWorld,attribute,vec2,vec3} from 'three/tsl'

const atmosphere=wgslFn(`
fn atmosphere(ray:vec3f, light:vec3f, dark:f32, storm:f32, clock:f32, grain:texture_2d<f32>, samp:sampler) -> vec3f {
  let v=normalize(ray);
  let h=max(0.0,v.y);
  let sun=clamp(dot(v,light),0.0,1.0);
  let dusk=4.0*dark*(1.0-dark);
  let warmth=vec3f(1.26,0.34,0.066)*dusk;
  let nearSun=pow(sun,4.0);
  let horizon=mix(vec3f(.76,.90,1.04),vec3f(1.72,1.26,.89),nearSun);
  let sky=mix(vec3f(.096,.36,.79),vec3f(.024,.086,.26),smoothstep(.01,.78,h));
  var col=mix(horizon,sky,1.0-exp(-h*12.5));
  // Two wind layers. Warp the low cloud base and sample towards the key
  // light for a self-shadowed belly, edge transmission and a silver fringe.
  let p=v.xz/(h+.104)*vec2f(.111,.145)+vec2f(.00105,.00032)*clock;
  let curl=textureSample(grain,samp,p*.76).r;
  let uv=p+vec2f(curl,-curl)*.087;
  let bulk=textureSample(grain,samp,uv).r;
  let billow=textureSample(grain,samp,uv*2.87).r;
  let detail=textureSample(grain,samp,uv*8.6).r;
  let wisps=textureSample(grain,samp,uv*18.2).r;
  let cloud=bulk*.62+billow*.23+detail*.11+wisps*.04;
  let edge=textureSample(grain,samp,uv+light.xz*.062).r*.7+
    textureSample(grain,samp,uv*2.87+light.xz*.043).r*.3;
  let thin=textureSample(grain,samp,p*vec2f(.78,3.1)-vec2f(.00067,0.0)*clock).r;
  let cover=smoothstep(.008,.123,h);
  let mask=smoothstep(.47-.19*storm,.646-.09*storm,cloud)*cover;
  let scatter=smoothstep(-.12,.21,cloud-edge);
  let rim=smoothstep(.45,.55,cloud)*(1.0-smoothstep(.55,.66,cloud));
  let vapour=mix(vec3f(.27,.37,.51),vec3f(1.62,1.59,1.5),scatter)
      +vec3f(1.0,.87,.72)*(rim*(.29+1.15*nearSun)+.34*detail);
  col=mix(col,vec3f(.82,.92,1.05),cover*smoothstep(.43,.81,thin)*.33);
  col=mix(col,vapour,.97*mask);
  col+=vec3f(1.0,.78,.51)*(.33*pow(sun,8.0)+1.54*pow(sun,147.0)+10.0*pow(sun,2400.0)+
    24.0*smoothstep(.99987,.99996,sun))*(1.0-.83*mask);
  let maria=textureSample(grain,samp,(v.xy-light.xy)*19.0).r;
  // Low-angle light catches the cloud edges while the upper sky cools.
  // Preserve the sea horizon, full daylight and full night.
  let low=dusk*dusk*smoothstep(0.0,.06,h);
  let amber=exp(-3.7*h)*(.43+.57*sun);
  let rimLight=vec3f(1.75,.55,.11)*amber*(.66+2.3*rim+.45*scatter);
  let daylight=mix(col,col*vec3f(.32,.22,.28)+rimLight,low);
  if(dark>0.0){
    let stars=v*169.0;
    var seed=fract(floor(stars)*vec3f(0.1031,0.103,0.0973));
    seed+=vec3f(dot(seed,seed.yzx+33.33));
    let delta=fract(stars)-0.5;
    let intensity=smoothstep(0.953,1.0,fract((seed.x+seed.y)*seed.z))*exp(-dot(delta,delta)*58.0);
    let twilight=mix(vec3f(0.065,0.108,0.19),vec3f(0.004,0.012,0.044),1.0-exp(-h*7.5));
    col=mix(twilight+vec3f(0.55,0.7,1.0)*smoothstep(0.025,0.22,h)*intensity*smoothstep(.61,.95,dark),
      vec3f(0.047,0.072,0.13)+0.095*pow(sun,13.0),mask*0.75);
    let moon=1.0-smoothstep(0.014,0.0155,length(v-light));
    col+=vec3f(0.55,0.74,1.0)*(0.12*pow(sun,28.0)+0.31*pow(sun,530.0)+
      (0.94+2.2*maria)*moon)*(1.0-0.52*mask);
  }
  let banks=mix(vec3f(.56,.64,.76),vec3f(.075,.108,.162),smoothstep(.01,.57,h));
  let overcast=mix(vec3f(.52,.63,.75),banks*(1.45-.93*cloud-.47*mask+.33*detail+.16*thin),cover);
  let afterglow=warmth*(.14+.86*nearSun)*exp(-5.4*h)*(1.0+.51*rim*cover);
  return mix(mix(daylight,col,dark)+afterglow,overcast*(1.0-.93*dark),storm);
}`)

const ocean=wgslFn(`
fn ocean(surface:vec3f, eye:vec3f, light:vec3f, dark:f32, clock:f32, storm:f32, wave:texture_2d<f32>, samp:sampler) -> vec3f {
  let p=surface.xy;
  let distanceToEye=max(.001,length(eye));
  let v=eye/distanceToEye;
  let a=textureSample(wave,samp,p*vec2f(.021,.014)+vec2f(.009,.001)*clock);
  let b=textureSample(wave,samp,p*vec2f(.078,.047)+vec2f(-.013,.009)*clock);
  let c=textureSample(wave,samp,mat2x2f(.21,.07,-.04,.19)*p+vec2f(.014,-.03)*clock+.07*b.r);
  let roll=dot(p,vec2f(.28,.086))+clock*1.59;
  let crossSea=dot(p,vec2f(.23,-.39))+clock*2.05;
  let breaker=sin(roll)+.45*sin(crossSea);
  let depth=surface.z+.19*breaker+1.46*(a.r-.5);
  let fine=1.0-smoothstep(.09,.78,fwidth(p.x)+fwidth(p.y));
  let slope=vec2f(.0532,.01634)*cos(roll)+vec2f(.01967,-.03335)*cos(crossSea)
    +(a.ba-.5)*.24+(b.ba-.5)*.26+(c.ba-.5)*.41*fine;
  let n=normalize(vec3f(-slope.x,1.0,-slope.y));
  let reflected=reflect(-v,n);
  let fresnel=.021+.979*pow(1.0-clamp(dot(v,n),0.0,1.0),5.0);
  let path=max(0.0,depth)/max(.38,v.y);
  let water=mix(vec3f(.006,.073,.119),vec3f(.035,.46,.393),exp(-.14*path));
  let luminous=mix(1.0,.128,dark)*(1.0-.61*storm);
  // Match the sky's zero-elevation limit along the outgoing view ray.
  let sun=clamp(dot(-v,light),0.0,1.0);
  let nearSun=pow(sun,4.0);
  let lit=mix(vec3f(.76,.90,1.04),vec3f(1.72,1.26,.89),nearSun)
    +vec3f(1.0,.78,.51)*.33*pow(sun,8.0);
  let horizon=mix(lit,vec3f(.065,.108,.19),dark)
    +vec3f(1.26,.34,.066)*4.0*dark*(1.0-dark)*(.14+.86*nearSun);
  let haze=mix(horizon,vec3f(.52,.63,.75)*(1.0-.93*dark),storm);
  let sky=mix(haze,vec3f(.07,.26,.51)*luminous,smoothstep(.0,.6,reflected.y));
  let waterLight=water*(.59+.63*a.r+.26*b.r+.093*breaker)*luminous;
  var col=mix(waterLight,sky*(.36+.36*clamp(reflected.y,0.0,1.0)),fresnel);
  // Whitewater breaks over shoals and wraps around the actual stack footprints.
  let wash=depth+.73*sin(2.45*depth+1.64*clock+4.0*a.r)+2.8*(b.r-.5);
  let crest=smoothstep(1.13,1.54,breaker+.54*(b.r-.5)+.53*(a.r-.5));
  let lace=smoothstep(.23,.72,c.r+.31*(b.r-.5));
  let foam=(1.0-smoothstep(.36,3.25,wash))*(.49+.51*lace)+crest*(.02+.33*lace)*smoothstep(.32,.69,a.r);
  col=mix(col,vec3f(.84,.96,1.0)*luminous,clamp(foam,0.0,1.0));
  let glint=clamp(dot(reflected,light),0.0,1.0);
  col+=mix(vec3f(1.0,.84,.64),vec3f(.57,.76,1.0),dark)*
    (pow(glint,256.0)*4.5+pow(glint,46.0)*.36)*(1.0-.85*storm)*(1.0-.61*dark);
  return mix(col,haze,smoothstep(64.0,462.0,distanceToEye));
}`)

// These shared uniforms also drive the two environment captures at startup.
const direction=u=>uniform(u.source.value).onRenderUpdate(()=>u.source.value)
const scalar=u=>uniform(0).onRenderUpdate(()=>Number(u.value))

export function skyMaterial(u){
  const m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
  m.uniforms=u
  m.positionNode=positionGeometry.add(cameraPosition)
  const grain=texture(u.grainMap.value)
  m.colorNode=atmosphere(positionGeometry,direction(u),scalar(u.night),scalar(u.storm),scalar(u.clock),grain,sampler(grain))
  return m
}

export function waterMaterial(u){
  const m=new T.MeshBasicNodeMaterial({fog:false})
  const wave=texture(u.wave.value)
  const p=positionGeometry.xz,clock=scalar(u.time)
  const roll=p.dot(vec2(.28,.086)).add(clock.mul(1.59))
  const crossSea=p.dot(vec2(.23,-.39)).add(clock.mul(2.05))
  m.positionNode=positionGeometry.add(vec3(0,roll.sin().mul(.19).add(crossSea.sin().mul(.0855)),0))
  m.colorNode=ocean(vec3(positionWorld.xz,attribute('bed','float')),cameraPosition.sub(positionWorld),
    direction(u),scalar(u.dark),clock,scalar(u.storm),wave,sampler(wave))
  return m
}
