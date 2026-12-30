const fs=require('fs'),vm=require('vm'),assert=require('assert'),THREE=require('../src/three.min.js');
const rig=fs.readFileSync('lab/impact.cjs','utf8');
const source=['region','route','bumper','hull','contact','physics','traffic','redline','stunt'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const setup=rig.slice(rig.indexOf('let simTime='),rig.indexOf('function sprint('));
function measure(){
 for(const film of [0,1])for(const speed of [18,32,49,70]){
 let peak=0,slide=0,residual=0,angleAt=0,settle=0;
 const c=testCar(-118,speed);
 for(let i=0;i<264;i++){
  const steer=i>=24&&i<120?1:0;
  stepCar(c,1/120,{gas:1,handling:1,digital:true,freePower:true,redline:true,steer},null,film);
  const side=abs(c.vx*cos(c.h)+c.vz*sin(c.h));
  if(i===119)angleAt=abs(angle(c.h-field.h))*180/PI;
  if(i>=120){residual+=side/120;if(!settle&&side<.35&&abs(c.w)<.09)settle=(i-119)/120}
  else{peak=max(peak,side);slide+=side/120}
 }
 console.log(film?'wet':'dry',speed,'peak, slide, turn, extra, settle',...[peak,slide,angleAt,residual,settle].map(n=>n.toFixed(2)));
 }
}
vm.runInNewContext(source+setup+'('+measure.toString()+')()',{THREE,console,assert},{timeout:6500})
