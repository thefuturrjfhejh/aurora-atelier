'use strict';
// Original Aurora 6 / Tempesta offline bakes. Each array is decoded and
// submitted before moving to the next to bound transient memory.
const opticsBank={}, woodland={cells:new Map(),count:0,enabled:false};
async function openLens(){
 if(!renderer.capabilities.isWebGL2||!blockSupport||!window.DecompressionStream)return;
 for(const id of ['trees','ground','groundn','cab','cabl','arm','arml']){
  const p=lensAssets[id];let s=p.d;delete p.d;
  let cursor=0;
  const flow=new ReadableStream({pull(q){
    if(cursor>=s.length){q.close();return}
    let b=s.slice(cursor,cursor+65536);cursor+=b.length;
    q.enqueue(Uint8Array.fromBase64?Uint8Array.fromBase64(b):Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
  }}).pipeThrough(new DecompressionStream('deflate-raw'));
  const bytes=new Uint8Array(p.bytes),reader=flow.getReader();
  let n=0;for(;;){const {value,done}=await reader.read();if(done)break;bytes.set(value,n);n+=value.length}
  if(n!==p.bytes)throw Error('Incomplete optics '+id);s=null;
  let texture;
  if(p.fmt==='rgba8'){
    const stride=p.w*4;
    for(let j=0;j<n;j+=stride)for(let i=j+4;i<j+stride;i++)bytes[i]+=bytes[i-4];
    texture=new T.DataTexture(bytes,p.w,p.h);
    texture.onUpdate=t=>{t.image.data=null;t.onUpdate=null};
  }else{
    const mips=[];let at=0;
    for(let i=0;i<p.mips;i++){
      const w=p.w>>i,h=p.h>>i,len=Math.ceil(w/4)*Math.ceil(h/4)*p.layers*(p.fmt==='bc1'?8:16);
      mips.push({width:w,height:h,depth:p.layers,data:bytes.subarray(at,at+len)});at+=len
    }
    if(at!==n)throw Error('Mipmap layout '+id);
    texture=new T.CompressedArrayTexture(mips,p.w,p.h,p.layers,p.fmt==='bc1'?T.RGB_S3TC_DXT1_Format:T.RGBA_S3TC_DXT5_Format);
    if(id.startsWith('ground')){texture.wrapT=texture.wrapS=T.RepeatWrapping;texture.anisotropy=2}
    stageTex(texture);
  }
  texture.magFilter=T.LinearFilter;texture.minFilter=p.mips>1?T.LinearMipmapLinearFilter:T.LinearFilter;
  texture.needsUpdate=true;renderer.initTexture(texture);opticsBank[id]=texture
 }
 woodland.enabled=true;
}
function alpineTree(x,y,z,h,orient){
 const r=randomSource((x*199321+z*91872+h*88737)|0);
 const id=key(x,z,92);let cell=woodland.cells.get(id);
 if(!cell)woodland.cells.set(id,cell={root:[],look:[],bounds:new T.Box3()});
 const deciduous=r()<.55+.2*(noise(x*.017,z*.017)-.5);
 const type=deciduous?3+floor(r()*3):r()<.6?floor(r()*3):6+floor(r()*2);
 const tint=deciduous?.1+.85*r():r()*.18;
 cell.root.push(x,y-.043*h,z,h);
 cell.look.push(orient+(r()-.5)*.48,type*3,tint,(r()<.5?1:-1)*(.83+.35*r()));
 cell.bounds.expandByPoint(V(x-h*.31,y-1,z-h*.31));cell.bounds.expandByPoint(V(x+h*.31,y+h,z+h*.31));
 woodland.count++
}

// White edge delineators with a dark sleeve and retroreflective inserts.
// Flexible posts have no hard collision. Avoid junctions and jump lips.
function markers(){
 for(const road of roads){
  if(!dirtRoad(road.id))continue;
  for(let start=18;start<road.length;start+=125){
   const posts=new Batch(),reflectors=new Batch();
   for(let s=start;s<min(road.length-12,start+125);s+=25){
    if(junction(road.id,s,11)||crests.some(c=>c.id===road.id&&abs(s-c.at)<22))continue;
    for(const sign of [-1,1]){
     let p=road.point(s,sign*(pavementWidth(road.id)+.16));
     const q=nearest(p.x,p.z);
     if(q.id!==road.id||q.d<4.06)continue;
     p.y=groundY(p.x,p.z);
     posts.box(p,.12,1.23,.089,rgb(0xc7c5b6),0,.31);
     posts.box(p,.134,.247,.109,rgb(0x181b1f),0,.811);
     posts.box(p,.134,.051,.109,rgb(0xe0ddcd),0,.959);
     reflectors.box(p,.061,.10,.115,sign>0?[1.1,.283,.079]:[.96,.885,.73],0,.814);
    }
   }
   posts.mesh('flat',scene,'detail',true);reflectors.mesh('lit',scene,'detail');
  }
 }
}

function forest(){
 if(!woodland.enabled)return;
 const r=randomSource(7198651);
 for(const road of roads){
  const id=road.id;if(id===2||id===field.id)continue;
  for(const side of [-1,1])for(let row=0;row<3;row++){
   let loose=dirtRoad(id);
   for(let s=14;s<road.length-14;s+=(2.1+r()*3.44)*(row===0?1:1.28)){
    const width=pavementWidth(id),off=width+1.81+row*5+(1+row)*r()*2.44;
    let p=road.point(s,side*off);
    if(!loose&&(p.x>-154&&id!==1||r()>.29||cultivated(nearest(p.x,p.z))))continue;
    if(inTown(id,s)||inTown(id,s-16)||inTown(id,s+16)||junction(id,s,15)||inField(p.x,p.z,10))continue;
    if(!id&&(inSpan(s,bridge,10)||inSpan(s,tunnel,10)))continue;
    const q=nearest(p.x,p.z);if(q.d<pavementWidth(q.id)+1.45)continue;
    let y=groundY(p.x,p.z);
    if(y<1.8||abs(y-p.y)>11+row*4)continue;
    const angle=Math.atan2(-side*cos(p.h),-side*sin(p.h)),h=(10+r()*11+row*1.65)*(.78+.31*noise(p.x*.013,p.z*.023));
    alpineTree(p.x,y,p.z,h,angle);occlude(p.x,p.z,3.3,.25);solid(p.x,p.z,.224,'wood',y-1,y+h*.69);
   }
  }
 }
 const vs=`
 attribute vec4 root,look,fall;
 varying vec3 P,N,C;
 varying vec2 UV;
 uniform float uTime;
 uniform vec3 uSun;
 void main(){
  vec2 ray=cameraPosition.xz-root.xz;
  #ifdef CAST_FOREST
   ray=uSun.xz;
  #endif
  vec2 toEye=ray/max(length(ray),.0001),side=vec2(toEye.y,-toEye.x);
  vec2 origin=vec2(sin(look.x),cos(look.x));
  float arc=dot(toEye,vec2(origin.y,-origin.x))*sign(look.w);
  // Fade to the central view in the distance to skip the second sample.
  float az=clamp(1.+arc*2.3*(1.-smoothstep(51.,102.,length(ray))),0.,2.);
  float h=root.w,u=uv.x-.5;
  P=root.xyz+vec3(0.,h*uv.y,0.);
  P.xz+=side*((u*h*.50*look.w)+h*.0029*sin(uTime*1.39+root.z)*uv.y*uv.y);
  ${meadow.shader}
  N=vec3(0.,1.,0.);C=vec3(look.y,az,look.z);UV=vec2(uv.x,1.-uv.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`;
 const leaf=shader(`
  float i=min(1.,floor(C.y));
  float f=smoothstep(.2,.8,C.y-i);
  vec4 a=texture(pineAtlas,vec3(UV,C.x+i),-.29);
  if(f>.001)a=mix(a,texture(pineAtlas,vec3(UV,C.x+i+1.),-.29),f);
  if(a.a<.38)discard;
  vec3 base=a.rgb;
  float leaf=smoothstep(.17,.64,1.-UV.y)*smoothstep(.003,.13,base.g-base.b);
  base=mix(base,base*vec3(1.51,.868,.61),leaf*C.z);
  float back=pow(sat(dot(D,uSun)),3.);
  float top=smoothstep(.04,.88,1.-UV.y);
  vec3 lit=mix(vec3(.786,.875,.94),vec3(.93,.97,.805),top);
  lit+=directLight()*vec3(.94,.56,.21)*top*(.46+.55*back);
  col=base*lit*(.78+.41*top);
  col*=1.-uClimate.z*.78;
  col+=base*(beamAt(P)*vec3(.87,.83,.68)+lampField(P)*vec3(.67,.45,.24));
  col=haze(col,D,dist);`,{},vs,{pineAtlas:U(opticsBank.trees)});
 const cast=shader('if(texture(pineAtlas,vec3(UV,C.x+1.)).a<.51)discard;col=vec3(1.);',{defines:{CAST_FOREST:1}},vs,{pineAtlas:U(opticsBank.trees)});
 for(const m of [leaf,cast])m.fragmentShader='uniform highp sampler2DArray pineAtlas;\n'+m.fragmentShader;
 for(const b of woodland.cells.values()){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
  for(const id of ['root','look'])g.setAttribute(id,new T.InstancedBufferAttribute(new Float32Array(b[id]),4));
  g.instanceCount=b.root.length/4;
  meadow.bind(g);
  const s=g.boundingSphere=b.bounds.getBoundingSphere(new T.Sphere());
  const mesh=new T.Mesh(g,leaf);scene.add(mesh);
  chunks.push({mesh,x:s.center.x,z:s.center.z,r:s.radius,kind:'foliage'});
  mesh.layers.enable(1);mesh.userData.base=leaf;mesh.userData.shadow=cast;casters.push(mesh)
 }
 woodland.cells.clear()
}

// Apply the Tempesta log curve in a small LUT. Re-expand the top of the
// Atelier color range before the look transform, preserving neutral paint.
function selvaCurve(){
 const N=33,d=new Uint8Array(N**3*4);
 const A=[.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143];
 const B=[1.19687,-.0528968,-.0529716,-.0980209,1.15190,-.0980434,-.0990297,-.0989612,1.15107];
 const dot=(m,i,r,g,b)=>m[i]*r+m[i+3]*g+m[i+6]*b;
 function curve(x){
   const c=clamp((Math.log2(max(x,1e-6))+12.47393)/16.5),a=c*c,b=a*a;
   return max(0,15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232)**1.42
 }
 for(let b=0,k=0;b<N;b++)for(let g=0;g<N;g++)for(let r=0;r<N;r++){
   const l=(r*.23+g*.65+b*.12)/32,v=(1.51+3.04*l**5)/1024;
   const R=curve(dot(A,0,r*r*v,g*g*v,b*b*v)),G=curve(dot(A,1,r*r*v,g*g*v,b*b*v)),Z=curve(dot(A,2,r*r*v,g*g*v,b*b*v));
   const Y=R*.2126+G*.7152+Z*.0722;
   for(let i=0;i<3;i++){
    let a=dot(B,i,R,G,Z);
    a=Y+(a-Y)*(.89+.13*smooth(l*3.2));
    d[k++]=round(255*clamp(a*(i===0?1.014:i===1?1.001:.973)+.018))
   }
   d[k++]=255
 }
 const t=new T.Data3DTexture(d,N,N,N);
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

// After runway creation so its paint atlas keeps a separate sampler budget.
function dressRoad(){
 if(!woodland.enabled)return;
 const m=mats.asphalt;
 m.uniforms.trackColour=U(opticsBank.ground);m.uniforms.trackNormal=U(opticsBank.groundn);
 m.fragmentShader='uniform highp sampler2DArray trackColour,trackNormal;\n'+m.fragmentShader
 .replace(' float sh=shadow(P)*C.g;',`
   // Eroded aggregate, an irregular shoulder and deposits of wet leaves.
   vec2 metre=vec2(UV.y,UV.x);
   vec3 patchY=texture2D(grain,metre*vec2(.008,.034)+.37).rgb;
   vec3 patchX=texture2D(grain,metre*vec2(.039,.116)).rgb;
   float looseSurface=1.-step(.51,C.b);
   float edgeX=x+(.35*patchX.r+.49*patchY.g-.41);
   float sideBank=smoothstep(2.46,3.18,edgeX);
   float rutM=exp(-sq(x-.91+.09*(patchX.g-.5))*6.);
   float packedLine=mix(tire,rutM,looseSurface);
   float heat=mix(smoothstep(4.08,5.44,x),smoothstep(1.65,3.1,x),looseSurface);
   float litter=smoothstep(.42,.86,patchX.g*.51+patchY.b*.39+heat*.58-packedLine*.31-.108);
   vec3 needles=texture(trackColour,vec3(metre*.369,1.),-.31).rgb;
   float leaves=litter*smoothstep(.075,.244,max(needles.r,needles.g)-1.12*needles.b);
   vec3 groundAlbedo=texture(trackColour,vec3(metre*.28,0.),-.32).rgb;
   vec2 normals=texture(trackNormal,vec3(metre*.28,0.),-.13).ag-.5;
   vec2 litterN=texture(trackNormal,vec3(metre*.37,1.)).ag-.5;
   float trackWater=.62*patchY.r+.31*patchX.b+.227*packedLine+.068*heat;
   if(looseSurface>.5){
     vec3 bed=texture(trackColour,vec3(metre*.31,4.)).rgb;
     vec3 moss=texture(trackColour,vec3(metre*.43,2.)).rgb;
     vec3 bank=mix(bed*vec3(.68,.58,.47),moss*vec3(.69,.65,.49),smoothstep(2.89,4.22,edgeX));
     vec3 lane=groundAlbedo*vec3(1.14,1.05,.984)*(.76+.42*patchY.g-.124*packedLine);
     lane*=mix(vec3(1.14,.976,.822),vec3(1.04,1.015,.98),uClimate.x);
     float seam=1.-smoothstep(.018,.067,abs(x-2.62));
     lane+=vec3(.124,.11,.068)*seam*smoothstep(.35,.63,patchX.r);
     asphalt=mix(lane,bank,sideBank);
     tire=packedLine;edge=sideBank;line=0.;
     grainN=normalize(n+vec3(normals.x,0.,normals.y)*.271);
   }
   asphalt=mix(asphalt,needles*vec3(1.14,.94,.727),leaves*(.56+.44*looseSurface));
   grainN=normalize(grainN+vec3(litterN.x,0.,litterN.y)*leaves*.245);
   float sh=shadow(P)*C.g;
 `)
 .replace('if(uClimate.x>.022&&C.b>.51)','if(uClimate.x>.022)')
 .replace('float water=sheet*(.32+.68*shallow);',`
   shallow=mix(shallow,smoothstep(.577,.716,trackWater),.35+.65*looseSurface);
   float water=sheet*(.21+.79*shallow)*(1.-leaves*.51)*(1.-looseSurface*sideBank*.85);
   col*=1.-.074*sheet*shallow;
   col+=vec3(.057,.049,.044)*looseSurface*(1.-sideBank)*(1.-.9*uClimate.z);
 `)
 .replace('(.49-.22*shallow)+(puddles.rb-.5)*.037','(.32-.305*shallow)+(puddles.rb-.5)*.016')
 .replace('float angle=.16+.71*pow(cosEye,3.26);','float angle=.216+.659*pow(cosEye,2.55);')
 .replace('visible*image.a*.935','visible*image.a*.986');
}
