// Package an offline file. Write each payload separately so bundling never
// needs several UTF-16 copies of the entire game in the Node heap.
const fs=require('node:fs'),crypto=require('node:crypto'),vm=require('node:vm');
const parts=JSON.parse(fs.readFileSync('workshop/parts.json','utf8'));
if(!fs.readFileSync('assets/fold.js','utf8').includes(parts.hash))
  throw Error('Run node workshop/fold.cjs --check for this Vela');
const source=fs.readFileSync('Aurora.html','utf8'),out='Play Selva Redline.html';
const files=[...source.matchAll(/<script src="([^"]+)"><\/script>/g)];
if(files.length<10||source.match(/<script src=/g).length!==files.length)throw Error('Unresolved dependency');
const hash=crypto.createHash('sha256');
const tmp=out+'.part',fd=fs.openSync(tmp,'w');
function emit(text){
 const data=Buffer.from(text,'utf8');
 hash.update(data);
 for(let p=0;p<data.length;)p+=fs.writeSync(fd,data,p,data.length-p)
}
function insert(file){
 const body=fs.readFileSync(file,'utf8');
 if(!file.startsWith('assets/')){
  new vm.Script(body,{filename:file});
  emit('<script>\n'+body.replace(/<\/script/gi,'<\\/script')+'\n</script>');
  return;
 }
 const pack=body.trim().match(/const (\w+)\s*=\s*([\s\S]*);$/);
 if(!pack||/<\/script/i.test(pack[2]))throw Error('Unexpected asset format '+file);
 const [,name,payload]=pack;
 JSON.parse(payload);
 emit('<script type="application/json">');
 // Keep binary payloads out of the compiler, releasing the text after parsing.
 for(let n=0;n<payload.length;){
   let end=Math.min(n+262144,payload.length);
   if(/[\ud800-\udbff]/.test(payload[end-1]))end--;
   emit(payload.slice(n,end));n=end
 }
 emit('</script><script>const '+name+'=(()=>{const e=document.currentScript.previousElementSibling;'+
      'const data=JSON.parse(e.textContent);e.remove();return data})()</script>')
}
try{
 let cursor=0;
 for(const m of files){emit(source.slice(cursor,m.index));insert(m[1]);cursor=m.index+m[0].length}
 const notice=['src/LICENSE-three.txt','CREDITS.md'].map(f=>fs.readFileSync(f,'utf8')).join('\n\n');
 emit(source.slice(cursor).replace('</html>',()=>'<script type="text/plain" id="licenses">\n'+notice+'\n</script>\n</html>'))
}finally{fs.closeSync(fd)}
fs.renameSync(tmp,out);
console.log(out,fs.statSync(out).size,hash.digest('hex'),'scripts:',files.length,'peak MiB:',Math.ceil(process.resourceUsage().maxRSS/1024));
