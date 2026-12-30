'use strict';
// Selva helmet view. Reuses the original Aurora 6 camera calibration and
// Tempesta steering plane. It composites at display resolution, independent
// of the raster scale of the scenery. No extra world camera is used.
function usingRally(){return cam===5&&driverView&&woodland.enabled&&glovesOn}
const rallySeat=(()=>{
const CABIN=(()=>{const a=5*PI/180,e=-5.5*PI/180,C=[.09,-.70,1.17],F=[-sin(a)*cos(e),cos(a)*cos(e),sin(e)],Rt=[cos(a),sin(a),0],U=[Rt[1]*F[2]-Rt[2]*F[1],Rt[2]*F[0]-Rt[0]*F[2],Rt[0]*F[1]-Rt[1]*F[0]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
 const proj=(x,y,z,o=[0,0])=>{const d=[x-C[0],y-C[1],z-C[2]],w=dot(d,F);o[0]=dot(d,Rt)/w;o[1]=dot(d,U)/w;return o};
 // Glass sheet in its own metres: x across, y up the slope.
 const glass=(x,y,o)=>{const v=y/.704,w=.675-.075*v,u=x/w;return proj(x,.64-.52*v-.085*u*u,.925+.475*v+.012*(1-u*u)*v,o)};
 return{C,F,Rt,U,proj,glass,yaw:a,pitch:e}})();
const WHEEL=(()=>{const C=CABIN,H=[-.37,.17,.905],T=24*PI/180,dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],ax=[[1,0,0],[0,sin(T),cos(T)],H.map((v,i)=>v-C.C[i])],B=[C.Rt,C.U,C.F],m=ax.flatMap(a=>B.map(b=>dt(a,b))),[a,b,c,d,e,f,g,h,i]=m,D=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
 const inv=new Float32Array([e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d].map(v=>v/D));return{inv,turn(q,o=new Float32Array(9)){const s=sin(q),k=cos(q);for(let r=0;r<3;r++){o[r]=m[r]*k+m[3+r]*s;o[3+r]=-m[r]*s+m[3+r]*k;o[6+r]=m[6+r]}return o}}})();
 function homo(q){const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,z=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/z,h=(dx1*sy-sx*dy1)/z,a=x1-x0+g*x1,b=x3-x0+h*x3,d=y1-y0+g*y1,e=y3-y0+h*y3,m=[a,b,x0,d,e,y0,g,h,1],k=[m[4]*m[8]-m[5]*m[7],m[2]*m[7]-m[1]*m[8],m[1]*m[5]-m[2]*m[4],m[5]*m[6]-m[3]*m[8],m[0]*m[8]-m[2]*m[6],m[2]*m[3]-m[0]*m[5],m[3]*m[7]-m[4]*m[6],m[1]*m[6]-m[0]*m[7],m[0]*m[4]-m[1]*m[3]];return new Float32Array([k[0],k[3],k[6],k[1],k[4],k[7],k[2],k[5],k[8]])}
  const a=-9*PI/180,b=76*PI/180,q=(x,y,z)=>{const y1=y*cos(b)-z*sin(b),z1=y*sin(b)+z*cos(b);return CABIN.proj(-.232+x*cos(a)-y1*sin(a),.325+x*sin(a)+y1*cos(a),.985+z1,[0,0])};const H3=homo([q(-.056,.031,.0118),q(.056,.031,.0118),q(.056,-.035,.0118),q(-.056,-.035,.0118)]);
 const shader=`
 varying vec2 coord;
 uniform sampler2D cabBase,cabLight,mirror,mapScreen,cluster;
 uniform highp sampler2DArray sleeve,armLight;
 uniform mat3 invHub,prevAngle,nextAngle,gauge;
 uniform vec4 lit,telemetry;
 uniform vec3 shiftPose,bodyTone,ambient;
 uniform vec2 tanView,move;
 uniform float frontLight,sideLight;
 float box(vec2 p,vec2 h,float r){
  vec2 d=abs(p)-h+r;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
 }
 vec4 pose(vec2 t,mat3 turn,float index){
  vec3 p=invHub*vec3(t,1.);p/=p.z;
  vec3 q=turn*p;
  vec2 uv=(mix(q.xy/q.z,t,smoothstep(.195,.32,length(p.xy)))+vec2(.44,.2))/.62*.5;
  uv=vec2(.5+uv.x,.5-uv.y);
  if(min(uv.x,uv.y)<.0||max(uv.x,uv.y)>1.)return vec4(0.);
  vec4 al=textureLod(armLight,vec3(uv,index),0.);
  vec4 a=textureLod(sleeve,vec3(uv,index),0.);
  return vec4(a.rgb*a.rgb*a.a*a.a*.6*al.a*dot(al.rgb,vec3(lit.xy,lit.z*.7+lit.w*.3)),al.a);
 }
 void main(){
  vec2 t=(coord*2.-1.)*tanView+move;
  vec2 uv=.5+t/vec2(2.12,-1.2401171875);
  vec4 c=texture2D(cabBase,uv);
  float direct=frontLight*smoothstep(-.62,.48,t.x*sideLight+.19-t.y);
  vec3 illumination=ambient+vec3(2.88,1.44,.56)*direct;
  vec3 value=c.rgb*c.rgb*2.*dot(texture2D(cabLight,uv),lit)*illumination;
  if(t.y<-.026&&t.y>-.133&&t.x>-.43&&t.x<.58){
    float paint=smoothstep(.008,.06,value.r-value.g*1.69);
    value=mix(value,bodyTone*1.29*value.r+value.b*.11,paint);
  }
  vec3 dash=gauge*vec3(t,1.);vec2 xy=dash.xy/dash.z;
  if(min(xy.x,xy.y)>0.&&max(xy.x,xy.y)<1.){
   vec3 glow=texture2D(cluster,vec2(xy.x,1.-xy.y)).rgb;
   value+=glow*glow*.51;
  }
  if(t.x<.18){
    vec4 a=pose(t,prevAngle,shiftPose.x);
    if(shiftPose.z>.001)a=mix(a,pose(t,nextAngle,shiftPose.y),shiftPose.z);
    value=value*c.a*(1.-a.a)+a.rgb*illumination;
    c.a=a.a+c.a*(1.-a.a);value/=max(.001,c.a);
  }
  // Warm instrument bounce across the suede below the windshield.
  vec2 pool=(t-vec2(.27,-.235))*vec2(4.2,8.1);
  float edge=1./(1.+dot(pool,pool));
  value+=vec3(.0012,.0041,.0047)*edge*(.5+telemetry.w);
  value+=telemetry.x*vec3(.0042,.0011,.00025)*edge;
  vec3 col=sqrt(max(vec3(0.),value*2.69));
  col=col/(1.+col*.39);
  col=max(vec3(.006,.008,.012),col*1.03-vec3(.017,.014,.012));
  if(c.a<.15&&t.y>-.08&&t.y<.39){
    // A faint double image of the dashboard at grazing angles on the glass.
    vec2 ref=.5+vec2(t.x*.976,-.183-(t.y+.068)*.41)/vec2(2.12,-1.2401171875);
    vec3 ghost=texture2D(cabBase,ref).rgb;
    float haze=(1.-smoothstep(-.1,.21,t.y))*min(1.,ambient.g);
    float weight=.011+.065*haze;
    col=mix(col,vec3(.106,.158,.174)+ghost*1.61,weight/(weight+c.a));
    c.a+=weight;
  }
  vec2 m=t-vec2(.277,.349)-move*.21;
  m.y+=m.x*.052;
  float bezel=box(m,vec2(.16,.042),.013);
  if(abs(m.x)<.011&&m.y>.031&&m.y<.17){col=vec3(.024,.027,.03);c.a=1.;}
  if(bezel<.006){
    vec2 loc=m/vec2(.32,.084)+.5+move*1.3;loc.x=1.-loc.x;
    col=texture2D(mirror,clamp(loc,.0,1.)).rgb*vec3(.68,.755,.79);
    col+=.063*smoothstep(.41,.98,loc.y);
    col=mix(col,vec3(.019,.021,.026),smoothstep(-.002,.0,bezel));c.a=1.;
  }
  vec2 p=t-vec2(.305,-.239)-move*.12;
  p.y+=p.x*.065;p.x-=p.y*.055;p.y*=1.+.31*p.x;
  float d=box(p,vec2(.143,.082),.009);
  if(d<.023){
    col*=.38+.62*smoothstep(.003,.023,d);
    if(d<.009){
     // Extruded frame, upper bevel and the reflection of the far pillar.
     vec2 loc=p/vec2(.279,.158)+.5;
     vec3 display=texture2D(mapScreen,clamp(loc,0.,1.)).rgb;
     if(telemetry.y>.5&&loc.x<.495){
       vec2 feed=vec2(loc.x*2.02,loc.y);
       display=texture2D(mirror,vec2(.718-.436*feed.x,feed.y)).rgb;
       float guide=abs(feed.x-.5+telemetry.z*.20*feed.y*feed.y);
       float lane=abs(guide-(.398-.533*feed.y));
       if(feed.y<.49&&(lane<.014||(abs(feed.y-.151)<.014&&lane<.097))){
         display=mix(display,feed.y>.16?vec3(1.,.81,.114):vec3(1.,.14,.055),.89);
       }
     }
     display=display*(.956-.14*telemetry.w)+vec3(.008,.012,.017);
     display+=vec3(.095,.126,.138)*smoothstep(.51,.79,loc.y-loc.x*.52)*(1.-telemetry.w);
     vec3 frame=vec3(.037,.046,.049)+vec3(.16,.168,.17)*smoothstep(.06,.09,p.y)*(1.-telemetry.w);
     col=mix(display,frame,smoothstep(-.005,-.002,d));c.a=1.;
    }
  }
  // Twelve individually gated shift lamps on the instrument binnacle.
  vec2 bar=vec2((p.x+.118)*50.85,p.y-.097);
  if(bar.x>=0.&&bar.x<12.&&abs(bar.y)<.012){
    float i=floor(bar.x),r=length(vec2(fract(bar.x)-.5,bar.y*51.));
    vec3 lamp=i<7.?vec3(.13,.91,.62):i<10.?vec3(1.,.72,.15):vec3(1.,.12,.03);
    float on=smoothstep(i+.14,i+.91,telemetry.x*12.);
    col*=.52+.48*smoothstep(.30,.6,r);
    col+=lamp*(.083+on)*((1.-smoothstep(.19,.31,r))+.21*(1.-smoothstep(.18,.68,r)));
    c.a=1.;
  }
  gl_FragColor=vec4(col,c.a);
 }`;
 let scene,u,k=12;
 const cut=()=>new T.Matrix3();
 function init(){
  const c=opticsBank;
  u={cabBase:U(c.cab),cabLight:U(c.cabl),sleeve:U(c.arm),armLight:U(c.arml),
    mirror:U(cabin.mirror.texture),mapScreen:U(cabin.nav.atlas),cluster:U(cabin.dash),
    invHub:U(cut().fromArray(WHEEL.inv)),prevAngle:U(cut()),nextAngle:U(cut()),gauge:U(cut().fromArray(H3)),
    lit:U(new T.Vector4()),telemetry:U(new T.Vector4()),frontLight:U(0),sideLight:U(0),ambient:U(V()),bodyTone:U(V()),
    tanView:U(new T.Vector2()),move:U(new T.Vector2()),shiftPose:U(V())};
  const mat=new T.ShaderMaterial({vertexShader:film.vertexShader,fragmentShader:shader,uniforms:u,
    depthTest:false,depthWrite:false,transparent:true});
  scene=new T.Scene();
  const quad=new T.Mesh(filmScene.children[0].geometry,mat);quad.frustumCulled=false;scene.add(quad);
 }
 function render(c){
  if(!scene)init();
  const tx=clamp(.508*camera.aspect,.729,1.055);
  u.tanView.value.set(tx,min(.585,tx/camera.aspect));
  const t=clamp(12+11.99*Math.tanh(c.steer*1.93),0,24);
  if(abs(t-k)>.56)k=round(t);
  const next=clamp(k+Math.sign(t-k),0,24);
  u.shiftPose.value.set(k,next,smooth((abs(t-k)-.18)/.65));
  WHEEL.turn((t-k)*PI/22.5,u.prevAngle.value.elements);
  WHEEL.turn((t-next)*PI/22.5,u.nextAngle.value.elements);
  // Bilinear sky visibility keeps the four baked light channels smooth
  // under trees. This avoids one-metre brightness steps.
  const sky=(dx,dz)=>{
   const x=clamp(c.x+831.5+dx,0,1022),z=clamp(c.z+1023.5+dz,0,2046);
   const k=floor(x)+1024*floor(z),f=x-floor(x);
   return mix(mix(visibility[k],visibility[k+1],f),mix(visibility[k+1024],visibility[k+1025],f),z-floor(z))/255;
  };
  const right=cos(c.h)*7,bow=sin(c.h)*7;
  const a=sky(-right,-bow),b=sky(right,bow),f=sky(bow,-right);
  const wet=atmosphere.value.y,night=atmosphere.value.z,tube=common.uTunnel.value;
  const reverse=c.vx*sin(c.h)-c.vz*cos(c.h)<-.4&&!event&&!gps&&!passengerPage&&!c.q.strip;
  u.telemetry.value.set(clamp((c.rpm-2600)/4770),+reverse,c.steer,max(night,tube));
  u.lit.value.set(1.34*f,1.59*a,1.59*b,1.16*sky(-bow,right));
  const shadow=(1.-tube*.78)*(1.-.15*wet);
  u.ambient.value.set(1.19-.97*night,1.18-.85*night,1.14-.47*night).multiplyScalar(shadow);
  u.sideLight.value=cos(c.h)*sun.x+sin(c.h)*sun.z;
  u.frontLight.value=(1.-wet)*(1.-night)*(1.-tube)*clamp((.45+sin(c.h)*sun.x-cos(c.h)*sun.z)*f);
  u.bodyTone.value.fromArray(paints[colorIndex],1);
  u.move.value.set(clamp(c.w*.011+c.kick*c.kickX*.016,-.026,.026),clamp(c.spring*.13-c.kick*.014+c.ax*.0007+.011*seatHeight,-.044,.044));
  renderer.autoClear=false;
  try{renderer.render(scene,filmCam)}finally{renderer.autoClear=true}
 }
 return {render}
})();
