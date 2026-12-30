const fs=require('fs'),vm=require('vm'),assert=require('assert'),THREE=require('../src/three.min.js');
const source=['region','route','bumper','hull','contact','physics','traffic','redline','stunt'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
function measure(){
 const dt=1/120;
 for(const wet of [0,1])for(const speed of [19,27,36]){
 const c=vehicle(580,.82,10);c.spec=1;c.vx=speed*sin(c.h);c.vz=-speed*cos(c.h);c.speed=speed;
 let peak=0,slide=0,offset=0,air=0,spin=0;
 for(let i=0;i<160;i++){
   stepCar(c,dt,{gas:1,steer:i>7&&i<85?1:0,digital:true,freePower:true,redline:true,handling:1},null,wet);
   const side=abs(c.vx*cos(c.h)+c.vz*sin(c.h));peak=max(peak,side);slide+=side*dt;offset=max(offset,c.q.d);air+=Number(c.air>0);spin=max(spin,c.spinForce);
 }
 if(speed===27)assert(slide<.5&&offset<3.2&&air===0);
 console.log(wet?'wet':'dry',speed,'peak, slide, offset, air ticks, spin',...[peak,slide,offset,air,spin].map(n=>n.toFixed(2)));
 }
}
vm.runInNewContext(source+';let simTime=0;const say=()=>{},shadowAt={x:0},event=null,player=vehicle(580,.82,10);('+measure.toString()+')()',{THREE,console,assert},{timeout:6500});
