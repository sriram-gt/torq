import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

const vertexShader=`
  varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const depth=`
  uniform sampler2D depthMap;
  uniform vec2 clipPlanes;
  float distanceAt(vec2 uv){
    float n=clipPlanes.x,f=clipPlanes.y;
    return n*f/(f-texture2D(depthMap,uv).r*(f-n));
  }`

// Reconstruct view positions from the resolved scene depth. Prefer the shorter
// derivative on each axis so foreground silhouettes don't borrow sky normals.
const obscurance=depth+`
  uniform vec2 projection, pixel;
  uniform int samples;
  vec3 point(vec2 uv){
    return vec3((uv*2.-1.)/projection,-1.)*distanceAt(uv);
  }
  vec3 tangentAt(vec3 p,vec2 offset){
    vec3 a=p-point(vUv-offset),b=point(vUv+offset)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }
  void main(){
    vec3 p=point(vUv);
    if(p.z < -55.){ gl_FragColor=vec4(1.,55.,0.,1.);return; }
    vec3 n=normalize(cross(tangentAt(p,vec2(pixel.x,0.)),tangentAt(p,vec2(0.,pixel.y))));
    float rotation=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 ray=vec2(cos(rotation),sin(rotation));
    float radius=clamp(-p.z*.055,.22,.74);
    vec2 span=projection*radius/(-2.*p.z);
    float sum=0.;
    for(int i=0;i<20;i++){
      if(i>=samples)break;
      float r=(float(i)+.55)/float(samples);
      vec2 uv=vUv+span*ray*(.04+.96*r*r);
      vec3 q=point(uv)-p;
      float d2=max(dot(q,q),.000001);
      float falloff=max(0.,1.-d2/(radius*radius));
      sum+=max(0.,(dot(n,q)-.005)*inversesqrt(d2)-.068)*falloff;
      ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
    }
    float ao=exp(-3.7*sum/float(samples));
    gl_FragColor=vec4(mix(ao,1.,smoothstep(27.,54.,-p.z)),-p.z,0.,1.);
  }`

// A soft, multi-scale filter. Use the resolved lamp coverage in alpha before
// downsampling to preserve thin LEDs and exclude sky, chrome and terrain.
const reduce=`
  uniform sampler2D source;
  uniform vec2 stepSize;
  uniform bool extract;
  vec3 tap(vec2 uv){
    vec4 c=texture2D(source,uv);
    return extract?min(c.rgb,vec3(8.))*clamp(1.-c.a,0.,1.):c.rgb;
  }
  void main(){
    vec2 d=stepSize,e=vec2(-d.x,d.y);
    vec3 sum=tap(vUv+d)+tap(vUv-d)+tap(vUv+e)+tap(vUv-e);
    if(!extract)sum=.5*sum+2.*tap(vUv);
    gl_FragColor=vec4(sum*.25,1.);
  }`

const composite=depth+`
  uniform sampler2D beauty, obscured, glow1, glow2, glow3, glow4, rainFilm;
  uniform vec2 texel;
  uniform float strength;
  vec3 blur(sampler2D layer){
    vec2 u=.75/vec2(textureSize(layer,0)),v=vec2(-u.x,u.y);
    return .25*(texture2D(layer,vUv+u).rgb+texture2D(layer,vUv-u).rgb+
                texture2D(layer,vUv+v).rgb+texture2D(layer,vUv-v).rgb);
  }
  void main(){
    vec4 sceneColor=texture2D(beauty,vUv);
    float z=distanceAt(vUv),ao=1.;
    if(z<54.){
      vec2 result=vec2(.015);
      vec2 center=floor(vUv/texel)+.5;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 uv=(center+vec2(i,j))*texel;
        vec2 a=texture2D(obscured,uv).rg;
        float edge=(a.g-z)/(.016+.016*z);
        vec2 delta=(uv-vUv)/texel;
        float weight=exp(-edge*edge-.67*dot(delta,delta));
        result+=vec2(a.r,1.)*weight;
      }
      ao=mix(1.,result.x/result.y,clamp(sceneColor.a,0.,1.));
    }
    vec3 glow=.42*blur(glow1)+.29*blur(glow2)+.19*blur(glow3)+.1*blur(glow4);
    vec4 film=texture2D(rainFilm,vec2(vUv.x,1.-vUv.y));
    vec2 tilt=film.rg*2.-film.bb;
    float visible=smoothstep(-.012,.008,z*film.b-2.5*film.a);
    vec3 behind=texture2D(beauty,vUv+tilt*vec2(.017,-.027)).rgb;
    vec3 wet=behind*(1.-.28*tilt.y)+vec3(max(0.,-tilt.y)*.085);
    gl_FragColor=vec4(mix(sceneColor.rgb,wet,visible*film.b)*ao+strength*glow,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }`

export function postPipeline(renderer,camera,rainFilm){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  if(!hdr)return {resize(){},render(scene){renderer.render(scene,camera)}}
  const target=(options={})=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,...options})
  const frame=target({depthBuffer:true,depthTexture:new T.DepthTexture(1,1)})
  const ao=target({format:T.RGFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const chain=Array.from({length:5},()=>target())
  const shared={depthMap:{value:frame.depthTexture},clipPlanes:{value:new T.Vector2(camera.near,camera.far)}}
  function pass(code,uniforms,output=false){
    return new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,
      dithering:output,toneMapped:output,fragmentShader:`
        #include <common>
        #include <dithering_pars_fragment>
        varying vec2 vUv;
        `+code})
  }
  const ssao=pass(obscurance,{...shared,pixel:{value:new T.Vector2()},projection:{value:new T.Vector2()},samples:{value:12}})
  const down=pass(reduce,{source:{value:null},stepSize:{value:new T.Vector2()},extract:{value:false}})
  const output=pass(composite,{...shared,rainFilm:{value:rainFilm},beauty:{value:frame.texture},obscured:{value:ao.texture},
    glow1:{value:chain[1].texture},glow2:{value:chain[2].texture},glow3:{value:chain[3].texture},
    glow4:{value:chain[4].texture},texel:{value:new T.Vector2()},strength:{value:1}},true)
  const quad=new FullScreenQuad()
  function draw(material,destination){
    renderer.setRenderTarget(destination)
    quad.material=material
    quad.render(renderer)
  }
  const gl=renderer.getContext()
  const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
  function resize(w,h,preset){
    const high=preset==='Quality',low=preset==='Performance'
    const samples=low?0:Math.max(0,...supported.filter(s=>s<=(high?4:2)))
    if(frame.samples!==samples){frame.dispose();frame.samples=samples}
    frame.setSize(w,h)
    const scale=high?.75:low?.375:.5
    ao.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
    output.uniforms.texel.value.set(1/ao.width,1/ao.height)
    ssao.uniforms.samples.value=high?20:low?8:12
    ssao.uniforms.pixel.value.set(1/w,1/h)
    const m=camera.projectionMatrix.elements
    ssao.uniforms.projection.value.set(m[0],m[5])
    for(const layer of chain){
      w=Math.ceil(w/2);h=Math.ceil(h/2)
      layer.setSize(w,h)
    }
  }
  function render(scene,night){
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    draw(ssao,ao)
    let src=frame
    for(const layer of chain){
      const d=src===frame?.5:1
      down.uniforms.source.value=src.texture
      down.uniforms.stepSize.value.set(d/src.width,d/src.height)
      down.uniforms.extract.value=src===frame
      draw(down,layer)
      src=layer
    }
    output.uniforms.strength.value=.28+.55*night
    draw(output,null)
  }
  return {resize,render,hdr}
}
