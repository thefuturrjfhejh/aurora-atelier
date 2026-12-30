'use strict';
// Costa di Sole real-time reconstruction. One history per output pixel. World,
// local player body and driver's seat have distinct motion. A discontinuity
// invalidates the view, while depth and color tests reject local disocclusions.
const coastAA=(()=>{
 const mat=()=>new T.Matrix4(),pv=mat(),inv=mat(),prev=mat(),local=mat(),oldCar=mat(),seat=mat(),prevSeat=mat();
 const eyeSave=mat(),seatSave=mat(),pos=V(),lastDir=V(),direction=V();
 const seq=[[.125,-.375],[-.375,.125],[.375,.375],[-.125,-.125],[.375,-.125],[-.125,.375],[.125,.125],[-.375,-.375]];
 const state={on:false,jx:0,jy:0,inW:0,inH:0,history:false,frames:0};
 let index=0,history,screen,material,key='',lastTime=-1,lastCam=null;
 const shader=`
 varying vec2 coord;
 uniform sampler2D sceneColor,sceneDepth,history;
 uniform mat4 travel,vehicleTravel,bodySpace,seatTravel;
 uniform vec2 sizePx,jitter,viewPx;
 uniform float splitZ,valid,showCar;
 float luma(vec3 c){return dot(c,vec3(.254,.623,.123));}
 void main(){
  // A positive offset in column 2 of the perspective matrix moves projected
  // features LEFT by that amount. Look up the current sample with the same sign.
  vec2 source=clamp(coord*sizePx-jitter,vec2(1.01),sizePx-1.01);
  ivec2 p=ivec2(source);vec2 sub=source-vec2(p)-.5;
  float z=texelFetch(sceneDepth,p,0).r;
  bool interior=z<splitZ;
  if(interior)z/=max(.001,splitZ);else z=(z-splitZ)/(1.-splitZ);
  vec4 ndc=vec4(coord*2.-1.,z*2.-1.,1.);
  bool onCar=false;
  if(showCar>.5&&!interior&&z<.9984){
    vec4 b=bodySpace*ndc;
    vec3 m=b.xyz/max(.00001,b.w);
    onCar=abs(m.x)<1.165&&m.y>-.03&&m.y<1.49&&abs(m.z)<2.4;
  }
  vec4 h=interior?seatTravel*ndc:(onCar?vehicleTravel*ndc:travel*ndc);
  vec3 prior=h.xyz/max(.00001,h.w)*.5+.5;
  // Encode distance as reciprocal-depth curvature, leaving half the range
  // for the much nearer virtual cockpit when it is active.
  float code=sqrt(max(0.,1.-z));
  float predicted=sqrt(max(0.,1.-prior.z));
  float grp=interior?.51:0.;
  code=grp+min(.49,code*2.1);
  predicted=grp+min(.49,predicted*2.1);
  vec3 lo=vec3(1.),hi=vec3(0.),sum=vec3(0.),avg=vec3(0.);
  vec3 x=vec3(-1.,0.,1.)-sub.x,y=vec3(-1.,0.,1.)-sub.y;
  vec3 wx=exp2(-5.5*x*x),wy=exp2(-5.5*y*y);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec3 v=texelFetch(sceneColor,p+ivec2(i,j),0).rgb;
   sum+=v*(wx[i+1]*wy[j+1]);avg+=v;
   lo=min(lo,v);hi=max(hi,v);
  }
  sum/=dot(wx,vec3(1.))*dot(wy,vec3(1.));
  avg*=1./9.;
  float detail=clamp(luma(sum-avg)*.25,-.036,.036);
  vec3 cur=clamp(sum+detail,lo,hi);
  if(valid<.5||h.w<=0.||any(lessThan(prior.xy,vec2(0.)))||any(greaterThan(prior.xy,vec2(1.)))){
   gl_FragColor=vec4(cur,code);return;
  }
  vec4 prev=texture2D(history,prior.xy);
  float speed=length((prior.xy-coord)*viewPx);
  float reject=smoothstep(.009,.039,abs(prev.a-predicted));
  vec3 old=clamp(prev.rgb,lo,hi);
  float err=abs(luma(old-cur));
  float aligned=exp2(-6.*dot(sub,sub));
  float blend=mix(.054,.226,aligned);
  blend=max(blend,min(.49,speed*.011));
  blend=max(blend,smoothstep(.083,.31,err)*.64);
  blend=mix(blend,1.,reject);
  gl_FragColor=vec4(mix(old,cur,blend),code);
 }`;
 function init(){
  const target=()=>new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false});
  history=[target(),target()];screen=new T.Scene();
  material=new T.ShaderMaterial({vertexShader:film.vertexShader,fragmentShader:shader,
   uniforms:{sceneColor:U(outputRT.texture),sceneDepth:U(outputRT.depthTexture),history:U(null),
    travel:U(mat()),vehicleTravel:U(mat()),bodySpace:U(local),seatTravel:U(mat()),
    sizePx:U(new T.Vector2()),viewPx:U(new T.Vector2()),jitter:U(new T.Vector2()),
    splitZ:U(0),valid:U(0),showCar:U(0)},depthWrite:false,depthTest:false});
  const quad=new T.Mesh(filmScene.children[0].geometry,material);quad.frustumCulled=false;screen.add(quad)
 }
 function reset(){state.history=false;state.on=false;state.jx=state.jy=0;index=0}
 function release(){reset();if(history)for(let t of history)t.setSize(2,2)}
 function begin(w,h,ow,oh){
  if(!history)init();
  const u=material.uniforms,k=[quality,cam,driverView,weather,selectedCar,colorIndex,ow,oh,+!!replay,+!!event].join('/');
  let eye=driverView&&cabin?cabin.eye:null;
  camera.updateMatrixWorld();model.car.updateMatrixWorld(true);
  pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);inv.copy(pv).invert();
  camera.getWorldDirection(direction);
  const valid=state.history&&lastCam===camera&&key===k&&camera.position.distanceToSquared(pos)<196&&
     lastDir.dot(direction)>.87&&abs(simTime-lastTime)<.21;
  key=k;pos.copy(camera.position);lastDir.copy(direction);lastTime=simTime;lastCam=camera;
  u.travel.value.multiplyMatrices(prev,inv);
  local.copy(model.car.matrixWorld).invert().multiply(inv);
  u.vehicleTravel.value.multiplyMatrices(prev,oldCar).multiply(local);
  oldCar.copy(model.car.matrixWorld);prev.copy(pv);
  if(eye){
   eye.updateMatrixWorld();
   seat.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
   u.seatTravel.value.copy(seat).invert().premultiply(prevSeat);prevSeat.copy(seat)
  }
  u.valid.value=valid?1:0;u.showCar.value=+!!model.car.visible;
  u.sizePx.value.set(w,h);u.viewPx.value.set(ow,oh);u.splitZ.value=eye?.29:0;
  const j=seq[index%seq.length];u.jitter.value.set(j[0],j[1]);
  state.jx=j[0];state.jy=j[1];state.on=true;state.inW=w;state.inH=h;
  function offset(cam,save){
   save.copy(cam.projectionMatrix);
   cam.projectionMatrix.elements[8]+=2*j[0]/w;cam.projectionMatrix.elements[9]+=2*j[1]/h;
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  offset(camera,eyeSave);if(eye)offset(eye,seatSave)
 }
 function restore(){
  gl.depthRange(0,1);
  camera.projectionMatrix.copy(eyeSave);camera.projectionMatrixInverse.copy(eyeSave).invert();
  if(driverView&&cabin){
   cabin.eye.projectionMatrix.copy(seatSave);cabin.eye.projectionMatrixInverse.copy(seatSave).invert()
  }
  state.on=false;state.jx=state.jy=0
 }
 function resolve(w,h){
  const a=history[index&1],b=history[1-(index&1)];
  if(a.width!==w||a.height!==h||b.width!==w||b.height!==h){
   material.uniforms.valid.value=0;a.setSize(w,h);b.setSize(w,h);
  }
  material.uniforms.history.value=b.texture;
  renderer.setRenderTarget(a);renderer.render(screen,filmCam);
  index++;state.history=true;state.frames++;
  return a.texture
 }
 return {state,reset,release,begin,restore,resolve}
})();
