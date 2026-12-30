// Node 22+. Run from the redline directory. Captures the WebGL canvas only, never the screen.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join, resolve, extname, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

const home = resolve('.');
const server = createServer((req, res) => {
  const file = resolve(home, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(home + sep) || !existsSync(file) || !['.js','.html','.json','.bin'].includes(extname(file))) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', {'.js':'text/javascript', '.html':'text/html; charset=utf-8',
    '.json':'application/json', '.bin':'application/octet-stream'}[extname(file)]);
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = mkdtempSync(join(tmpdir(), 'aurora-test-'));
const port = join(profile, 'DevToolsActivePort');
const chrome = spawn(process.env.CHROME || 'google-chrome', [
  '--headless=new', '--no-first-run', '--disable-extensions', '--disable-background-networking',
  '--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio', '--window-size=1280,720',
  '--use-angle=' + (process.env.ANGLE || 'gl'), '--remote-debugging-port=0',
  '--user-data-dir=' + profile, 'about:blank'
], {stdio:'ignore'});
let ws, seq = 0;
const pending = new Map(), errors = [];
function call(method, params = {}) {
  return new Promise((resolve, reject) => {
    pending.set(++seq, {resolve,reject});
    ws.send(JSON.stringify({id:seq,method,params}));
  });
}
async function run(expression, userGesture=false) {
  const v = await call('Runtime.evaluate', {expression, userGesture, returnByValue:true, awaitPromise:true});
  if (v.exceptionDetails) throw Error(v.exceptionDetails.exception?.description || v.exceptionDetails.text);
  return v.result.value;
}
const deadline = setTimeout(() => { chrome.kill(); process.exitCode = 1; ws?.close(); server.close(); }, 290000);
try {
  for (let i=0; !existsSync(port) && i<100 && chrome.exitCode===null; i++) await delay(100);
  assert(existsSync(port), 'Chrome did not start.');
  const pages = await fetch('http://127.0.0.1:' + readFileSync(port,'utf8').split('\n')[0] + '/json').then(r=>r.json());
  ws = new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,no)=>{ ws.onopen=ok; ws.onerror=no; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
    } else if (m.method==='Runtime.exceptionThrown') {
      const d=m.params.exceptionDetails;
      errors.push(d.exception?.description || d.text);
    } else if (m.method==='Network.requestWillBeSent') {
      const u = new URL(m.params.request.url);
      if (/^https?:$/.test(u.protocol) && u.origin!==origin) errors.push('Unexpected external request');
    }
  };
  for (const key of ['Page','Runtime','Network']) await call(key+'.enable');
  const offline = process.argv.includes('--offline');
  await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:"try{localStorage.setItem('aurora.redline.quality','1')}catch{}"});
  await call('Page.navigate',{url:offline ? pathToFileURL(resolve('Play Selva Redline.html')).href : origin+'/Aurora.html'});
  for(let i=0;i<750;i++){
    if(errors.length) throw Error(errors.join('\n'));
    const state=await run('window.FAILED || (document.getElementById("splash")?.style.display==="none" ? 1 : 0)');
    if(state===1)break;
    if(state)throw Error(state);
    await delay(200);
  }
  assert.equal(await run('document.getElementById("splash").style.display'),'none');
  console.log('Ready',await run('[cam,weather,handling,player.spec,traffic.length,gl.getError()]'));
  assert.equal(await run('initSound();sound.ac.resume().then(()=>sound.ac.state)',true), 'running');
  const info = await run('(()=>{driving=true; paused=false;keys.add("KeyW");for(let i=0;i<22;i++)physics(1/60,input());keys.delete("KeyW");updateSound(player);return [player.speed,!!sound.space.samples]})()');
  assert(info[0]>1&&info[1]);
  console.log('Throttle and V8 sample bank passed',info);
  mkdirSync('captures',{recursive:true});
  async function shot(name,expr) {
    console.log('Capturing',name);
    const data=await run('(async()=>{'+expr+';draw(.019);draw(.019);draw(.019);if(gl.getError()||window.FAILED)throw Error(window.FAILED||"WebGL");return renderer.domElement.toDataURL("image/jpeg",.97).split(",")[1]})()');
    const jpg=Buffer.from(data,'base64');
    assert(jpg.length>22000,'Empty canvas');
    writeFileSync('captures/'+name+'.jpg',jpg);
  }
  if(offline)await shot('offline','cam=0');
  else {
    await shot('forest','cam=0');
    await shot('cabin','cam=5');
    await shot('hairpin','cam=3;orbit=-.68;orbitLift=.28;orbitRange=5.45;');
    await shot('gravel','cam=3;orbit=2.54;orbitLift=.23;orbitRange=5.85;');
    await shot('coast','await setWeather(1);Object.assign(player,vehicle(557,.82,0));player.spec=1;look=player.h;cam=0;shadowAt.x=probePos.x=1e6');
    await shot('gold','cam=3;orbit=.68;orbitLift=.22;orbitRange=5.55;');
  }
  assert.deepEqual(errors,[]);
  console.log('Render checks passed.');
} finally {
  clearTimeout(deadline);
  ws?.close(); chrome.kill(); server.close();
  await delay(600);
  rmSync(profile,{recursive:true,force:true,maxRetries:3});
}


