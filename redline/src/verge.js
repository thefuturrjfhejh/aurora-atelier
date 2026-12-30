'use strict';
// The low verge has its own repeatable stream, independent of world placement,
// collisions and races. The extra grass receives light but casts no shadow map.
const margins={instances:0,groups:[],available:false};
async function loadMargins(){
 if(!blockSupport||!renderer.capabilities.isWebGL2||!window.DecompressionStream)return;
 for(const k of ['clump','bush']){
  const a=vergeBank[k],buf=Uint8Array.fromBase64?Uint8Array.fromBase64(a.data):Uint8Array.from(atob(a.data),s=>s.charCodeAt(0));
  delete a.data;
  const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const raw=new Uint8Array(await new Response(stream).arrayBuffer());
  let levels=[],at=0;
  for(let i=0;i<a.mips;i++){
   const w=a.w>>i,h=a.h>>i,n=Math.ceil(w/4)*Math.ceil(h/4)*16*a.layers;
   levels.push({data:raw.subarray(at,at+n),width:w,height:h,depth:a.layers});
   at+=n;
  }
  if(at!==raw.length)throw Error('Unexpected verge texture length');
  const t=new T.CompressedArrayTexture(levels,a.w,a.h,a.layers,T.RGBA_S3TC_DXT5_Format);
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  margins[k]=stageTex(t);
 }
 margins.available=true;
}
function growMargins(){
 if(!margins.available)return;
 const vs=`
 attribute vec4 root,shape,fall;
 varying vec2 UV;
 varying vec3 P,N,C;
 uniform float uTime;
 void main(){
  vec2 d=cameraPosition.xz-root.xz;
  float dist=length(d);
  float height=root.w;
  float fade=1.-smoothstep(shape.w*.71,shape.w,dist);
  vec2 side=vec2(d.y,-d.x)/max(.001,dist);
  float wind=.022*sin(dot(root.xz,vec2(.59,.32))+uTime*1.93)*uv.y*uv.y;
  P=root.xyz;
  P.xz+=side*((uv.x-.5)*shape.x+height*wind);
  P.y+=height*(uv.y*fade-.125-.15*(1.-fade));
  ${meadow.shader}
  N=vec3(0.,1.,0.);C=vec3(shape.z,shape.y,uv.y);
  UV=vec2(uv.x,1.-uv.y);
  gl_Position=fade>.001?projectionMatrix*viewMatrix*vec4(P,1.):vec4(3.,3.,3.,1.);
 }`;
 for(const bush of [false,true]){
  const texture=margins[bush?'bush':'clump'];
  const group=new Map(),r=randomSource(bush?550891:434751);
  const material=shader(`
   vec4 sampleLeaf=texture(vergeTex,vec3(UV,C.y),-.25);
   if(sampleLeaf.a<.432)discard;
   float sh=shadow(P);
   vec3 c=sqrt(sampleLeaf.rgb)*vec3(1.05,.875,.658)*C.x*(.47+.66*C.z);
   col=lighting(c,vec3(0.,1.,0.),sh);
   col+=c*vec3(.41,.216,.055)*pow(sat(dot(D,uSun)),4.)*sh*C.z*directLight();
   col=haze(col,D,dist);`,{},vs,{vergeTex:U(texture)});
  material.fragmentShader='uniform highp sampler2DArray vergeTex;\n'+material.fragmentShader;
  for(const road of roads){
   const id=road.id,loose=dirtRoad(id),width=pavementWidth(id);
   if(id===field.id)continue;
   for(let side of [-1,1])for(let s=5;s<road.length-6;s+=(.61+r())*(bush?(loose?.61:1.69):loose?.39:1.07)){
    if(junction(id,s,12)||inTown(id,s)||inTown(id,s+4)||inTown(id,s-4))continue;
    if(!id&&(inSpan(s,bridge,12)||inSpan(s,tunnel,8)))continue;
    if(id===2&&s>127&&s<413)continue;
    const off=bush?(loose?.57:1.04)+3.07*r():loose?.01+1.68*r():.1+2.04*r();
    const p=road.point(s,(width+off)*side);
    if(inField(p.x,p.z,3))continue;
    const patch=noise(p.x*.061,p.z*.061);
    if(patch<(bush?(loose?.19:.36):loose?.11:.24))continue;
    const roadY=p.y+roadLift(id,s);
    const y=groundY(p.x,p.z);
    if(y<.67||abs(roadY-y)>(bush?2.8:1.04))continue;
    if(bush&&nearest(p.x,p.z).d<width+.54)continue;
    let keyID=key(p.x,p.z,102);
    if(!group.has(keyID))group.set(keyID,{roots:[],props:[],bound:new T.Box3()});
    let b=group.get(keyID),h=(bush?1.13+1.72*r():.62+.85*r())*(.54+.89*patch);
    let w=h*(bush?1.21:2.18);
    let base=loose&&off<.5?max(y,roadY-.09):y;
    b.roots.push(p.x,base,p.z,h);
    b.props.push(w*(r()<.5?-1:1),floor(r()*(bush?6:12)),.745+r()*.314,bush?126:75);
    b.bound.expandByPoint(V(p.x,base,p.z));margins.instances++;
   }
  }
  for(const b of group.values()){
   const g=new T.InstancedBufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
   g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
   g.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(b.roots),4));
   g.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(b.props),4));
   g.instanceCount=b.props.length/4;
   meadow.bind(g,true);
   const ball=g.boundingSphere=b.bound.expandByScalar(3.5).getBoundingSphere(new T.Sphere());
   const mesh=new T.Mesh(g,material);
   scene.add(mesh);margins.groups.push({mesh,x:ball.center.x,z:ball.center.z,range:(ball.radius+(bush?127:76))**2});
  }
 }
}
function simplifyMargins(){
 // Small stems below mirror resolution do not warrant three more passes.
 for(const {mesh} of margins.groups){mesh.layers.disable(2);mesh.layers.disable(3);mesh.layers.disable(4)}
}
function cullMargins(x,z){
 for(const b of margins.groups)b.mesh.visible=quality>=2&&(b.x-x)**2+(b.z-z)**2<b.range;
}
