// Cached, synthesized body impacts and one original battle loop.
const song="/duel/art/audio/campus-rush.mp3";

export function punchSamples(context) {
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

const releaseAudio={
  fu:[143,54,"triangle"],sheng:[270,92,"triangle"],xiang:[1380,490,"triangle"],
  qi:[1080,670,"sine"],xuan:[330,180,"sine"],chi:[790,272,"triangle"],
  min:[600,280,"sine"],wei:[1840,409,"sawtooth"],yun:[472,238,"sine"]
};

function cue(c,bus,[start,end,wave],volume,duration){
  const now=c.currentTime,tone=c.createOscillator(),gain=c.createGain();
  tone.type=wave;
  tone.frequency.setValueAtTime(start,now);tone.frequency.exponentialRampToValueAtTime(end,now+duration);
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  tone.connect(gain).connect(bus);tone.start(now);tone.stop(now+duration+.01);
}

// Short filtered-noise transients, cached once per AudioContext.
export function transient(context,bus,kind,at=context.currentTime) {
  const boom=kind==="blast", land=kind==="land";
  const length=boom?.72:land?.21:.17;
  const cache=effectsCache.get(context)??{};
  effectsCache.set(context,cache);
  if(!cache[kind]){
    const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*length),context.sampleRate);
    const out=buffer.getChannelData(0);
    let low=0,mid=0;
    for(let i=0;i<out.length;i++){
      const u=i/out.length, noise=2*Math.random()-1;
      low+=(noise-low)*(boom?.027:.091);
      mid+=(noise-mid)*(.28-.23*u);
      out[i]=boom||land?(low*2.4+.57*Math.sin((boom?135:65)*Math.log(1+4*u)))*Math.exp(-5*u)
        :(mid-low)*Math.sin(Math.PI*u)*.86;
    }
    cache[kind]=buffer;
  }
  const source=context.createBufferSource();
  source.buffer=cache[kind];source.connect(bus);source.start(at);
}
const effectsCache=new WeakMap();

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
        if(e.kind==="block"||e.move==="guardCounter")cue(c,this.sfx,[740,230,"triangle"],.042,.085);
      }else if(e.kind==="swing"){
        cue(c,this.sfx,[132,57,"triangle"],.025,.075);
      }else if(e.kind==="slash"){
        transient(c,this.sfx,e.move==="awaken"&&!e.pulse?"blast":"swoosh");
        cue(c,this.sfx,releaseAudio[e.id]??[340,110,"triangle"],e.move==="awaken"?.048:.031,.09);
      }else if(e.kind==="footstep"){
        if(e.power>=3)transient(c,this.sfx,"land");
        cue(c,this.sfx,[92,45,"triangle"],e.power>=3?.048:.023,.06);
      }
    }
  }
}
