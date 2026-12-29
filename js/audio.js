// Аудио: приоритет — оригинальные MIDI, отрендеренные через Nokia S60 3rd Edition soundfont (FLAC/M4A),
// с WebAudio-MIDI-синтезатором как резервным вариантом.
(function(){
  const RB = window.RB = window.RB || {};
  const midiFreq = m => 440 * Math.pow(2, (m - 69) / 12);
  // Некоторые рендеры (особенно lloyd) содержат длинный хвост тишины (5-8 c).
  // Обрезаем его по последнему слышимому сэмплу, чтобы музыка зацикливалась без пауз,
  // а джинглы не «глушили» музыку на время пустого хвоста.
  function activeEnd(buf){
    if (buf._activeEnd !== undefined) return buf._activeEnd;
    try {
      const sr = buf.sampleRate, n = buf.length;
      const chs = [];
      for (let c=0; c<buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
      const th = 0.0025;
      let last = -1;
      for (let i=n-1; i>=0; i--){
        let v = 0;
        for (const d of chs){ const a = Math.abs(d[i]); if (a > v) v = a; }
        if (v > th){ last = i; break; }
      }
      const end = last >= 0 ? Math.min(buf.duration, (last + 1) / sr + 0.12) : buf.duration;
      buf._activeEnd = Math.max(0.2, end);
    } catch(e){ buf._activeEnd = buf.duration; }
    return buf._activeEnd;
  }
  class AudioSys {
    constructor(){
      this.soundSet = 'lloyd'; // см. SOUND_SETS; меняется из настроек игры (setSoundSet)
      this.enabled = true;
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noiseBuf = null;
      this.raw = {};        // ArrayBuffer из fetch
      this.buffers = {};    // decoded AudioBuffer
      this.ext = {};        // 'ogg' | 'm4a'
      this.failed = {};
      this.preloads = {};
      this.decoding = {};
      this.track = null;    // {id, loop, src, synth, started}
      this.synthTrack = null;
      this.timer = null;
      this.pendingMusic = null;
      this.pendingJingles = [];
    }
    // Наборы рендеров: 'lloyd' — реальный банк N95 (Lloyd Bank 05.05 из прошивки),
    // 'charlie' — Charlie Bank (S60 2nd), 'tongbao' — Tongbao Bank (S40),
    // 'reference' — Series60_3rd_edition.sf2 (community-рендер)
    static SOUND_SETS = ['lloyd','charlie','tongbao','reference'];
    fetchAudio(id, ext){
      const order = [this.soundSet].concat(AudioSys.SOUND_SETS.filter(s => s !== this.soundSet));
      const tryFetch = list => {
        if (!list.length) return Promise.reject(new Error('all sets failed'));
        const [first, ...rest] = list;
        return fetch('assets/audio/' + first + '/' + id + '.' + ext)
          .then(r => { if (!r.ok) throw new Error('http '+r.status); return r.arrayBuffer(); })
          .catch(() => tryFetch(rest));
      };
      return tryFetch(order);
    }
    setSoundSet(s){
      if (!AudioSys.SOUND_SETS.includes(s) || s === this.soundSet) return;
      this.soundSet = s;
      // сбросить загруженные буферы и перезапустить текущий трек из нового набора
      const wasId = this.track ? this.track.id : null;
      const wasLoop = this.track ? this.track.loop : true;
      this.buffers = {}; this.raw = {}; this.preloads = {}; this.failed = {}; this.decoding = {};
      this.stopMusic();
      this.pausedTrack = null;
      if (wasId && this.enabled) this.playMusic(wasId, wasLoop);
    }
    preload(ids){
      for (const id of ids.map(String)){
        if (this.raw[id] || this.preloads[id] || this.failed[id]) continue;
        const p = this.fetchAudio(id, 'flac')
          .then(ab => { this.raw[id] = ab; this.ext[id] = 'flac'; if (this.ctx && this.ctx.state === 'running') this.decode(id); })
          .catch(() => this.fetchAudio(id, 'm4a')
            .then(ab => { this.raw[id] = ab; this.ext[id] = 'm4a'; if (this.ctx && this.ctx.state === 'running') this.decode(id); })
            .catch(() => { this.failed[id] = true; }));
        this.preloads[id] = p;
      }
    }
    decode(id){
      if (this.buffers[id] || this.decoding[id] || !this.raw[id] || !this.ctx) return;
      this.decoding[id] = true;
      const fail = () => {
        this.decoding[id] = false;
        if (this.ext[id] !== 'm4a'){
          this.raw[id] = null; this.ext[id] = null;
          this.fetchAudio(id, 'm4a')
            .then(ab => { this.raw[id] = ab; this.ext[id] = 'm4a'; this.failed[id] = false; this.decode(id); })
            .catch(() => { this.failed[id] = true; this.onBufferReady(id); });
        } else {
          this.failed[id] = true; this.onBufferReady(id);
        }
      };
      try {
        const copy = this.raw[id].slice(0);
        this.ctx.decodeAudioData(copy).then(buf => {
          this.buffers[id] = buf; this.decoding[id] = false;
          this.onBufferReady(id);
        }).catch(fail);
      } catch(e){ fail(); }
    }
    onBufferReady(id){
      if (this.track && this.track.id === id && !this.track.started) this.startTrackIfReady();
      // pending jingles
      if (this.pendingJingles.length){
        const rest = [];
        for (const j of this.pendingJingles){
          if (j.id === id) this.playJingleBuffer(j.id, j.opt);
          else rest.push(j);
        }
        this.pendingJingles = rest;
      }
    }
    decodeAllPreloaded(){
      if (!this.ctx) return;
      for (const id of Object.keys(this.raw)) this.decode(id);
    }
    markGesture(){ this.userGesture = true; this.unlock(); }
    unlock(){
      if (!this.userGesture) return;
      if (this.ctx){
        if (this.ctx.state === 'suspended'){
          this.ctx.resume().then(()=>{ this.decodeAllPreloaded(); this.onRunning(); }).catch(()=>{});
        } else if (this.ctx.state === 'running'){
          this.decodeAllPreloaded(); this.onRunning();
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.9 : 0; this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.55; this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.72; this.sfxGain.connect(this.master);
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i=0;i<len;i++) d[i] = Math.random()*2-1;
        this.timer = setInterval(()=>this.schedule(), 40);
        if (this.ctx.state === 'suspended'){
          this.ctx.resume().then(()=>{ this.decodeAllPreloaded(); this.onRunning(); }).catch(()=>{});
        } else { this.decodeAllPreloaded(); this.onRunning(); }
      } catch(e){ this.ctx = null; }
    }
    onRunning(){
      if (this.track && !this.track.started) this.startTrackIfReady();
    }
    setEnabled(b){
      this.enabled = !!b;
      if (this.master) this.master.gain.value = this.enabled ? 0.9 : 0;
      if (!this.enabled) this.stopMusic();
    }
    stopSquare(){}
    stopMusic(){
      if (this.track && this.track.src){
        try { this.track.src.stop(); } catch(e){}
        try { this.track.src.disconnect(); } catch(e){}
      }
      this.track = null;
      this.synthTrack = null;
      if (this.musicGain && this.ctx){
        try { this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime); this.musicGain.gain.setValueAtTime(0.55, this.ctx.currentTime); } catch(e){}
      }
    }
    playMusic(id, loop){
      id = String(id); loop = loop !== false;
      if (!this.enabled) return;
      this.unlock();
      if (this.track && this.track.id === id && this.track.loop === loop) return;
      this.stopMusic();
      this.track = { id, loop, src: null, synth: false, started: false };
      if (!this.ctx) return;
      if (!this.raw[id] && !this.preloads[id] && !this.failed[id]) this.preload([id]);
      if (this.preloads[id]) this.preloads[id].then(()=>{ if (this.track && this.track.id === id && !this.track.started) this.startTrackIfReady(); });
      this.startTrackIfReady();
    }
    startTrackIfReady(){
      const tr = this.track;
      if (!tr || tr.started) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.buffers[tr.id]) return this.startTrackBuffer(tr);
      if (this.raw[tr.id] && !this.decoding[tr.id]) { this.decode(tr.id); return; }
      if (this.decoding[tr.id]) return;
      if (this.failed[tr.id] || (!this.raw[tr.id] && !this.preloads[tr.id])) this.startSynthMusic(tr);
    }
    startTrackBuffer(tr){
      const ctx = this.ctx, buf = this.buffers[tr.id];
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!tr.loop;
      if (src.loop){ src.loopStart = 0; src.loopEnd = activeEnd(buf); }
      src.connect(this.musicGain);
      tr.src = src; tr.started = true; tr.synth = false;
      tr.startT = ctx.currentTime;
      src.start();
    }
    // пауза/возобновление музыки (позиция трека сохраняется)
    pauseMusic(){
      const tr = this.track;
      if (!tr || tr.paused) return;
      if (tr.started && tr.src && this.buffers[tr.id]){
        const dur = activeEnd(this.buffers[tr.id]);
        tr.paused = true;
        tr.pausedAt = ((this.ctx.currentTime - (tr.startT||0)) % Math.max(0.01, dur) + dur) % Math.max(0.01, dur);
        try { tr.src.stop(); } catch(e){}
        try { tr.src.disconnect(); } catch(e){}
        tr.src = null;
      } else {
        this.pausedTrack = { id: tr.id, loop: tr.loop };
        this.stopMusic();
      }
    }
    resumeMusic(){
      if (this.track && this.track.paused){
        const tr = this.track;
        if (tr.started && this.buffers[tr.id]){
          tr.paused = false; tr.started = false;
          this.startTrackBufferAt(tr, tr.pausedAt || 0);
        } else { tr.paused = false; this.startTrackIfReady(); }
        return;
      }
      if (this.pausedTrack){
        const p = this.pausedTrack; this.pausedTrack = null;
        this.playMusic(p.id, p.loop);
      }
    }
    startTrackBufferAt(tr, off){
      const ctx = this.ctx, buf = this.buffers[tr.id];
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!tr.loop;
      const end = activeEnd(buf);
      if (src.loop){ src.loopStart = 0; src.loopEnd = end; }
      src.connect(this.musicGain);
      tr.src = src; tr.started = true; tr.synth = false;
      tr.startT = ctx.currentTime - (off||0);
      src.start(0, (off||0) % end);
    }
    duck(ms, level){
      if (!this.ctx || !this.musicGain) return;
      try {
        const t = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(t);
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
        this.musicGain.gain.linearRampToValueAtTime(level, t + 0.04);
        setTimeout(()=>{
          if (!this.ctx || !this.musicGain) return;
          try {
            const t2 = this.ctx.currentTime;
            this.musicGain.gain.cancelScheduledValues(t2);
            this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t2);
            this.musicGain.gain.linearRampToValueAtTime(0.55, t2 + 0.25);
          } catch(e){}
        }, Math.max(100, ms || 800));
      } catch(e){}
    }
    playJingle(id, opt){
      id = String(id); opt = opt || {};
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      if (this.buffers[id]) { this.playJingleBuffer(id, opt); return; }
      if (this.raw[id] && this.ctx.state === 'running'){
        // Поставим в очередь: onBufferReady проиграет готовый буфер (без «мёртвого» массива).
        this.pendingJingles.push({id, opt}); this.decode(id); return;
      }
      if (this.failed[id] || !this.ctx || this.ctx.state !== 'running') { this.playSynthJingle(id, opt); return; }
      // ещё не загружено — короткий синтез-фолбэк, чтобы не было тишины
      this.playSynthJingle(id, opt);
    }
    playJingleBuffer(id, opt){
      if (!this.ctx || !this.buffers[id] || !this.enabled) return;
      const ctx = this.ctx, buf = this.buffers[id];
      const dur = activeEnd(buf);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const g = ctx.createGain(); g.gain.value = (opt.gain !== undefined) ? opt.gain : 0.9;
      src.connect(g); g.connect(this.sfxGain || this.master);
      src.start(0, 0, dur);
      if (opt.duck !== false) this.duck(dur * 1000 + 150, 0.22);
    }
    // ---------- резервный MIDI-синтезатор ----------
    startSynthMusic(tr){
      if (!this.ctx || !window.MUSIC || !window.MUSIC[tr.id]) return;
      const song = window.MUSIC[tr.id];
      this.synthTrack = { id: tr.id, loop: tr.loop, song, idx: 0, cycleStart: this.ctx.currentTime + 0.05, cycleLen: song.length + 0.22 };
      tr.started = true; tr.synth = true;
      this.schedule();
    }
    playSynthJingle(id, opt){
      id = String(id); opt = opt || {};
      if (!this.enabled || !this.ctx || !window.MUSIC || !window.MUSIC[id]) return;
      const song = window.MUSIC[id];
      const start = this.ctx.currentTime + 0.01;
      const vol = (opt.gain !== undefined) ? 0.45 * opt.gain : 0.40;
      for (const ev of song.events) this.scheduleNote(ev, start + ev[0], vol, this.sfxGain || this.master);
      if (opt.duck !== false) this.duck(song.length * 1000 + 150, 0.22);
    }
    schedule(){
      if (!this.ctx || !this.synthTrack || !this.enabled) return;
      const tr = this.synthTrack;
      const horizon = this.ctx.currentTime + 0.28;
      let guard = 0;
      while (tr.idx < tr.song.events.length && guard++ < 500){
        const ev = tr.song.events[tr.idx];
        const when = tr.cycleStart + ev[0];
        if (when > horizon) break;
        this.scheduleNote(ev, Math.max(this.ctx.currentTime + 0.005, when), 0.50, this.musicGain);
        tr.idx++;
        if (tr.idx >= tr.song.events.length){
          if (!tr.loop){ this.synthTrack = null; break; }
          tr.cycleStart += tr.cycleLen; tr.idx = 0;
          if (tr.cycleStart < this.ctx.currentTime - 1) tr.cycleStart = this.ctx.currentTime + 0.05;
        }
      }
    }
    scheduleNote(ev, when, vol, dest){
      if (!this.ctx || !this.enabled) return;
      const [t, dur, midi, vel, prog, ch] = ev;
      const ctx = this.ctx;
      if (ch === 9){
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
        const g = ctx.createGain(); const f = ctx.createBiquadFilter();
        const low = midi < 45;
        f.type = low ? 'lowpass' : 'highpass'; f.frequency.value = low ? 180 : 2500;
        const d = Math.min(0.18, Math.max(0.04, dur));
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(vol * (vel/127) * (low ? 0.9 : 0.35), when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, when + d);
        src.connect(f); f.connect(g); g.connect(dest);
        src.start(when); src.stop(when + d + 0.02); return;
      }
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      let wave = 'triangle';
      if (prog === 76) wave = 'sine';
      else if (prog === 4) wave = 'sawtooth';
      else if (prog === 45 || prog === 49) wave = 'square';
      else if (prog === 35) wave = 'sawtooth';
      osc.type = wave;
      const fq = midiFreq(midi); osc.frequency.setValueAtTime(fq, when);
      const gain = vol * Math.pow(vel/127, 1.4) * (prog === 36 ? 0.55 : 0.32);
      const durS = Math.max(0.05, Math.min(dur, 3.5));
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(gain, when + 0.012);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain*0.35), when + Math.min(durS, 0.22));
      g.gain.exponentialRampToValueAtTime(0.0005, when + durS + 0.18);
      osc.connect(g); g.connect(dest); osc.start(when); osc.stop(when + durS + 0.22);
    }
    beep(freq, dur, type, vol, slideTo){
      if (!this.enabled) return; this.unlock(); if (!this.ctx) return;
      const ctx=this.ctx, t=ctx.currentTime;
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.type=type||'square'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t+dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((vol||0.2), t+0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t+dur);
      o.connect(g); g.connect(this.sfxGain||this.master); o.start(t); o.stop(t+dur+0.02);
    }
    noise(dur, vol, freq, type){
      if (!this.enabled) return; this.unlock(); if (!this.ctx) return;
      const ctx=this.ctx,t=ctx.currentTime;
      const s=ctx.createBufferSource(); s.buffer=this.noiseBuf;
      const f=ctx.createBiquadFilter(); f.type=type||'lowpass'; f.frequency.value=freq||600;
      const g=ctx.createGain();
      g.gain.setValueAtTime(vol||0.3,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
      s.connect(f); f.connect(g); g.connect(this.sfxGain||this.master);
      s.start(t); s.stop(t+dur+0.02);
    }
    sfx(name){
      if (!this.enabled) return; this.unlock(); if (!this.ctx) return;
      if (name === 'click') { if (this.buffers['86']) this.playJingle('86', {gain:0.55, duck:false}); else this.beep(660, 0.06, 'square', 0.12); }
      else if (name === 'move') this.beep(440, 0.035, 'square', 0.08);
      else if (name === 'drop') this.noise(0.12, 0.25, 1200, 'bandpass');
      else if (name === 'land') { this.noise(0.16, 0.45, 220, 'lowpass'); this.beep(110, 0.12, 'triangle', 0.25, 60); }
      else if (name === 'perfect') { this.beep(880, 0.09, 'square', 0.18); setTimeout(()=>this.beep(1320, 0.12, 'square', 0.16), 60); }
      else if (name === 'combo') { this.beep(520, 0.08, 'square', 0.15); setTimeout(()=>this.beep(780, 0.1, 'square', 0.14), 55); }
      else if (name === 'error') this.beep(180, 0.2, 'sawtooth', 0.2, 90);
      else if (name === 'place') this.noise(0.22, 0.5, 180, 'lowpass');
      else if (name === 'demolish') { this.noise(0.35, 0.5, 400, 'lowpass'); }
      else if (name === 'unlock') { if (this.buffers['87']) this.playJingle('87'); else this.beep(660,0.1,'square',0.16); }
    }
  }
  RB.audio = new AudioSys();
})();
