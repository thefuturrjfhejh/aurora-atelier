const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),os=require('node:os');
if(os.freemem()<880*1048576){console.log('Deferred for RAM');process.exit(3)}
const source=['region','route','bumper','hull','contact','physics','traffic','redline','stunt'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const sim=`
let simTime=0;const say=()=>{},shadowAt={x:0},event=null,player=vehicle(580,.82,10);
function testCar(s,v=0,x=-32){
 const p=runway(x,s);return Object.assign(vehicle(field.start,0,13),p,{h:field.h,q:nearest(p.x,p.z),pitch:0,
  spec:1,groundPitch:0,speed:abs(v),vx:v*sin(field.h),vz:-v*cos(field.h)});
}
function sprint(back,power){
 let p=testCar(back?124:-124),target=0,best=0,t100=0,two=0,five=0;
 const controls={redline:power,freePower:power,gas:+!back,brake:+back,steer:0,handling:0};
 for(let i=1;i<=120*18;i++){
   // Endless level runway for measuring gearing. Carry all velocity and wheel states.
   const s=alongRun(p.x,p.z);
   if(abs(s)>131)Object.assign(p,runway(-32,-Math.sign(s)*124));
   stepCar(p,1/120,controls);
   let km=p.speed*3.6;assert(Number.isFinite(km));
   if(!t100&&km>=100)t100=i/120;
   if(i===240)two=km;if(i===600)five=km;
   best=max(best,km);
 }
 console.log({back,power,t100,two,five,best,gear:p.gear,rpm:p.rpm});assert(!p.turnOver&&!p.roof);
 return best
}
assert(sprint(true,false)<43);assert(sprint(true,true)>125);
assert(sprint(false,true)>sprint(false,false)*1.2);
for(const mode of [1,2]){
 density=mode;seedTraffic();
 assert(traffic.filter(v=>v.path.lane[v.cell].id===10).length>=4);
 for(let n=0;n<120;n++){simTime+=1/120;driveTraffic(1/120,player)}
 for(let v of traffic)assert(Number.isFinite(v.y+v.x+v.h+v.z));
 console.log('traffic',mode,traffic.length,traffic.filter(v=>v.path.lane[v.cell].id===10).length)
}
function crash(v0){
 const a=testCar(-79,v0),b=testCar(-75.1,0);
 let npc={...b,index:0,cell:0,path:lanes[0],style:1,lf:0,rf:0,ls:0,rs:0,rr:0,lr:0,hold:0,spinRate:0};
 bumpMotor(a,npc);assert(npc.body);
 const impulse=hypot(npc.body.vx,npc.body.vz);
 assert(impulse>0);assert.equal(!!npc.wreck,v0>25);
 if(npc.wreck){for(let i=0;i<127;i++){driveMotorBody(npc,1/120,a);simTime+=1/120}
 assert(npc.wreck&&npc.gas===0&&npc.body);assert(alongRun(npc.x,npc.z)>-69)}
 console.log('strike',v0,impulse,!!npc.wreck,alongRun(npc.x,npc.z));
}
crash(3);crash(47);
const p=testCar(-123,30),post=runway(-32,-120.91);
solid(post.x,post.z,.224,'wood',post.y-1,post.y+8);
const g=new THREE.InstancedBufferGeometry();
g.setAttribute('root',new THREE.InstancedBufferAttribute(new Float32Array([post.x,post.y,post.z,12,p.x,p.y,p.z,.94]),4));
meadow.bind(g);collide(p);meadow.sweep(p);
assert(g.attributes.fall.getW(0)>0&&g.attributes.fall.getW(1)>0);
const before=p.vx;collide(p);assert.equal(before,p.vx);
console.log('tree broken, shrub folded, no invisible collision');

// End-to-end free-drive route exercise. The stunt test omits the player's
// separate loose trim, which does not participate in car-to-car impulses.
// Drive the three-car impact lane with the same wetness as Nebbia.
function readSave(k,d){return d} function save(){}
function stepHardware(){}
unitStart(6);
const lineupRoad=runway(0,132);
Object.assign(player,vehicle(field.start,0,13),lineupRoad,{pitch:0,h:field.h+PI,q:nearest(lineupRoad.x,lineupRoad.z),spec:1,launchId:6});
let peak=0,firstSpeed=0;
for(let i=0;i<750;i++){
 const before=player.speed;
 stepCar(player,1/120,{redline:true,freePower:true,gas:1,steer:0,brake:0,handling:0},null,.96);
 stepUnit(player,1/120,.96);simTime+=1/120;
 if(unit.direct&&!firstSpeed)firstSpeed=before*3.6;
 peak=max(peak,unit.peak);
 for(const c of [player,...unit.cars])assert(Number.isFinite(c.x+c.y+c.z+c.h+c.vy));
}
console.log('Domino: kmh, hits, total losses, travel',firstSpeed,unit.touches,unit.cars.filter(c=>c.wreck).length,peak);
assert(unit.touches===3&&firstSpeed>100&&unit.cars[0].wreck);
const rv=testCar(95,0);
let high=0;
for(let i=0;i<580;i++){
 const steering=i>=220&&i<260?.5:0;
 stepCar(rv,1/120,{freePower:true,redline:true,gas:0,brake:1,steer:steering,digital:true,handling:0},null,0);
 high=max(high,abs(rv.w));assert(Number.isFinite(rv.h+rv.x));
}
console.log('reverse steering',rv.speed*3.6,high,rv.h,rv.roof);
assert(!rv.roof&&high<2.5);

// Slow, sustained bumper contact on the level apron.
const a=testCar(-88,0),b=testCar(-83.65,0);
const pop={...b,index:0,cell:0,path:lanes[0],style:1,lf:0,rf:0,ls:0,rs:0,rr:0,lr:0,hold:0,spinRate:0,target:0};
Object.assign(player,a);
traffic=[pop];
for(let i=0;i<360;i++){
  if(pop.body){pop.hold=max(0,pop.hold-1/120);driveMotorBody(pop,1/120,player)}
  stepCar(player,1/120,{gas:.29,steer:0,brake:0,redline:true,freePower:true,handling:0},contactTraffic,0);simTime+=1/120;
}
const shove=alongRun(pop.x,pop.z)+83.65;
console.log('sustained push',shove,'m, wreck:',!!pop.wreck);
assert(shove>4&&!pop.wreck);
const rp=testCar(-87,0),braking={gas:1,brake:0,steer:0,freePower:true,redline:true};
let wentBack=0;
for(let n=0;n<600;n++){
 if(n===150){braking.gas=0;braking.brake=1}
 stepCar(rp,1/120,braking);
 if(!wentBack&&rp.vx*sin(rp.h)-rp.vz*cos(rp.h)<-1)wentBack=n;
}
console.log('brake to reverse', (wentBack-150)/120,'s, final km/h',rp.speed*3.6);
assert(wentBack>150&&rp.speed*3.6>60);
`;
vm.runInNewContext(source+sim,{THREE:require('../src/three.min.js'),console,assert},{timeout:6500})
