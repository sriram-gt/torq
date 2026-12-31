import * as T from 'three/webgpu'
import {wgslFn,sampler,uniform,texture,positionGeometry,cameraPosition,positionWorld,attribute,vec3} from 'three/tsl'

const atmosphere=wgslFn(`
fn atmosphere(ray:vec3f, light:vec3f, dark:f32, storm:f32, grain:texture_2d<f32>, samp:sampler) -> vec3f {
  let v=normalize(ray);
  let h=max(0.0,v.y);
  let sun=max(dot(v,light),0.0);
  let horizon=mix(vec3f(1.31,1.08,0.88),vec3f(1.92,1.36,0.82),pow(sun,3.0));
  let sky=mix(vec3f(0.144,0.429,0.822),vec3f(0.037,0.14,0.372),smoothstep(0.04,0.82,h));
  var col=mix(horizon,sky,1.0-exp(-h*9.8));
  let p=v.xz/(h+0.057)*vec2f(0.173,0.251);
  let curl=textureSample(grain,samp,p*0.73).r;
  let uv=p+vec2f(curl,-curl)*0.143;
  let cloud=textureSample(grain,samp,uv).r*0.69+textureSample(grain,samp,uv*3.1).r*0.23+
    textureSample(grain,samp,uv*8.9).r*0.08;
  let edge=textureSample(grain,samp,uv+light.xz*0.034).r;
  let mask=smoothstep(0.535,0.794,cloud)*smoothstep(0.032,0.17,h);
  let vapour=mix(vec3f(0.71,0.777,0.895),vec3f(2.04,1.923,1.698),smoothstep(-0.22,0.226,cloud-edge));
  col=mix(col,vapour,0.89*mask);
  col+=vec3f(1.0,0.772,0.53)*(0.41*pow(sun,7.0)+1.91*pow(sun,147.0)+10.0*pow(sun,2400.0)+
    24.0*smoothstep(0.99987,0.99996,sun))*(1.0-0.65*mask);
  let maria=textureSample(grain,samp,(v.xy-light.xy)*19.0).r;
  let daylight=col;
  if(dark>0.0){
    let stars=v*169.0;
    var seed=fract(floor(stars)*vec3f(0.1031,0.103,0.0973));
    seed+=vec3f(dot(seed,seed.yzx+33.33));
    let delta=fract(stars)-0.5;
    let intensity=smoothstep(0.953,1.0,fract((seed.x+seed.y)*seed.z))*exp(-dot(delta,delta)*58.0);
    let twilight=mix(vec3f(0.065,0.108,0.19),vec3f(0.004,0.012,0.044),1.0-exp(-h*7.5));
    col=mix(twilight+vec3f(0.55,0.7,1.0)*smoothstep(0.025,0.22,h)*intensity,
      vec3f(0.047,0.072,0.13)+0.095*pow(sun,13.0),mask*0.75);
    let moon=1.0-smoothstep(0.014,0.0155,length(v-light));
    col+=vec3f(0.55,0.74,1.0)*(0.12*pow(sun,28.0)+0.31*pow(sun,530.0)+
      (0.94+2.2*maria)*moon)*(1.0-0.52*mask);
  }
  let overcast=mix(vec3f(.66,.72,.78),vec3f(.113,.146,.19),smoothstep(.02,.72,h))*(.6+.68*cloud);
  return mix(mix(daylight,col,dark),overcast*(1.0-.94*dark),storm);
}`)

const ocean=wgslFn(`
fn ocean(surface:vec3f, eye:vec3f, light:vec3f, dark:f32, clock:f32, wave:texture_2d<f32>, samp:sampler) -> vec3f {
  let p=surface.xy;
  let v=normalize(eye);
  let a=textureSample(wave,samp,p*vec2f(0.029,0.015)+vec2f(0.014,0.001)*clock);
  let b=textureSample(wave,samp,p*vec2f(0.094,0.043)+vec2f(-0.018,0.012)*clock);
  let c=textureSample(wave,samp,mat2x2f(0.21,0.07,-0.04,0.19)*p+vec2f(0.014,-0.03)*clock+0.07*b.r);
  let phase=1.7*p.x+0.34*p.y+clock*1.04+11.0*a.r+4.0*b.r;
  var slope=(a.ba-0.5)*0.22+(b.ba-0.5)*0.26+(c.ba-0.5)*0.37;
  slope+=vec2f(0.033,0.016)*cos(phase)+vec2f(0.006,0.028)*sin(2.0*p.y+clock+7.0*b.r);
  let n=normalize(vec3f(slope.x,1.0,slope.y));
  let fresnel=pow(1.0-max(0.0,dot(v,n)),4.0)*0.73;
  let depth=surface.z+1.81*(a.r-0.5)+0.31*sin(phase);
  let water=mix(vec3f(0.043,0.38,0.332),vec3f(0.006,0.105,0.159),smoothstep(0.0,4.5,depth));
  let haze=mix(vec3f(1.28,1.1,0.91),vec3f(0.065,0.108,0.19),dark);
  var col=mix(water*(0.49+0.6*a.r+0.4*b.r)*mix(1.0,0.143,dark),haze*vec3f(0.37,0.62,0.92),fresnel*0.66);
  let foam=1.0-smoothstep(0.11,0.93,depth+2.0*(b.r-0.5));
  col=mix(col,vec3f(mix(0.92,0.164,dark)),foam);
  col+=vec3f(1.0,0.89,0.77)*pow(max(0.0,dot(reflect(-v,n),light)),311.0)*mix(5.6,0.94,dark);
  return mix(col,haze,smoothstep(38.0,341.0,length(eye)));
}`)

// These shared uniforms also drive the two environment captures at startup.
const direction=u=>uniform(u.source.value).onRenderUpdate(()=>u.source.value)
const scalar=u=>uniform(0).onRenderUpdate(()=>Number(u.value))

export function skyMaterial(u){
  const m=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
  m.uniforms=u
  m.positionNode=positionGeometry.add(cameraPosition)
  const grain=texture(u.grainMap.value)
  m.colorNode=atmosphere(positionGeometry,direction(u),scalar(u.night),scalar(u.storm),grain,sampler(grain))
  return m
}

export function waterMaterial(u){
  const m=new T.MeshBasicNodeMaterial({fog:false})
  const wave=texture(u.wave.value)
  m.colorNode=ocean(vec3(positionWorld.xz,attribute('bed','float')),cameraPosition.sub(positionWorld),
    direction(u),scalar(u.dark),scalar(u.time),wave,sampler(wave))
  return m
}
