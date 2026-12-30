// Check that every packaged script matches the current source. Read in small
// blocks to avoid holding the one-file game and its assets in memory together.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),hash=require('node:crypto').createHash('sha256');
const src=fs.readFileSync('Aurora.html','utf8'),disk=fs.openSync('Play Selva Redline.html','r');
let cur=0,n=0;
function check(x){
 const data=Buffer.isBuffer(x)?x:Buffer.from(x);
 const sample=Buffer.allocUnsafe(data.length);
 assert.equal(fs.readSync(disk,sample),data.length);
 assert(sample.equals(data),'content mismatch at byte '+cur);
 hash.update(sample);cur+=sample.length
}
let last=0;
for(const m of src.matchAll(/<script src="([^"]+)"><\/script>/g)){
 check(src.slice(last,m.index));last=m.index+m[0].length;
 const file=m[1];n++;
 if(file.startsWith('assets/')){
  const f=fs.openSync(file,'r'),size=fs.fstatSync(f).size;
  const buf=Buffer.alloc(65536);
  fs.readSync(f,buf,0,2048,0);
  const head=buf.subarray(0,2048).toString("latin1").match(/const (\w+)\s*=\s*/);
  const name=head[1];
  fs.readSync(f,buf,0,64,size-64);
  const stop=size-64+buf.subarray(0,64).lastIndexOf(59);
  check('<script type="application/json">');
  for(let i=head.index+head[0].length;i<stop;){
   const got=fs.readSync(f,buf,0,Math.min(stop-i,buf.length),i);
   assert(got>0);
   check(buf.subarray(0,got));i+=got
  }
  fs.closeSync(f);
  check('</script><script>const '+name+'=(()=>{const e=document.currentScript.previousElementSibling;'+
   'const data=JSON.parse(e.textContent);e.remove();return data})()</script>')
 }else{
  const body=fs.readFileSync(file,'utf8');
  new vm.Script(body,{filename:file});
  check('<script>\n'+body.replace(/<\/script/gi,'<\\/script')+'\n</script>')
 }
}
const notice=['src/LICENSE-three.txt','CREDITS.md'].map(f=>fs.readFileSync(f,'utf8')).join('\n\n');
check(src.slice(last).replace('</html>',()=>'<script type="text/plain" id="licenses">\n'+notice+'\n</script>\n</html>'));
assert.equal(cur,fs.fstatSync(disk).size);fs.closeSync(disk);
console.log('All',n,'payloads and licenses match',cur,'bytes',hash.digest('hex'))
