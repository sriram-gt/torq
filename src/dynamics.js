import {clamp, mix, smooth} from './world.js'
import {ground} from './surfaces.js'
import {nose,winchForce} from './recovery.js'
import {vehicle} from './catalog.js'
import {stepLimit,approachSpeed} from './crawl.js'

// SI units. Each corner carries its own hub mass, vertical speed and wheel
// inertia. The body has separate heave, pitch, roll and planar yaw dynamics.
const setup=vehicle.setup
const G=9.81,BODY=vehicle.body,HUB=setup.hub,MASS=setup.mass
const R=vehicle.radius, INERTIA=9.5*(R/.521)**2*HUB/64, CG=vehicle.cg
const scale=BODY/2160,atv=vehicle.id==='polaris'
const ROLL=atv?98:1830*scale,PITCH=atv?226:4380*scale,YAW=atv?240:4680*scale
const tyreRate=atv?49500:183000,tyreDamper=atv?490:1400
const crosslink=atv?.095:1
const PRELOAD=BODY*G/4, STATIC=PRELOAD+HUB*G
const surfaces={
  // Longitudinal grip, cornering grip, rolling resistance, slip stiffness
  dirt:   {drive:1.04, side:1.04, drag:.034, stiffness:12},
  gravel: {drive:.90, side:.94, drag:.052, stiffness:9},
  sand:   {drive:.78, side:.84, drag:.108, stiffness:6},
  snow:   {drive:.57,side:.52,drag:.078,stiffness:7},
  ice:    {drive:.28,side:.255,drag:.012,stiffness:4.4},
  rock:   {drive:1.17, side:1.16, drag:.027, stiffness:15}
}
export function makeContact(u,v){
  return {u,v,load:STATIC,grounded:true,compression:0,spin:0,omega:0,
    steer:0,slip:0,depth:0,flowX:0,flowS:0,wet:0,mud:0,rut:0,lift:0,powder:0,sink:0,height:0,velocity:0,surface:'dirt'}
}

// A compliant tire pushes the unsprung mass up. The opposing force goes
// through the damper, coil, progressive bump stop and rebound strap.
// Solve the velocity-dependent forces implicitly to avoid damper chatter.
function spring(w,mount,mountSpeed,dt){
  if(w.height<mount-.25){
    w.height=mount-.25
    w.velocity=Math.max(w.velocity,mountSpeed)
  }
  const travel=w.height-mount
  const coil=PRELOAD+travel*32500*vehicle.spring+Math.max(0,travel-.12)*158000+Math.min(0,travel+.2)*130000
  const damping=(w.velocity>mountSpeed?3650:4950)*Math.sqrt(scale*vehicle.spring)
  const tire=STATIC+(w.terrain-w.height)*tyreRate
  const momentum=HUB/dt
  const free=momentum*w.velocity+damping*mountSpeed-coil-HUB*G
  const speed=(free+tire)/(momentum+damping+tyreDamper)
  w.load=tire>0?clamp(tire-speed*tyreDamper,0,STATIC*8):0
  w.velocity=(free+w.load)/(momentum+damping)
  w.height+=w.velocity*dt
  w.compression=clamp(w.height-mount-mountSpeed*dt,-.25,.19)
  return clamp(coil+damping*(w.velocity-mountSpeed),-18000,52000)
}

// Probe the two side rails, roof rack, hood and wheel shoulders when the
// suspension can no longer hold the vehicle upright. Heights are relative
// to the model's axle-height pivot.
const shell=[]
const width=vehicle.track+.124,reach=vehicle.front-.14
for(const side of [-1,1]){
  for(const end of [-1,1]){
    shell.push([side*width,end*vehicle.base/2,0],[side*(width-.18),end*reach,.72])
  }
  shell.push([side*(width-.31),vehicle.rear,vehicle.roof],[side*(width-.31),.63,vehicle.roof],[side*(width-.23),reach-.05,1.05])
}
function suspension(c,dt){
  const sp=Math.sin(c.pitch),cp=Math.cos(c.pitch),sr=Math.sin(c.roll),cr=Math.cos(c.roll)
  const up=cp*cr, support=smooth(.32,.63,up)
  const cgRight=-sr*cp*(CG-R),cgForward=-sp*(CG-R)
  let lift=0,roll=0,pitch=0,normal=0,skid=0
  for(const w of c.contacts){
    const mount=c.y+w.rise
    const rate=c.vertical+c.rollVelocity*w.right+c.pitchVelocity*cr*w.forward
    if(support===0){
      w.height=mount;w.velocity=rate;w.load=0;w.grounded=false;w.compression=-.12
      continue
    }
    const force=spring(w,mount,rate,dt)*support
    w.load*=support
    w.grounded=w.load>10
    normal+=w.load
    lift+=force
    roll+=force*(w.right-cgRight)
    pitch+=force*cr*(w.forward-cgForward)
  }
  if(up<.78){
    const a=Math.sin(c.angle),b=Math.cos(c.angle)
    // Project deep penetrations out before applying any impulses. This
    // avoids adding launch energy when a fast roll buries several points.
    let correction=0
    for(const point of shell){
      const [u,v,h]=point
      const right=cr*u-sr*(sp*v+cp*h),forward=cp*v-sp*h
      const height=c.y+R+sr*u+cr*(sp*v+cp*h)
      const gap=height-ground(c.x+b*right+a*forward,c.s+b*forward-a*right)
      correction=Math.max(correction,-gap-.14)
      point.right=right;point.forward=forward;point.gap=gap
    }
    c.y+=correction
    for(const point of shell){
      const {right,forward}=point,gap=point.gap+correction
      if(gap>0)continue
      const rate=c.vertical+c.rollVelocity*right+c.pitchVelocity*cr*forward
      const force=clamp(-gap*158000-rate*10800,0,50000)
      lift+=force;skid+=force
      roll+=force*(right-cgRight)
      pitch+=force*cr*(forward-cgForward)
    }
  }
  c.rolled=up<.34
  c.vertical+=dt*(lift/BODY-G)
  c.y+=c.vertical*dt
  // Cross-linked damping resists rapid axle articulation on a landing.
  // It falls away when the wheels leave the surface.
  const linked=crosslink*clamp(normal/(BODY*G),0,1.5)
  c.rollVelocity+=dt*(roll-6400*linked*c.rollVelocity)/ROLL
  c.pitchVelocity+=dt*(pitch-9000*linked*c.pitchVelocity)/PITCH
  c.normal=normal
  c.skid=skid
}

// Overall ratios include final drive. Shift on road speed to reject wheelspin.
const ratios=[0,19.3,14.1,10.2,7.6,5.85]
function share(c,w){return c.rearDrive?(w.v<0?.5:0):.25}
function transmission(c,gas,braking,dt){
  const speed=Math.abs(c.speed), low=c.lowRange
  const range=low?setup.reduction:1
  const old=c.gear
  // A rollback or a spin is not a request for reverse. Keep a selected
  // reverse gear while braking, then change direction at walking pace.
  const reverse=speed<=.12?gas<0:c.speed<0&&(old<0||gas<0)
  c.shiftTime=Math.max(0,c.shiftTime-dt)
  if(speed<.12&&(!gas||braking))c.gear=0
  else if(reverse)c.gear=-1
  else if(c.speed<-.12)c.gear=old>0||gas>0?1:0
  else{
    const top=ratios.length-1
    c.gear=clamp(c.gear,1,top)
    const rpm=speed/R*9.55*ratios[c.gear]*range
    // On a hard stop a pending upshift mustn't hold the box in a tall
    // gear well below idle. The brake already cuts engine torque.
    if(!c.shiftTime||braking&&rpm<1130){
      const demand=braking?0:Math.max(0,gas)
      const climb=clamp(c.incline*4)
      const up=low?3780:2220+demand*820+climb*340
      const down=low?1860:braking?1440:1130+460*demand+climb*290
      const lower=rpm*ratios[c.gear-1]/ratios[c.gear]
      if(rpm>up&&c.gear<top&&!braking)c.gear++
      else if(c.gear>1&&lower<up-280&&(rpm<down||demand>.91&&rpm<1810))c.gear--
    }
    if(old>0&&old!==c.gear)c.shiftTime=.32
  }
  const ratio=(reverse?20.5:ratios[c.gear])*range
  let shaft=0
  for(const w of c.contacts)shaft+=w.omega*share(c,w)
  const turns=Math.abs(shaft)*ratio*9.55
  const idle=820+(!braking&&c.gear?Math.abs(gas)*710:0)
  c.rpm=mix(c.rpm,clamp(Math.max(idle,turns),820,4600),1-Math.exp(-12*dt))
  c.engineLoad=0
  if(!c.gear||braking)return 0
  const curve=405+36*smooth(850,2100,c.rpm)-105*smooth(2950,4460,c.rpm)
  const limit=c.mount?2.85:reverse?(low?3.8:7.7):(low?5.8:30)
  const power=(1-smooth(limit*.9,limit,speed))*(1-smooth(4130,4550,turns))
  const shift=1-.65*Math.sin(c.shiftTime*Math.PI/.32)
  const engine=gas*curve*power*shift*(vehicle.torque/441)
  c.engineLoad=clamp(Math.abs(engine)/vehicle.torque)
  const drag=Math.min(1,vehicle.torque/340)*(1-Math.abs(gas)*power)*(54+c.rpm*.012)*clamp(shaft*R/1.4,-1,1)
  return (engine-drag)*ratio*.91
}

// Below walking speed a free wheel can only settle if rolling resistance
// can support the grade. Use tyre loads so an airborne wheel has no vote.
function canSettle(c){
  const slope=Math.abs(Math.tan(c.incline))
  let rolling=0,lateral=0,load=0
  for(const w of c.contacts){
    if(!w.grounded||!w.load)continue
    const surface=surfaces[w.surface]
    rolling+=w.load*(surface.drag+.07*w.mud+.35*w.rut)
    lateral+=w.load*surface.side*(1-.23*w.wet-.42*w.mud)
    load+=w.load
  }
  return load>0&&slope*load<=rolling&&Math.abs(Math.tan(c.bank))*load<=lateral
}

// The axle model uses equal drive torque through open differentials. Locking
// shares the shaft speed, so a lifted wheel cannot consume all the power.
function tires(c,gas,handbrake,dt,pull){
  const speed=c.speed,slide=c.slide,yaw=c.yaw
  const brake=handbrake||c.recoveryBrake>0||gas*speed<-.12
  const torque=transmission(c,gas,brake,dt)
  const secured=handbrake||c.recoveryBrake>0||c.parked
  const hold=!pull?.forward&&(!gas||handbrake)&&Math.abs(speed)<(secured?.4:.065)&&Math.abs(slide)<(secured?.66:.16)&&
    c.normal>MASS*G*.36&&Math.abs(c.incline)<.58&&Math.abs(c.bank)<.58&&(secured||canSettle(c))
  let drive=0,side=0,turn=0,shaft=0
  const curvature=Math.tan(c.steer)/vehicle.base
  for(const w of c.contacts){
    w.steer=w.v>0?Math.atan(vehicle.base*curvature/(1-w.u*curvature)):0
    const sn=Math.sin(w.steer),cs=Math.cos(w.steer)
    const x=slide+yaw*w.v,y=speed-yaw*w.u
    const along=cs*y+sn*x,cross=cs*x-sn*y
    const surface=surfaces[w.surface]
    // Contact patches saturate under peak landing loads. The excess load
    // still supports the chassis but doesn't yield proportionate tire grip.
    const load=w.grounded?w.load/(1+.18*Math.max(0,w.load/STATIC-1)):0
    const deformable=w.surface==='sand'||w.surface==='snow'?1:w.surface==='gravel'?.26:0
    const softness=Math.max(w.mud,deformable)
    const stress=setup.pressure*clamp(w.load/STATIC,.46,1.45)
    const grip=(1-.23*w.wet-.42*w.mud)*(1+softness*(setup.bite-1+.12*(1-stress)+.16*setup.lugRatio))
    const plough=w.powder?Math.min(.06,.08*w.powder*setup.pressure/setup.bite):0
    const resistance=surface.drag*(1+.41*deformable*(stress-1))+(.145+.036*setup.lugRatio)*w.mud*stress+.85*w.rut+plough
    const capacity=load*surface.drive*grip
    const stopped=handbrake&&w.v<0
    const braking=brake?(stopped?6100:4200):0
    w.driveTorque=torque*share(c,w)
    const free=w.omega+w.driveTorque*dt/INERTIA
    const omega=Math.sign(free)*Math.max(0,Math.abs(free)-braking*dt/INERTIA)
    const reference=Math.max(2.6,Math.abs(along))
    // Implicit longitudinal slip: tire reaction slows the wheel within this
    // tick. A friction ellipse shares contact grip with cornering forces.
    const slipSpeed=omega*R-along
    // Once the brake holds a wheel still, its rotational compliance drops
    // out of the slip solve until the contact overcomes the brake torque.
    const held=brake&&omega===0
    const mobility=held?0:R*R/INERTIA
    let fx=load?slipSpeed/(reference/(surface.stiffness*load*(1-.57*w.mud))+dt*(mobility+1/MASS)):0
    let fy=-load*15*Math.atan2(cross,reference)
    if(load){
      const corner=load*surface.side*grip*(stopped?.31:1)
      const scale=Math.max(1,Math.hypot(fx/capacity,fy/corner))
      fx/=scale;fy/=scale
    }
    const reaction=-fx*R
    const torqueLeft=held?Math.sign(reaction)*Math.max(0,Math.abs(reaction)-braking):reaction
    w.omega=hold||stopped?0:clamp(omega+torqueLeft*dt/INERTIA,-66,66)
    shaft+=w.omega*share(c,w)
    w.slip=mix(w.slip,hold?0:clamp(Math.hypot(w.omega*R-along,cross)/reference,0,3),dt*19)
    fx-=load*resistance*clamp(along*2,-1,1)
    // Loading the tyre against a step takes extra torque, especially on
    // the rising face. The suspension already accounts for chassis pitch.
    if(w.lift>0){
      const climb=clamp(w.velocity/Math.max(.65,Math.abs(along)))
      fx-=load*(.036+.42*climb)*clamp(along*3,-1,1)
    }
    // Pressure drag grows with the immersed tyre area and relative speed.
    // Water also pushes across the tyre when fording at an angle.
    if(w.depth>0){
      const flood=Math.max(0,w.depth-setup.clearance)
      const area=Math.min(w.depth,2*R)*setup.width+.36*vehicle.track*flood
      const theta=c.angle+w.steer,ca=Math.cos(theta),sa=Math.sin(theta)
      const vf=along-w.flowS*ca-w.flowX*sa
      const vt=cross-w.flowX*ca+w.flowS*sa
      fx-=clamp(387*area*vf*Math.abs(vf),-MASS*.68,MASS*.68)
      fy-=clamp(521*(area+flood*vehicle.base*.25)*vt*Math.abs(vt),-MASS*.54,MASS*.54)
    }
    const longitudinal=fx*cs-fy*sn,lateral=fx*sn+fy*cs
    side+=lateral;drive+=longitudinal;turn+=lateral*w.v-longitudinal*w.u
  }
  c.spin=0
  // The transfer case couples the front and rear propshafts in 4H and 4L.
  // Conserve angular momentum between the two axle averages while allowing
  // left and right wheels to turn at different rates through open diffs.
  const [fl,fr,rl,rr]=c.contacts
  const correction=!c.rearDrive&&!c.locked&&!handbrake&&vehicle.id!=='polaris'?
    (rl.omega+rr.omega-fl.omega-fr.omega)*.25:0
  for(const w of c.contacts){
    if(c.locked&&!handbrake&&share(c,w))w.omega=shaft
    else w.omega+=w.v>0?correction:-correction
    w.spin-=w.omega*dt;c.spin+=w.spin/4
  }
  if(pull){
    drive+=pull.forward
    side+=pull.side
    turn+=pull.side*nose
    c.vertical+=clamp(pull.up,-7000,11000)*dt/MASS
    c.pitchVelocity+=dt*(pull.up*nose-pull.forward*.28)/PITCH
  }
  const weight=clamp((c.normal+c.skid)/(MASS*G),0,1.5)
  const friction=Math.min(MASS*.88/dt,c.skid*.66/Math.max(.16,Math.hypot(speed,slide)))
  const forward=drive/MASS-G*Math.sin(c.incline)*weight
  const across=side/MASS-G*Math.sin(c.bank)*weight
  // Approximate axle roll and pitch centers above ground. Friction at the
  // roof dissipates angular motion as well as the velocity of the slide.
  const skidHold=c.rolled&&c.skid>BODY*G*.3&&Math.hypot(speed,slide)<.22&&
    Math.hypot(c.incline,c.bank)<.5
  if(!hold&&!skidHold){
    const support=clamp(c.normal/(MASS*G))
    c.pitchVelocity+=dt*forward*BODY*(CG-.29)*support/PITCH
    c.rollVelocity+=dt*across*BODY*(CG-.42)*support/ROLL
    c.speed+=dt*(forward+slide*yaw-.00135*speed*Math.abs(speed)-speed*friction/MASS)
    c.slide+=dt*(across-speed*yaw-slide*friction/MASS)
    c.yaw+=dt*(turn/YAW-yaw*(.23+friction/MASS))
  }else c.speed=c.slide=c.yaw=0
}

// Rounded footprint against the terrain's circular rock colliders. Resolve
// the closing velocity at the point of impact, preserving tangential travel.
function collide(c,a,b){
  const mounted=c.mount
  c.mount=null
  for(const o of c.sectors.get(Math.floor(c.s/32))||[]){
    const dx=c.x-o.x,ds=c.s-o.s
    const reach=o.r+(o.step?3.6:2.7)
    if(Math.abs(dx)>reach||Math.abs(ds)>reach)continue
    const x=b*dx-a*ds,y=a*dx+b*ds
    const arm=clamp(-y,-vehicle.base*.4533333333333333,vehicle.base*.4533333333333333)
    const dist=Math.hypot(x,y+arm)
    const depth=o.r+vehicle.track+.113-dist
    if(o.step){
      // Latch engagement through the rear axle. Re-testing entry speed
      // mid-climb would suddenly turn the rock back into a solid wall.
      if(o===mounted&&depth>-.7){c.mount=o;continue}
      if(depth<=0)continue
      const possible=o.step<=stepLimit(vehicle)
      if(possible&&c.lowRange&&Math.hypot(c.speed,c.slide)<=approachSpeed&&!c.rolled){
        c.mount=o
        continue
      }
      c.blockedRock=o
    }
    if(depth<=0)continue
    const nx=dist?x/dist:1,ny=dist?(y+arm)/dist:0
    c.x+=depth*(b*nx+a*ny);c.s+=depth*(b*ny-a*nx)
    const closing=(c.slide+c.yaw*arm)*nx+c.speed*ny
    if(closing>=0)continue
    const impulse=-1.14*closing/(1/MASS+(nx*arm)**2/YAW)
    c.speed+=ny*impulse/MASS;c.slide+=nx*impulse/MASS
    c.yaw+=arm*nx*impulse/YAW
    c.rollVelocity+=clamp(nx*impulse*.37/ROLL,-3.8,3.8)
    c.pitchVelocity+=clamp(ny*impulse*.36/PITCH,-2,2)
  }
}

export function updateVehicle(c,input,dt){
  const v=c.speed
  const steer=clamp(input.turn||0,-1,1)*vehicle.steer/(1+.003*v*v)
  c.steer=mix(c.steer,steer,1-Math.exp(-setup.response*dt))
  suspension(c,dt)
  const pull=winchForce(c,input.reel,dt)
  // Apply the service brakes as the line drops, letting the tyres and slope
  // determine the stopping distance. A pedal input immediately overrides it.
  if(c.recoveryBrake)c.recoveryBrake=input.gas?0:Math.max(0,c.recoveryBrake-dt)
  tires(c,clamp(input.gas||0,-1,1),!!input.brake,dt,pull)
  c.yaw=clamp(c.yaw,-3.2,3.2)
  c.angle+=c.yaw*dt
  const a=Math.sin(c.angle),b=Math.cos(c.angle)
  c.x+=dt*(a*c.speed+b*c.slide)
  c.s+=dt*(b*c.speed-a*c.slide)
  collide(c,a,b)
  c.accel=mix(c.accel,(c.speed-v)/dt,dt*7)
  const rubbing=clamp(c.skid/(BODY*G))
  c.rollVelocity=clamp(c.rollVelocity*(1-dt*(.46+3*rubbing)),-5,5)
  c.pitchVelocity=clamp(c.pitchVelocity*(1-dt*(.58+7*rubbing)),-3.4,3.4)
  if(c.rolled&&rubbing>.25&&Math.hypot(c.speed,c.slide)<.25){
    const resistance=dt*rubbing*4
    c.pitchVelocity-=clamp(c.pitchVelocity,-resistance,resistance)
    c.rollVelocity-=clamp(c.rollVelocity,-resistance,resistance)
  }
  c.roll+=c.rollVelocity*dt
  c.pitch+=c.pitchVelocity*dt
}
