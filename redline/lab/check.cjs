// Bounded CPU regression check for the new spawn, tree placement on the analytic terrain,
// collision clearance, jump alignment and camera selection. No WebGL context.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),os=require('os');
if(os.freemem()<880*1048576){console.log('Deferred for RAM');process.exit(3)}
const read=name=>fs.readFileSync('src/'+name+'.js','utf8').replaceAll('\r','');
const part=(name,a,b)=>{const s=read(name),i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i,name);return s.slice(i,j)};
const source=[
 ...['region','route','bumper','hull','contact','physics'].map(read),
 part('harbor','function cultivated','function gardens'),
 part('render','const visibility =','function groundOcclusion'),
 part('selva','const opticsBank',' const vs=')+'}',
 part('game','const player =','  keys =').trim().slice(0,-1)+';',
 part('atlas','function lineUpJump','function jumpStart'),
 part('game','function command','function fitHUD'),
 `
 const keys=new Set(),salone=false,event=null,replay=null,showMap=false,paused=false;
 const save=()=>{},say=()=>{},start=()=>{};
 let cam=0,glovesOn=true;
 keys.add('ShiftLeft');command('KeyC');assert.equal(cam,4);
 woodland.enabled=true;command('KeyC');assert.equal(cam,0);command('KeyC');assert.equal(cam,5);
 command('KeyU');assert.equal(cam,4);command('KeyU');keys.clear();command('KeyC');assert.equal(cam,5);
 command('KeyC');assert.equal(cam,0);
 assert.equal(roads.length,14);assert.equal(player.q.id,10);
 forest();
 let minGap=1e6;
 for(const b of woodland.cells.values())for(let k=0;k<b.root.length;k+=4){
   let q=nearest(b.root[k],b.root[k+2]);minGap=min(minGap,q.d-pavementWidth(q.id));
 }
 assert(woodland.count>1000&&minGap>=1.45);
 console.log({woods:woodland.count,cells:woodland.cells.size,minGap,roads:roads.length,networkLength});
 player.spec=1;surfaceWater=.96;
 const gas={freePower:true,redline:true,gas:1,steer:0,brake:0,hand:false,handling:0,manual:false,digital:true};
 for(let i=0;i<240;i++)stepCar(player,1/120,gas,null,.96);
 assert(player.speed>5&&player.q.id===10&&player.q.s>585);
 console.log('2s opening throttle',player.q.s,player.speed*3.6,player.q.d);
 lineUpJump();player.spec=1;
 let airborne=0,peak=0;
 for(let i=0;i<960;i++){stepCar(player,1/120,gas,null,.96);if(player.air)airborne++;peak=max(player.air,peak);if(airborne>10&&!player.air)break;}
 assert(airborne>18&&player.air===0);
 console.log('forest landing',player.q.s,player.speed*3.6,airborne,'ticks',peak);
 `
].join('\n');
vm.runInNewContext(source,{THREE:require('../src/three.min.js'),console,assert},{timeout:5000});
