import * as T from 'three'
import {shelf,gorge} from './expedition.js'
import {random} from './world.js'

// The foliage renderer batches the leaflets of a shoot into one cutout. The
// atlas keeps a separate strip of vertical bark along the left edge for wood.
function shoots(diffuse,mask,bark,conifer){
  const n=1024,rng=random(conifer?819:118),canvas=()=>Object.assign(document.createElement('canvas'),{width:n,height:n})
  const cutout=canvas(),ctx=cutout.getContext('2d')
  ctx.drawImage(mask,0,0)
  const alpha=ctx.getImageData(0,0,n,n).data
  ctx.drawImage(diffuse,0,0)
  const rgba=ctx.getImageData(0,0,n,n)
  for(let i=0;i<alpha.length;i+=4)rgba.data[i+3]=alpha[i]
  ctx.putImageData(rgba,0,0)
  const atlas=canvas(),c=atlas.getContext('2d')
  c.drawImage(bark,0,0,128,n)
  c.save()
  c.translate(576,1024)
  c.strokeStyle=conifer?'#524732':'#6e6536'
  c.lineCap='round'
  function twig(x,y,length,angle,width){
    c.save()
    c.translate(x,y);c.rotate(angle)
    c.lineWidth=width
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);c.stroke()
    const count=conifer?14:6
    for(let i=0;i<count;i++){
      const t=i/(count-1)
      c.save()
      c.translate(0,-length*t)
      c.rotate((i%2?1:-1)*(.47+.57*rng())*(1-.64*t))
      const h=(conifer?126:186)*(.73+.5*rng())
      if(conifer)c.drawImage(cutout,309,406,349,392,-.45*h,-h,.9*h,h)
      else c.drawImage(cutout,550,34,326,644,-.274*h,-h,.52*h,h)
      c.restore()
    }
    c.restore()
  }
  c.lineWidth=10
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-875);c.stroke()
  const count=conifer?22:24
  for(let i=0;i<count;i++){
    const t=(i+.4*rng())/count
    twig(0,-22-730*t,(conifer?323:285)*(1-.63*t)*(.76+.35*rng()),
      (i%2?-1:1)*(1.34-.85*t+rng()*.23),5-2*t)
  }
  twig(0,-694,182,.06,4)
  c.restore()
  const tex=new T.CanvasTexture(atlas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// Load the active environment only. Colour maps are sRGB, normal maps and
// opacity masks stay in linear space.
export async function scans(){
  const loader=new T.TextureLoader(),images=new T.ImageLoader()
  async function image(id,normal=false,scale='2k'){
    const path='./assets/'+id+(normal?'_nor_gl_1k.jpg':'_diff_'+scale+'.jpg')
    const tex=await loader.loadAsync(path)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8
    if(!normal)tex.colorSpace=T.SRGBColorSpace
    return tex
  }
  const stone=gorge?'mossy_rock':'rock_boulder_cracked'
  const route=shelf?'gravel_road':gorge?'brown_mud_rocks_01':'ganges_river_pebbles'
  const branch=shelf?'fir_tree_01_twig':'tree_small_02_leaves'
  const part=id=>images.loadAsync('./assets/'+id+'_1k.jpg')
  const [trail,relief,bank,bankNormal,rock,normal,face,faceNormal,leaf,alpha,bark,fern,fernMask]=await Promise.all([
    image(route),image(route,true),image('leafy_grass'),image('leafy_grass',true),
    image(stone),image(stone,true),image('rock_face_03'),image('rock_face_03',true),
    part(branch+'_diff'),part(branch+'_alpha'),part('bark_willow_diff'),
    image('fern_02',false,'1k'),loader.loadAsync('./assets/fern_02_alpha_1k.jpg')
  ])
  const foliage=shoots(leaf,alpha,bark,shelf)
  return {trail,relief,bank,bankNormal,rock,normal,face,faceNormal,foliage,fern,fernMask,bark}
}
