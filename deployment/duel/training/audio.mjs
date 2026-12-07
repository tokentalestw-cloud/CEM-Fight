// Cached, synthesized body impacts and one original battle loop.
const song="/duel/art/audio/campus-rush.mp3";

function punchSamples(context) {
  const rate=context.sampleRate;
  return Array.from({length:6},(_,variant)=>{
    const heavy=variant>=3, length=Math.ceil(rate*(heavy?.22:.145));
    const buffer=context.createBuffer(1,length,rate), samples=buffer.getChannelData(0);
    let rng=137+variant*7919, low=0, fast=0;
    for(let i=0;i<length;i++){
      const t=i/rate;
      rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const n=rng/2147483648-1;
      low+=.055*(n-low);fast+=.3*(n-fast);
      const thump=Math.sin(Math.PI*2*((heavy?52:68)*t+(heavy?3.1:1.8)*(1-Math.exp(-38*t))));
      const body=thump*Math.exp(-t*(heavy?21:31))*(heavy?.68:.48);
      const snap=(fast-low)*Math.exp(-t*120)*.92;
      const cloth=low*Math.exp(-t*34)*.31;
      samples[i]=Math.tanh((body+snap+cloth)*1.4)*Math.min(1,t*2100);
    }
    return buffer;
  });
}

export class AudioManager {
  unlock() {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    if(!this.context){
      const context=this.context=new Audio();
      const limiter=context.createDynamicsCompressor();
      limiter.threshold.value=-13;limiter.ratio.value=4;
      limiter.connect(context.destination);
      this.sfx=context.createGain();this.sfx.gain.value=.49;this.sfx.connect(limiter);
      this.musicBus=context.createGain();this.musicBus.gain.value=.35;this.musicBus.connect(limiter);
    }
    if(this.context.state!=="running")this.context.resume().catch(()=>{});
  }

  music(active) {
    const c=this.context;
    this.wantsMusic=active;
    if(!active){
      if(this.musicSource){
        this.musicOffset=((this.musicOffset||0)+c.currentTime-this.musicStartedAt)%this.musicBuffer.duration;
        this.musicSource.stop();this.musicSource=null;
      }
      return;
    }
    if(c?.state!=="running"||this.musicSource)return;
    if(!this.musicBuffer){
      this.loadPromise??=fetch(song).then(response=>{
        if(!response.ok)throw Error("battle score failed to load");
        return response.arrayBuffer();
      }).then(data=>c.decodeAudioData(data)).then(buffer=>{
        this.musicBuffer=buffer;
        if(this.wantsMusic)this.music(true);
      }).catch(()=>{});
      return;
    }
    const source=c.createBufferSource();
    source.buffer=this.musicBuffer;source.loop=true;source.connect(this.musicBus);
    this.musicStartedAt=c.currentTime;this.musicSource=source;
    source.start(0,this.musicOffset||0);
  }

  play(events) {
    const c=this.context;
    if(this.muted||c?.state!=="running")return;
    for(const e of events){
      if(!Number.isFinite(e.x))continue;
      const hit=e.kind==="hit"||e.kind==="block";
      if(hit){
        this.punches??=punchSamples(c);
        const heavy=e.power>=5||e.move==="awaken";
        const source=c.createBufferSource(), gain=c.createGain();
        source.buffer=this.punches[(heavy?3:0)+(this.punchIndex??0)];
        this.punchIndex=((this.punchIndex??0)+1)%3;
        source.playbackRate.value=e.kind==="block"?1.34:heavy?.9:1;
        gain.gain.value=e.kind==="block"?.46:heavy?.96:.78;
        source.connect(gain).connect(this.sfx);source.start();
      }else if(e.kind==="swing"){
        const tone=c.createOscillator(),gain=c.createGain(),now=c.currentTime;
        tone.type="triangle";
        tone.frequency.setValueAtTime(132,now);tone.frequency.exponentialRampToValueAtTime(57,now+.075);
        gain.gain.setValueAtTime(.033,now);gain.gain.exponentialRampToValueAtTime(.001,now+.08);
        tone.connect(gain).connect(this.sfx);tone.start(now);tone.stop(now+.085);
      }
    }
  }
}
