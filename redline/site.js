const audio = document.querySelector('audio');
const toggle = document.querySelector('button');
const waveform = toggle.querySelector('svg');
// RMS envelope of the nine-second V8 Live clip.
const levels = [2,5,6,4,4,4,4,4,7,6,8,7,9,7,8,8,10,9,10,10,10,9,10,10,9,6,10,10,10,10,10,9,9,9,9,9,6,7,7,7,6,5,7,10,17,13,12,10,6,5,5,4,3,4,4,4];
levels.forEach((level,i)=>{
  const bar=document.createElementNS(waveform.namespaceURI,'rect');
  bar.setAttribute('x',4*i);
  bar.setAttribute('y',18-level);
  bar.setAttribute('width',2);
  bar.setAttribute('height',2*level);
  waveform.appendChild(bar);
});
function refresh(){
  const t=audio.ended?0:audio.currentTime;
  toggle.querySelector('b').textContent=audio.paused?'▶':'Ⅱ';
  toggle.setAttribute('aria-label',(audio.paused?'Play':'Pause')+' V8 Live preview');
  toggle.querySelector('time').textContent='0:0'+Math.max(0,Math.ceil(9-t));
  Array.from(waveform.children).forEach((bar,i)=>bar.style.fill=i<t/9*levels.length?'#ff5627':'');
}
for(const event of ['timeupdate','play','pause','ended'])audio.addEventListener(event,refresh);
toggle.onclick=async()=>{
  if(!audio.paused)return audio.pause();
  try{await audio.play()}catch{audio.hidden=false;toggle.hidden=true}
};
audio.hidden=true;
toggle.hidden=false;
