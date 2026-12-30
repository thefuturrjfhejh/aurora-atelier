const fs=require('fs'),vm=require('vm'),assert=require('assert');
const rig=fs.readFileSync('lab/impact.cjs','utf8');
const prefix=rig.slice(rig.indexOf('const source='),rig.indexOf('function sprint('));
const THREE=require('../src/three.min.js');
const checks=`
const dt=1/120;
for(const direction of [-1,1]){
 density=1;seedTraffic();
 const target=traffic[12],p=target.path.lane[target.cell],h=p.h;
 const v=direction<0?34:47;
 Object.assign(player,vehicle(p.s,1.46,10),{h:direction<0?angle(h+PI):h,x:p.x+direction*-11*sin(h),z:p.z+direction*11*cos(h),vx:direction*v*sin(h),vz:-direction*v*cos(h),speed:v});
 let first=0;
 for(let i=0;i<145;i++){
  driveTraffic(dt,player);stepCar(player,dt,{freePower:true,redline:true,handling:1,gas:0},contactTraffic);
  if(target.body&&!first)first=i;simTime+=dt;
 }
 console.log('live traffic',direction,first,!!target.wreck,target.v);
 assert(first>0&&target.wreck);
}
{
 const finished=testCar(-50,0),p=testCar(-53.9,12);
 const race={rivalTime:20,rivalS:100,start:0,total:100,time:21};
 sprintStep(race,finished,p,dt);
 assert(race.bumps===1&&hypot(finished.vx,finished.vz)>1);
 console.log('Stopped sprint opponent moved on impact.');
}
for(const wet of [0,1])for(const speed of [18,32,49]){
 const car=testCar(-94,speed);
 let stop=0,turn=0,peak=0,glide=0;
 for(let i=0;i<190;i++){
  const steer=i>=15&&i<48?1:0;
  stepCar(car,dt,{steer,digital:true,gas:i<48?1:0,brake:0,handling:1,redline:true,freePower:true},null,wet);
  if(i===47)turn=car.h;
  if(i>=48){
   const lat=abs(car.vx*cos(car.h)+car.vz*sin(car.h));
   peak=max(peak,lat);glide+=lat*dt;
   if(!stop&&lat<.3&&abs(car.w)<.08)stop=(i-47)*dt;
  }
 }
 assert(stop>0&&stop<.85&&glide<1.2);
 console.log(wet?'wet':'dry','release at',speed,'m/s settle s, continued yaw deg, slide m, peak lateral',...[stop,abs(angle(car.h-turn))*180/PI,glide,peak].map(n=>n.toFixed(3)));
}
for(const speed of [12,28,50]){
 let car=testCar(-95,speed);car.vx+=cos(car.h)*4;car.vz+=sin(car.h)*4;
 let recovery=0,slip=0;
 for(let i=0;i<360;i++){
  stepCar(car,dt,{gas:0,steer:0,brake:0,handling:1,redline:true,freePower:true});
  slip=abs(car.vx*cos(car.h)+car.vz*sin(car.h));if(slip<.3&&!recovery)recovery=i*dt;
 }
 console.log('release',speed,car.speed.toFixed(2),recovery.toFixed(3),slip.toFixed(2));
}
`;
eval(prefix+'\x60;vm.runInNewContext(source+sim+checks,{THREE,console,assert},{timeout:8000})');

