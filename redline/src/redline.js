'use strict';
// Redline. Use collision impulse per unit mass, so a glancing scrape at
// high road speed does less damage than a direct lower-speed strike.
function totalLoss(c,dv,dx,dz){
 if(!c.npc||c.wreck||dv<3.1)return;
 c.fatigue=(c.fatigue||0)+Math.pow((dv-3.1)/8.4,2);
 if(c.fatigue<1)return;
 c.wreck=1;c.wreckAt=simTime;
 c.corner=dx*cos(c.h)+dz*sin(c.h)>=0?1:-1;
 c.end=dx*sin(c.h)-dz*cos(c.h)>0?-1:1;
 const index=c.end<0?0:4,side=+(c.corner>0);
 c.dents[index+side]=1;
 c.dents[index+1-side]=max(.59,c.dents[index+1-side]);
 c.dents[2+side]=max(.42,c.dents[2+side]);
 c.revision++;c.rpm=0;c.gas=0;
 c.pieceX=c.x+dx;c.pieceZ=c.z+dz;c.pieceY=c.y+.66;
 c.pieceVX=.58*c.vx+cos(c.h)*c.corner*4.1;
 c.pieceVZ=.58*c.vz+sin(c.h)*c.corner*4.1;
 c.pieceYaw=c.h;
 c.vaporAt=0;
 if(typeof player!=='undefined'&&player.strike?.kind==='vehicle'&&hypot(player.x-c.x,player.z-c.z)<6){
   say('WRECKED    /    '+round(dv*3.6)+' km/h Δv',1.55);
 }
}
function wreckVapor(c){
 if(!c.wreck||simTime-c.wreckAt>18||simTime<c.vaporAt||typeof smoke==='undefined'||!smoke.length)return;
 c.vaporAt=simTime+.135;
 if((c.x-player.x)**2+(c.z-player.z)**2>80**2)return;
 const a=smoke.find(s=>!s.visible);if(!a)return;
 a.visible=true;a.position.copy(offset(c,c.corner*.41,c.roof?.33:.87,c.end*1.49));
 a.userData={age:0,wind:.31+fxRandom()*.6,drift:c.vz*.059,rate:1.22+fxRandom()*.65,
    strength:(.43+fxRandom()*.17)*(1-smooth((simTime-c.wreckAt-7)/11)),wreck:true};
 a.material.color.setHex(c.end<0?0x676d71:0xa4a4a0);
 a.material.rotation=fxRandom()*tau;a.scale.setScalar(.45);a.material.opacity=.32;
}
const wreckKeys='wreck wreckAt corner end pieceX pieceY pieceZ pieceVX pieceVZ pieceYaw'.split(' ');
function recordLoss(v,c){
 if(!c.wreck){v.wreck=0;return}
 for(const k of wreckKeys)v[k]=c[k];
 v.brake=v.rpm=v.gas=0;
}
function rollWreck(v,c,dt){
 // Wrecks do not steer back to the spline or apply the parking brake.
 // Sleep after settling. A new collision transfers velocity and wakes them.
 const motion=hypot(c.vx,c.vz);
 if(!c.pushed&&!c.air&&!c.turnOver&&abs(c.vy)<.04&&motion<.08&&abs(c.w)+abs(c.twist)<.04&&abs(c.groundPitch)<.105){
    c.vx=c.vz=c.w=c.twist=c.speed=0;
 }else{
    stepCar(c,dt,{gas:0,brake:0,hand:false,handling:1},null,surfaceWater);
    const k=exp(-dt*(c.air?0:.115));
    c.vx*=k;c.vz*=k;
 }
 c.rpm=0;c.gas=0;c.brake=0;
 readMotor(v);wreckVapor(c)
}

// Each plant has a single, initially zero bend vector. The normal and
// shadow passes use the same attribute and the replay's simulation clock.
const meadow=(()=>{
 const verge=new Map();
 let lastX=1e5,lastZ=1e5,shake=-1;
 const shader=`
  if(fall.w>0. && uTime>=fall.z){
    float progress=clamp((uTime-fall.z)*fall.w,0.,1.);
    float amount=progress*progress*(2.25-1.25*progress);
    vec3 leg=P-root.xyz;
    float h=leg.y;
    float plant=step(3.6,root.w);
    float theta=amount*(1.48+.108*plant);
    float spread=1.-amount*(.91-.67*plant);
    P.xz=root.xz+leg.xz*spread+fall.xy*(sin(theta)*h*(.69+.25*plant));
    P.y=root.y+max(-.18,h*cos(theta));
  }
 `;
 function bind(g,small=false){
  const roots=g.attributes.root;
  const which=new T.InstancedBufferAttribute(new Float32Array(roots.count*4),4);
  which.setUsage(T.DynamicDrawUsage);g.setAttribute('fall',which);
  for(let i=0;i<roots.count;i++){
    const x=roots.getX(i),z=roots.getZ(i);
    if(!small){
      const group=obstacles.get(key(x,z));
      const tree=group?.find(o=>o.kind==='wood'&&!o.len&&abs(o.x-x)<.005&&abs(o.z-z)<.005);
      if(tree){tree.stem={which,i};continue}
    }
    // Only the cells touching a tire or bumper are visited during play.
    const k=key(x,z,8);
    let group=verge.get(k);if(!group)verge.set(k,group=[]);
    group.push(roots,which,i)
  }
 }
 function write(which,i,x,z,rate){
  which.setXYZW(i,x,z,simTime,rate);
  which.addUpdateRange?.(4*i,4);which.needsUpdate=true;
 }
 function hit(c,o,patch){
   const {nx,nz,dx,dz}=patch;
   const arm=dx*nz-dz*nx;
   const speed=-(c.vx*nx+c.vz*nz+(c.w+c.twist)*arm);
   const threshold=3.15+o.r*27;
   if(speed<threshold)return false;
   const loss=min(speed*.51,(3.3+o.r*16)*(.82+.18*bodyMass(c))/(1+.3*arm*arm));
   c.vx+=nx*loss;c.vz+=nz*loss;setYaw(c,c.w+c.twist+arm*loss*.32);
   o.down=true;
   const len=max(1,hypot(c.vx,c.vz));
   write(o.stem.which,o.stem.i,c.vx/len,c.vz/len,clamp(2.05-.9*o.r+speed*.009,1.3,3.2));
   deposit(c,dx,dz,nx,nz,loss,0,'wood');
   crashEvent(c,loss*1.31,'wood',dx,dz,nx,nz);
   shake=simTime+.53;
   return true
 }
 function sweep(c){
  if(shake>=0&&simTime>=shake){shadowAt.x=1e6;shake=-1}
  if(c.air>.08||c.wet||c.speed<.6||(lastX-c.x)**2+(lastZ-c.z)**2<.16)return;
  lastX=c.x;lastZ=c.z;
  const a=cos(c.h),b=sin(c.h),d=max(.01,hypot(c.vx,c.vz));
  for(let u=floor((c.x-3)/8);u<=floor((c.x+3)/8);u++)
   for(let v=floor((c.z-3)/8);v<=floor((c.z+3)/8);v++){
    const group=verge.get(u*2048+v);if(!group)continue;
    for(let j=0;j<group.length;j+=3){
     const g=group[j],which=group[j+1],i=group[j+2];
     if(which.getW(i))continue;
     const x=g.getX(i)-c.x,z=g.getZ(i)-c.z,h=g.getW(i),y=g.getY(i);
     if(abs(x*a+z*b)>1.02+min(.5,h*.2)||abs(x*b-z*a)>2.4||y>c.y+1.15||y+h<c.y+.08)continue;
     write(which,i,c.vx/d,c.vz/d,clamp(5+c.speed*.33,5,17));
     if(h>1.47&&c.speed>6&&typeof scatter==='function'&&fragments.length){
       scatter({x:g.getX(i),y:c.y+.47,z:g.getZ(i),nx:-c.vx/d,nz:-c.vz/d,force:min(c.speed*.55,14),kind:'brush'},c,5);
     }
    }
   }
 }
 return {bind,hit,sweep,shader}
})();

// Small fixed pools shared by all the visible cars. Flight is evaluated
// from the impact record so replay, slow motion and scrubbing agree.
const salvage=(()=>{
 const groups=[],pivot=new T.Object3D(),tint=new T.Color();
 function build(){
   const b=new Batch(),w=new Batch();
   // Curved bumper skin with an exposed inner reinforcement and torn ends.
   const edge=(i,band)=>{
     const x=i/8,q=x*x,bevel=[-.015,-.054,-.061,.001,.072,.074];
     return V(.758*x,[-.102,-.079,.025,.092,.083,-.086][band]+.031*x+.018*sin(i*.62)+
      (i===8||i===-8?.038*sin(band*5+i):0),.243*q*q+.091*q+bevel[band]);
   };
   for(let i=-8;i<8;i++)for(let k=0;k<6;k++){
     const j=(k+1)%6;
     b.face(edge(i,k),edge(i+1,k),edge(i+1,j),edge(i,j),
       k===0||k>3?[.145,.148,.174]:k===3?[.66,.71,.76]:[.922,.941,.975]);
   }
   for(const sign of [-1,1]){
     b.beam(V(sign*.63,-.044,.125),V(sign*.7,-.076,.363),.025,[.23,.25,.27],5);
     b.beam(V(sign*.33,.02,.046),V(sign*.35,.06,.18),.021,[.29,.33,.35],5);
   }
   const alloy=[.68,.68,.65],dark=[.102,.108,.118],rubber=[.057,.059,.067];
   w.beam(V(-.092,0,0),V(.092,0,0),.314,rubber,26);
   for(const sign of [-1,1]){
     const ring=(x,r,t)=>V(x*sign,r*sin(t),r*cos(t));
     const band=(a,h,l,c,r,z,tone)=>w.face(ring(l,r,a),ring(l,r,h),ring(c,z,h),ring(c,z,a),tone);
     for(let n=0;n<26;n++){
       const a=n*tau/26,h=(n+1)*tau/26;
       band(a,h,.092,.117,.314,.288,[.099,.102,.108]);
       band(a,h,.117,.124,.288,.229,rubber);
       band(a,h,.124,.127,.229,.211,alloy);
       band(a,h,.127,.092,.211,.191,[.265,.268,.29]);
       band(a,h,.092,.092,.191,.001,dark);
     }
     for(let n=0;n<10;n++){
       const a=n*tau/10;
       w.face(ring(.131,.044,a-.24),ring(.131,.044,a+.24),ring(.123,.219,a+.202),ring(.123,.219,a+.07),alloy);
     }
     w.beam(V(.091*sign,0,0),V(.135*sign,0,0),.054,alloy,10,.04);
   }
   const vs=vertex.replace('modelMatrix*vec4(position','modelMatrix*instanceMatrix*vec4(position')
    .replace('mat3(modelMatrix)*normal','mat3(modelMatrix*instanceMatrix)*normal').replace('C=tint;', 'C=tint*instanceColor;');
   const mat=shader('col=haze(lighting(C,normalize(N),shadow(P)),D,dist);',{},vs);
   for(const geo of [b.geo(),w.geo()]){
     const mesh=new T.InstancedMesh(geo,mat,31);mesh.frustumCulled=false;
     mesh.setColorAt(0,tint);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
     mesh.count=0;mesh.visible=false;scene.add(mesh);groups.push(mesh)
   }
 }
 function start(){for(let group of groups)group.count=0}
 function draw(v,index){
   let time=simTime-v.wreckAt;if(time<0||time>10)return;
   if(!groups.length)build();
   for(let j=0;j<2;j++){
     const g=groups[j],s=v.corner;
     const t=min(time,6),r=j?.62:1.46;
     const d=(1-exp(-t*r))/r;
     const fly=j?1:.54;
     const x=v.pieceX+v.pieceVX*d+cos(v.pieceYaw)*s*(.12+.66*fly+1.56*d)*fly;
     const z=v.pieceZ+v.pieceVZ*d+sin(v.pieceYaw)*s*(.12+.66*fly+1.56*d)*fly;
     const floorY=surface(x,z);
     const energy=clamp(hypot(v.pieceVX,v.pieceVZ)/19);
     let y=v.pieceY-floorY,h=j?.312:.107,vy=(j?3.6:2.9)+1.61*energy+.58*sin(4.7*index),remaining=t;
     for(let i=0;i<4;i++){
       const flight=(vy+sqrt(max(0,vy*vy+19.62*max(0,y-h))))/9.81;
       if(remaining<flight){y+=remaining*(vy-4.905*remaining);break}
       remaining-=flight;y=h;vy=(9.81*flight-vy)*(j?.49:.31)
     }
     pivot.position.set(x,floorY+max(h,y)-smooth((time-8.8)/1.2),z);
     const settle=smooth((t-1.7)/1.33);
     if(j)pivot.position.y-=.176*settle;
     pivot.rotation.set(j?-d*(16+20*energy):PI*2*min(1,t/(1+.33*energy)),v.pieceYaw+(j?.51:4.6)*s*d,
       j?.28*sin(t*8)*exp(-t)+s*settle*PI*.5:s*PI*2*min(1,t/(1.07+.276*energy)),'YXZ');
     pivot.updateMatrix();g.setMatrixAt(g.count,pivot.matrix);
     if(j)tint.setRGB(1,1,1);else tint.setRGB(...rgb(localCoat(index)));
     g.setColorAt(g.count++,tint)
   }
 }
 function finish(){for(let g of groups){g.visible=!!g.count;if(g.visible)g.instanceMatrix.needsUpdate=g.instanceColor.needsUpdate=true}}
 return {start,draw,finish}
})();
