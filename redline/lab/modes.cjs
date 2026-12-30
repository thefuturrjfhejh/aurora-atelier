const fs=require("fs"),vm=require("vm"),assert=require('assert');
const g=fs.readFileSync('src/game.js','utf8'),v=fs.readFileSync('src/volare.js','utf8');
let core=g.slice(g.indexOf('let handling='),g.indexOf('let mechanical='));
let controls=g.slice(g.indexOf('function input()'),g.indexOf('let lastJump='));
let club=v.slice(v.indexOf('leaveDriftClub();'),v.indexOf('clearHistory();clearDriveway(player);clearSkids();',v.indexOf('leaveDriftClub();')));
const env={console,assert,abs:Math.abs,player:{launchId:3,q:{strip:true}},readSave:(k,d)=>k==='handling'?2:d,keys:new Set(),pad:null,event:null,manual:false,max:Math.max,clamp:(x,a=0,b=1)=>Math.min(b,Math.max(x))};
vm.runInNewContext(core+controls+';assert.equal(handling,1);let n=3;'+club+';assert.equal(input().handling,2);player.launchId=-1;assert.equal(input().handling,1);console.log("Sport -> Drift Club -> Sport OK")',env)

