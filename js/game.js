// Оркестратор ремастера: меню, диалоги, ввод, сохранения, сцены
(function(){
  const RB = window.RB = window.RB || {};
  const STORAGE_KEY = 'citybloxx_remaster_v1';
  const BUILD = RB.BUILD;
  const idiv = (a,b)=> Math.trunc(a/b);

  function deepClone(o){ return JSON.parse(JSON.stringify(o)); }
  function defaultSave(){
    return {
      version:1,
      settings:{ lang:'ru-RU', sound:true, lastName:'PLAYER', soundSet:'lloyd' },
      city:null,
      cityTower:null,
      quick:null,
      tut:{ cityTower:false, quickTower:false, combo:false },
      high:{ quick:[], city:[] },
      records:{ bestPop:0, bestHeight:0, bestCombo:0 }
    };
  }
  function loadSave(){
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const s = JSON.parse(raw);
      const d = defaultSave();
      s.settings = Object.assign(d.settings, s.settings||{});
      if (s.settings.lang === 'ru') s.settings.lang = 'ru-RU';
      else if (s.settings.lang === 'en') s.settings.lang = 'en-US';
      if (!window.LANG || !window.LANG[s.settings.lang]) s.settings.lang = 'ru-RU';
      s.tut = Object.assign(d.tut, s.tut||{});
      s.high = Object.assign(d.high, s.high||{});
      s.records = Object.assign(d.records, s.records||{});
      return s;
    } catch(e){ return defaultSave(); }
  }
  function keyName(){ return RB.keyName(); }
  function hexCol(n){ return '#'+((n>>>0)&0xffffff).toString(16).padStart(6,'0'); }

  class App {
    constructor(){
      this.canvases = { bg:document.getElementById('bg'), gl:document.getElementById('gl'), fg:document.getElementById('fg') };
      this.ctx = { bg:this.canvases.bg.getContext('2d'), fg:this.canvases.fg.getContext('2d') };
      this.assets = { sprites:{}, texs:{} };
      this.save = loadSave();
      RB.setLang(this.save.settings.lang);
      RB.audio.enabled = !!this.save.settings.sound;
      const sets = RB.audio.constructor.SOUND_SETS;
      this.save.settings.soundSet = sets.includes(this.save.settings.soundSet) ? this.save.settings.soundSet : 'lloyd';
      RB.audio.soundSet = this.save.settings.soundSet;
      this.gl = null;
      this.screen = 'menu';
      this.city = null;
      this.tower = null;
      this.dialog = null;
      this.pause = null; // {sel, items}
      this.langMenu = null;
      this.ostSel = 0;
      this.ostPlaying = null;
      this._ostTimer = null;
      this._ostToken = 0;
      this.hotspots = [];
      this.modalHotspots = [];
      this.hover = null;
      this.menuSel = 0;
      this.insScroll = 0;
      this.scoresScroll = 0;
      this.nameMode = false;
      this.pendingQuickResult = null;
      this.lastTime = 0;
      this.saveTimer = 0;
      this.V = { w:640, h:360, scale:1, bw:1, bh:1, dpr:1 };
      this.ready = false;
    }
    async boot(){
      const loadText = document.getElementById('loadText');
      const files = [];
      for (let i=0;i<80;i++) files.push({key:i, src:'assets/sprites/img_'+String(i).padStart(2,'0')+'.png', type:'sprite'});
      for (let i=0;i<16;i++) files.push({key:'t'+i, src:'assets/tex/t'+i+'.png', type:'tex'});
      let done=0;
      const total=files.length;
      const loadImg = f => new Promise((resolve)=>{
        const img = new Image();
        img.onload = ()=>{ done++; if (loadText) loadText.textContent = RB.x('loading')+' '+Math.round(done/total*100)+'%'; resolve({f,img}); };
        img.onerror = ()=>{ done++; console.warn('asset fail', f.src); resolve({f,img:null}); };
        img.src = f.src;
      });
      const loaded = await Promise.all(files.map(loadImg));
      for (const {f,img} of loaded){
        if (f.type==='sprite') this.assets.sprites[f.key]=img;
        else this.assets.texs[f.key]=img;
      }
      this.gl = new RB.GLRenderer(this.canvases.gl);
      if (this.gl && this.gl.ready){
        for (const name of Object.keys(this.assets.texs)){
          if (this.assets.texs[name]) this.gl.loadTexture(name, this.assets.texs[name]);
        }
      }
      RB.audio.preload(['80','81','82','83','84','85','86','87','88']);
      this.bindEvents();
      this.resize();
      if (this.save.city && this.save.city.started){
        this.city = Object.assign(RB.City.defaults(), this.save.city);
        this.city.grid = (this.city.grid||new Array(25).fill(null)).map(x=>x||null);
        if (!Array.isArray(this.city.flags)) this.city.flags = new Array(46).fill(false);
        this.city.tutWaiting = false;
        this._cityPopShown = this.city.pop; this._cityPopAnim = null;
        RB.City.computeReqs(this.city);
        RB.City.milestones(this.city);
        this.save.city = this.city;
      }
      document.getElementById('loading').classList.add('hidden');
      this.ready = true;
      this.showMenu();
      this.lastTime = performance.now();
      requestAnimationFrame(t=>this.frame(t));
    }

    persist(){
      try {
        if (this.screen === 'tower' && this.tower && !this.tower.finished){
          const snap = RB.Tower.saveState(this.tower);
          if (this.tower.mode === 'city') this.save.cityTower = snap;
          else this.save.quick = snap;
        }
        if (this.city) this.save.city = this.city;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
      } catch(e){}
    }

    // ---------- viewport ----------
    resize(){
      const dpr = Math.min(window.devicePixelRatio||1, 2);
      const cw = window.innerWidth, ch = window.innerHeight;
      const bw = Math.max(1, Math.round(cw*dpr)), bh = Math.max(1, Math.round(ch*dpr));
      let lw = bw*360/bh, lh = 360;
      if (lw < 420){ lw = 420; lh = bh*420/bw; }
      const scale = bw / lw;
      this.V = { w:lw, h:lh, scale, bw, bh, dpr };
      for (const k of ['bg','fg']){
        const c = this.canvases[k]; c.width=bw; c.height=bh;
        const ctx = this.ctx[k]; ctx.setTransform(scale,0,0,scale,0,0);
        ctx.imageSmoothingEnabled = false;
      }
      const glc = this.canvases.gl; glc.width=bw; glc.height=bh;
      if (this.gl) this.gl.resize(bw,bh);
    }
    toLogical(clientX, clientY){
      const r = this.canvases.fg.getBoundingClientRect();
      const px = (clientX - r.left) * (this.canvases.fg.width / r.width);
      const py = (clientY - r.top) * (this.canvases.fg.height / r.height);
      return { x: px / this.V.scale, y: py / this.V.scale };
    }
    addHotspot(x,y,w,h,cb){ this.hotspots.push({x,y,w,h,cb}); }
    addModalHotspot(x,y,w,h,cb){ this.modalHotspots.push({x,y,w,h,cb}); }

    // ---------- input ----------
    bindEvents(){
      window.addEventListener('resize', ()=>this.resize());
      window.addEventListener('keydown', e=>{
        if (e.target && (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
        const act = this.mapKey(e);
        if (e.code==='KeyF' && !e.ctrlKey && !e.altKey){ this.toggleFullscreen(); e.preventDefault(); return; }
        if (act || (e.key>='0'&&e.key<='9')){
          if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code)) e.preventDefault();
          if (e.repeat && (act==='ok'||act==='menu')) return;
          this.onUserGesture();
          this.onKey(act, e.key);
        }
      });
      const down = e=>{
        this.onUserGesture();
        if (e.button!==undefined && e.button!==0) return;
        const p = this.toLogical(e.clientX, e.clientY);
        this.onClick(p.x, p.y);
        e.preventDefault();
      };
      this.canvases.fg.addEventListener('pointerdown', down);
      this.canvases.fg.addEventListener('pointermove', e=>{
        const p = this.toLogical(e.clientX, e.clientY);
        const modal = !!(this.dialog || this.langMenu || this.pause);
        const hit = this.hitHotspot(p.x,p.y, modal ? this.modalHotspots : this.hotspots);
        this.canvases.fg.style.cursor = hit ? 'pointer' : (this.screen==='tower' && !modal ? 'pointer' : 'default');
      });
      window.addEventListener('wheel', e=>{
        const dy = Math.sign(e.deltaY);
        if (this.langMenu){
          const m = this.langMenu;
          m.sel = RB.clamp(m.sel + dy*2, 0, m.list.length - 1);
          this.ensureLangVisible();
        }
        else if (this.dialog){ this.dialog.scroll = Math.max(0, (this.dialog.scroll||0) + dy*14*RB.uiScale(this.V)); }
        else if (this.screen==='instructions'){ this.insScroll += dy*24; }
        else if (this.screen==='scores'){ this.scoresScroll += dy*20; }
      }, {passive:true});
      window.addEventListener('beforeunload', ()=>{ this.persist(); });
      document.addEventListener('visibilitychange', ()=>{ if (document.hidden) this.persist(); });
      const nameInput = document.getElementById('nameInput');
      const nameSave = document.getElementById('nameSave');
      nameSave.addEventListener('click', ()=>this.submitName());
      nameInput.addEventListener('keydown', e=>{
        if (e.key==='Enter'){ e.preventDefault(); this.submitName(); }
        else if (e.key==='Escape'){ e.preventDefault(); nameInput.value = this.save.settings.lastName || 'PLAYER'; this.submitName(); }
        e.stopPropagation();
      });
    }
    mapKey(e){
      switch(e.code){
        case 'ArrowUp': case 'KeyW': return 'up';
        case 'ArrowDown': case 'KeyS': return 'down';
        case 'ArrowLeft': case 'KeyA': return 'left';
        case 'ArrowRight': case 'KeyD': return 'right';
        case 'Space': case 'Enter': case 'NumpadEnter': return 'ok';
        case 'Escape': return 'menu';
        case 'KeyM': return 'menu';
        case 'Backspace': return 'back';
        default: return null;
      }
    }
    onUserGesture(){
      if (!this._gestured){
        this._gestured = true;
        RB.audio.markGesture();
        setTimeout(()=>{ this.startMusicForScreen(); }, 60);
      }
    }
    startMusicForScreen(){
      if (!RB.audio.enabled) return;
      if (this.screen==='tower') RB.audio.playMusic(81, true);
      else if (this.screen==='city') RB.audio.playMusic(82, true);
      else RB.audio.playMusic(80, true);
    }
    toggleFullscreen(){
      try {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      } catch(e){}
    }
    hitHotspot(x,y,list){
      const arr = list || this.hotspots;
      for (let i=arr.length-1;i>=0;i--){
        const h=arr[i];
        if (x>=h.x && x<=h.x+h.w && y>=h.y && y<=h.y+h.h) return h;
      }
      return null;
    }
    onClick(x,y){
      if (this.nameMode) return;
      const modal = !!(this.dialog || this.langMenu || this.pause);
      if (modal){
        const hit = this.hitHotspot(x,y,this.modalHotspots);
        if (hit) hit.cb();
        return;
      }
      const hit = this.hitHotspot(x,y);
      if (hit){ hit.cb(); return; }
      if (this.screen === 'tower' && this.tower && !this.tower.finished){
        if (!RB.Tower.tryDrop(this.tower)) { /* clicked non-button area: try drop as convenience */ }
        return;
      }
      if (this.screen === 'city' && this.city && !this.city.anim && !this.city.buildTimer){
        // click near grid/general: handled by hotspots; fallback no-op
      }
    }
    onKey(act, rawKey){
      if (this.nameMode) return;
      if (this.dialog){ this.dialogKey(act, rawKey); return; }
      if (this.langMenu){ this.langMenuKey(act, rawKey); return; }
      if (this.pause){ this.pauseKey(act); return; }
      if (this.screen === 'menu'){
        const items = this.menuItems();
        if (act==='up'){ this.menuSetSel = null; this.menuSel = (this.menuSel + items.length - 1) % items.length; RB.audio.sfx('move'); }
        else if (act==='down'){ this.menuSetSel = null; this.menuSel = (this.menuSel + 1) % items.length; RB.audio.sfx('move'); }
        else if (act==='ok'){
          if (this.menuSetSel !== null){ this._menuSetActions && this._menuSetActions[this.menuSetSel] && this._menuSetActions[this.menuSetSel](); }
          else { const it=items[this.menuSel]; if (it && it.action){ RB.audio.sfx('click'); it.action(); } }
        }
        else if (act==='menu'){ /* nothing */ }
        else if (act==='left' || act==='right'){
          const n = 4;
          this.menuSetSel = (this.menuSetSel === null) ? 0 : (this.menuSetSel + (act==='right'?1:n-1)) % n;
          RB.audio.sfx('move');
        }
      } else if (this.screen === 'city'){
        if (act==='menu' || act==='back'){ this.openPause(); return; }
        let key = act;
        if (/^[0-9]$/.test(rawKey)) key = rawKey;
        if (key) RB.City.inputKey(this.city, key, this);
      } else if (this.screen === 'tower'){
        if (act==='menu' || act==='back'){ this.openPause(); return; }
        if (act==='ok'){
          if (this.tower && !this.tower.finished){ if (!RB.Tower.tryDrop(this.tower)) RB.audio.sfx('error'); }
        }
      } else if (this.screen === 'ost'){
        this.ostKey(act, rawKey);
      } else if (this.screen === 'scores'){
        if (act==='up') this.scoresScroll = Math.max(0, this.scoresScroll - 20);
        else if (act==='down') this.scoresScroll += 20;
        else if (act==='menu'||act==='back'||act==='ok'){ this.showMenu(); }
      } else if (this.screen === 'instructions'){
        if (act==='up') this.insScroll = Math.max(0, this.insScroll - 26);
        else if (act==='down') this.insScroll += 26;
        else if (act==='menu'||act==='back'||act==='ok'){ this.showMenu(); }
      }
    }
    dialogKey(act, rawKey){
      const d = this.dialog;
      if (!d) return;
      if (act==='up'){ d.scroll = Math.max(0, (d.scroll||0) - 24); }
      else if (act==='down'){ d.scroll = (d.scroll||0) + 24; }
      else if (act==='left'){ d.sel = (d.sel + d.buttons.length - 1) % d.buttons.length; RB.audio.sfx('move'); }
      else if (act==='right'){ d.sel = (d.sel + 1) % d.buttons.length; RB.audio.sfx('move'); }
      else if (act==='ok'){ RB.audio.sfx('click'); this.closeDialog(d.sel); }
      else if (act==='menu' || act==='back'){ RB.audio.sfx('click'); this.closeDialog(d.buttons.length-1); }
    }
    closeDialog(idx){
      const d = this.dialog;
      if (!d) return;
      this.dialog = null;
      const btn = d.buttons[idx] || d.buttons[0];
      if (btn && btn.action) btn.action();
    }
    showDialog(text, image, buttons){
      const d = {
        text: String(text),
        image: image || null,
        buttons: buttons && buttons.length ? buttons : [{label:RB.x('ok')}],
        sel: 0, scroll: 0, openT: performance.now()
      };
      this.dialog = d;
      return d;
    }

    // ---------- screens / flow ----------
    showMenu(){
      if (this._ostTimer){ clearTimeout(this._ostTimer); this._ostTimer = null; }
      this._ostToken = (this._ostToken || 0) + 1;
      this.ostPlaying = null;
      this.screen = 'menu';
      this.dialog = null; this.pause = null; this.tower = null;
      this.hotspots = [];
      this.menuSel = 0;
      this.startMusicForScreen();
      this.persist();
    }
    newCity(){
      this._cityPopShown = 0; this._cityPopAnim = null;
      this.save.cityTower = null;
      this.save.city = RB.City.newCity();
      this.city = this.save.city;
      RB.City.computeReqs(this.city);
      RB.City.milestones(this.city);
      this.save.city = this.city;
      this.persist();
      this.enterCity();
    }
    confirmNewCity(){
      if (this.save.city && this.save.city.started){
        this.showDialog(RB.t(98), null, [
          {label:RB.t(9), action:()=>{ this.newCity(); }},
          {label:RB.t(10)}
        ]);
      } else this.newCity();
    }
    continueCity(){
      if (this.save.cityTower){
        this.resumeTower('city');
      } else {
        this.city = Object.assign(RB.City.defaults(), this.save.city);
        this.city.grid = (this.city.grid||new Array(25).fill(null)).map(x=>x||null);
        if (!Array.isArray(this.city.flags)) this.city.flags = new Array(46).fill(false);
        this.city.tutWaiting = false;
        this._cityPopShown = this.city.pop; this._cityPopAnim = null;
        RB.City.computeReqs(this.city);
        RB.City.milestones(this.city);
        this.save.city = this.city;
        this.enterCity();
      }
    }
    enterCity(){
      this.screen = 'city';
      this.dialog = null; this.pause = null; this.tower = null;
      this.startMusicForScreen();
      this.persist();
    }
    startTowerFromCity(bl, bD, e){
      const T = RB.Tower.init({mode:'city', bl, bD, bg:RB.TARGETS[bl-1], cheat:this.city && this.city.cheat});
      this.tower = T;
      this.save.cityTower = RB.Tower.saveState(T);
      this.screen = 'tower';
      this.dialog = null; this.pause = null;
      this.startMusicForScreen();
      this.persist();
      if (!this.save.tut.cityTower){
        this.save.tut.cityTower = true;
        this.persist();
        this.showDialog(RB.isTouch() ? RB.x('touch_drop_hint',[3]) : RB.t(55,[keyName(), 3]), null, [{label:RB.x('ok')}]);
      }
    }
    newQuick(){
      this.save.quick = null;
      const T = RB.Tower.init({mode:'quick', bl:4, bD:false, bg:40, cheat:false});
      this.tower = T;
      this.save.quick = RB.Tower.saveState(T);
      this.screen = 'tower';
      this.dialog = null; this.pause = null;
      this.startMusicForScreen();
      this.persist();
      if (!this.save.tut.quickTower){
        this.save.tut.quickTower = true;
        this.persist();
        this.showDialog(RB.isTouch() ? RB.x('touch_drop_hint',[3]) : RB.t(34,[keyName(), 3]), null, [{label:RB.x('ok')}]);
      }
    }
    confirmNewQuick(){
      if (this.save.quick){
        this.showDialog(RB.t(159), null, [
          {label:RB.t(9), action:()=>{ this.newQuick(); }},
          {label:RB.t(10)}
        ]);
      } else this.newQuick();
    }
    resumeTower(mode){
      const snap = mode==='city' ? this.save.cityTower : this.save.quick;
      if (!snap){ if (mode==='city') this.continueCity(); else this.newQuick(); return; }
      const T = RB.Tower.defaults();
      RB.Tower.loadState(T, snap);
      T.paused = false;
      this.tower = T;
      this.screen = 'tower';
      this.dialog = null; this.pause = null;
      this.startMusicForScreen();
    }
    continueQuick(){
      if (this.save.quick) this.resumeTower('quick');
      else this.newQuick();
    }
    onTowerFinished(T){
      if (T.mode === 'city'){
        const proceed = ()=>{
          let text = RB.t(93,[T.bt]);
          text += '\n'+RB.t(94,[T.bs]);
          text += '\n'+RB.t(95,[T.bC]);
          this.showDialog(text, null, [{label:RB.x('ok'), action:()=>{
            this.save.cityTower = null;
            const city = this.city || Object.assign(RB.City.defaults(), this.save.city);
            this.city = city; this.save.city = city;
            this.tower = null; this.pause = null;
            this.screen = 'city';
            // enterPlacement может открыть обучающий диалог — не затираем его!
            RB.City.enterPlacement(city, T.bl, T.bt, T.bq||0, this);
            this.startMusicForScreen();
            this.persist();
          }}]);
        };
        if (T.bq === 0){
          this.showDialog(RB.t(56), null, [{label:RB.x('ok'), action:()=>{ this.showDialogProceed = true; proceed(); }}]);
        } else if (T.bq === 2){
          this.showDialog(RB.t(57), null, [{label:RB.x('ok'), action:()=>{ proceed(); }}]);
        } else proceed();
      } else {
        // quick result
        const rec = this.save.records;
        let text = RB.t(93,[T.bt]);
        if (T.bt > rec.bestPop){ text += '\n'+RB.t(96); rec.bestPop = T.bt; }
        text += '\n'+RB.t(94,[T.bs]);
        if (T.bs > rec.bestHeight){ text += '\n'+RB.t(96); rec.bestHeight = T.bs; }
        text += '\n'+RB.t(95,[T.bC]);
        if (T.bC > rec.bestCombo){ text += '\n'+RB.t(96); rec.bestCombo = T.bC; }
        const pop = T.bt, height = T.bs, combo = T.bC;
        this.save.quick = null;
        this.persist();
        this.showDialog(text, null, [{label:RB.x('ok'), action:()=>{
          this.tower = null;
          if (this.quickQualifies(pop, height)){
            this.pendingQuickResult = {pop, height, combo, name:'PLAYER'};
            this.showNameEntry();
          } else {
            this.showMenu();
          }
        }}]);
      }
    }
    quickQualifies(pop, height){
      const list = this.save.high.quick || [];
      if (list.length < 10) return true;
      const last = list[list.length-1];
      return pop > last.pop || (pop === last.pop && height > (last.height||0));
    }
    onCityRecord(pop){
      if (!this.save.high.city) this.save.high.city = [];
      this.save.high.city.push({pop, date:Date.now()});
      this.save.high.city.sort((a,b)=> b.pop-a.pop);
      this.save.high.city = this.save.high.city.slice(0,10);
      this.persist();
    }
    showNameEntry(){
      this.nameMode = true;
      const ov = document.getElementById('nameOverlay');
      const title = document.getElementById('nameTitle');
      const inp = document.getElementById('nameInput');
      const btn = document.getElementById('nameSave');
      title.textContent = RB.x('enter_name');
      btn.textContent = RB.x('save');
      inp.value = this.save.settings.lastName || 'PLAYER';
      ov.classList.remove('hidden');
      setTimeout(()=>{ inp.focus(); inp.select(); }, 20);
    }
    submitName(){
      if (!this.nameMode) return;
      const inp = document.getElementById('nameInput');
      let name = (inp.value||'').trim().toUpperCase().slice(0,10);
      if (!name) name = 'PLAYER';
      this.save.settings.lastName = name;
      if (this.pendingQuickResult){
        const r = this.pendingQuickResult;
        this.save.high.quick = this.save.high.quick || [];
        this.save.high.quick.push({name, pop:r.pop, height:r.height, combo:r.combo, date:Date.now()});
        this.save.high.quick.sort((a,b)=> (b.pop-a.pop) || (b.height-a.height));
        this.save.high.quick = this.save.high.quick.slice(0,10);
        this.pendingQuickResult = null;
      }
      this.nameMode = false;
      document.getElementById('nameOverlay').classList.add('hidden');
      this.persist();
      this.showMenu();
    }

    // ---------- pause menu ----------
    pauseItems(){
      const items = [];
      items.push({label:RB.x('resume'), action:()=>{ this.closePause(); }});
      if (this.screen === 'city'){
        items.push({label:RB.x('newCity'), action:()=>{ this.closePause(); this.confirmNewCity(); }});
      } else if (this.screen === 'tower'){
        items.push({label:RB.x('restart'), action:()=>{
          this.closePause();
          if (this.tower.mode === 'city'){
            // перезапуск текущей башни без потери города
            const T = RB.Tower.init({mode:'city', bl:this.tower.bl, bD:this.tower.bD, bg:this.tower.bg, cheat:this.tower.cheat});
            this.tower = T; this.save.cityTower = RB.Tower.saveState(T); this.persist();
          } else {
            this.newQuick();
          }
        }});
      }
      items.push({label:RB.x('controls_title'), action:()=>{ this.closePause(); this.openInstructions(true); }});
      items.push({label: RB.audio.enabled ? RB.x('sound_on') : RB.x('sound_off'), action:()=>{
        this.toggleSound(); this.pause.items = this.pauseItems(); this.pause.sel = Math.min(this.pause.sel, this.pause.items.length-1);
      }});
      items.push({label: RB.x('language') + ': ' + RB.getLocale(), action:()=>{
        const ps = this.pause ? this.pause.sel : 0;
        this.closePause();
        this.openLangMenu(true, ps);
      }});
      items.push({label:RB.x('toMenu'), action:()=>{
        this.closePause();
        this.persist();
        this.showMenu();
      }});
      return items;
    }
    openPause(){
      if (this.dialog || this.nameMode) return;
      this.pause = { sel:0, items:this.pauseItems() };
      RB.audio.pauseMusic();
      RB.audio.sfx('click');
    }
    closePause(){ this.pause = null; RB.audio.resumeMusic(); }
    openLangMenu(fromPause, pauseSel){
      if (this.dialog || this.nameMode) return;
      const list = RB.locales();
      let idx = list.findIndex(x => x.code === RB.getLocale());
      if (idx < 0) idx = 0;
      this.langMenu = { list, sel: idx, scroll: 0, returnPause: !!fromPause, pauseSel: pauseSel || 0 };
      this.ensureLangVisible();
      RB.audio.sfx('click');
    }
    ensureLangVisible(){
      const m = this.langMenu; if (!m) return;
      const viewRows = 10;
      if (m.sel < m.scroll) m.scroll = m.sel;
      if (m.sel >= m.scroll + viewRows) m.scroll = m.sel - viewRows + 1;
      m.scroll = RB.clamp(m.scroll, 0, Math.max(0, m.list.length - viewRows));
    }
    closeLangMenu(apply){
      const m = this.langMenu; if (!m) return;
      this.langMenu = null;
      if (apply) RB.audio.sfx('click');
      if (m.returnPause){
        this.pause = { sel: m.pauseSel, items: this.pauseItems() };
      }
    }
    applyLocale(code){
      this.save.settings.lang = code;
      RB.setLang(code);
      this.persist();
    }
    langMenuKey(act, rawKey){
      const m = this.langMenu; if (!m) return;
      if (act === 'up'){ m.sel = (m.sel + m.list.length - 1) % m.list.length; this.ensureLangVisible(); RB.audio.sfx('move'); }
      else if (act === 'down'){ m.sel = (m.sel + 1) % m.list.length; this.ensureLangVisible(); RB.audio.sfx('move'); }
      else if (act === 'left'){ m.sel = Math.max(0, m.sel - 5); this.ensureLangVisible(); }
      else if (act === 'right'){ m.sel = Math.min(m.list.length - 1, m.sel + 5); this.ensureLangVisible(); }
      else if (act === 'ok'){
        const code = m.list[m.sel].code;
        this.applyLocale(code);
        this.closeLangMenu(true);
      }
      else if (act === 'menu' || act === 'back'){ this.closeLangMenu(false); }
    }
    pauseKey(act){
      const p = this.pause; if (!p) return;
      if (act==='up'){ p.sel = (p.sel + p.items.length - 1) % p.items.length; RB.audio.sfx('move'); }
      else if (act==='down'){ p.sel = (p.sel + 1) % p.items.length; RB.audio.sfx('move'); }
      else if (act==='ok'){ RB.audio.sfx('click'); const it=p.items[p.sel]; if (it) it.action(); }
      else if (act==='menu' || act==='back'){ this.closePause(); }
    }
    toggleSound(){
      RB.audio.enabled = !RB.audio.enabled;
      this.save.settings.sound = RB.audio.enabled;
      RB.audio.setEnabled(RB.audio.enabled);
      if (RB.audio.enabled) { this._gestured=true; this.startMusicForScreen(); }
      this.persist();
    }
    toggleLang(){
      const cur = RB.getLocale();
      const next = cur === 'ru-RU' ? 'en-US' : 'ru-RU';
      this.applyLocale(next);
      RB.audio.sfx('click');
    }
    // ---------- OST / Sound Test ----------
    ostEntries(){
      const music = [80,81,82,83,84,85,86,87,88].map((id,i)=>({
        kind:'music', id:String(id), num:String(i+1).padStart(2,'0'),
        label:RB.x('t'+id), loop:id<=82
      }));
      const sfxDefs = [['drop','s0'],['land','s1'],['perfect','s2'],['combo','s3'],['error','s4'],['place','s5'],['demolish','s6']];
      const sfx = sfxDefs.map(([id,key],i)=>({ kind:'sfx', id, num:'S'+(i+1), label:RB.x(key), loop:false }));
      return { music, sfx, all: music.concat(sfx) };
    }
    openOst(){
      if (this._ostTimer){ clearTimeout(this._ostTimer); this._ostTimer = null; }
      this._ostToken = (this._ostToken || 0) + 1;
      this.ostPlaying = null;
      this.ostSel = 0;
      this.dialog = null; this.pause = null; this.langMenu = null;
      this.screen = 'ost';
      RB.audio.stopMusic();
      RB.audio.sfx('click');
    }
    closeOst(){
      if (this._ostTimer){ clearTimeout(this._ostTimer); this._ostTimer = null; }
      this._ostToken = (this._ostToken || 0) + 1;
      this.ostPlaying = null;
      RB.audio.stopMusic();
      this.showMenu();
    }
    stopOst(){
      if (this._ostTimer){ clearTimeout(this._ostTimer); this._ostTimer = null; }
      this._ostToken = (this._ostToken || 0) + 1;
      RB.audio.stopMusic();
      this.ostPlaying = null;
    }
    ostKey(act, rawKey){
      if (act === 'menu' || act === 'back'){ this.closeOst(); return; }
      if (act === 'up' || act === 'down'){
        const d = act === 'up' ? -1 : 1;
        if (this.ostSel < 9) this.ostSel = RB.clamp(this.ostSel + d, 0, 8);
        else this.ostSel = RB.clamp(this.ostSel + d, 9, 15);
        RB.audio.sfx('move');
      } else if (act === 'left' || act === 'right'){
        const col = this.ostSel < 9 ? 0 : 1;
        const want = act === 'left' ? 0 : 1;
        if (col !== want){
          const local = col === 0 ? this.ostSel : this.ostSel - 9;
          this.ostSel = want === 0 ? RB.clamp(local, 0, 8) : 9 + RB.clamp(local, 0, 6);
          RB.audio.sfx('move');
        }
      } else if (act === 'ok'){
        this.playOstEntry(this.ostSel);
      }
    }
    playOstEntry(idx){
      const e = this.ostEntries().all[idx];
      if (!e) return;
      if (this._ostTimer){ clearTimeout(this._ostTimer); this._ostTimer = null; }
      const token = ++this._ostToken;
      if (e.kind === 'music'){
        RB.audio.stopMusic();
        RB.audio.playMusic(e.id, e.loop);
        this.ostPlaying = { kind:e.kind, id:e.id, num:e.num, label:e.label, loop:e.loop };
        if (!e.loop){
          const b = RB.audio.buffers[e.id];
          const dur = ((b && b.duration) ? b.duration : 3) * 1000 + 120;
          this._ostTimer = setTimeout(()=>{ if (this._ostToken === token && this.screen === 'ost') this.ostPlaying = null; }, dur);
        }
      } else {
        RB.audio.sfx(e.id);
        this.ostPlaying = { kind:e.kind, id:e.id, num:e.num, label:e.label, loop:false };
        this._ostTimer = setTimeout(()=>{ if (this._ostToken === token && this.screen === 'ost') this.ostPlaying = null; }, 850);
      }
    }
    drawOst(ctx, V){
      const W=V.w, H=V.h, S=RB.uiScale(V);
      const t = performance.now()/1000;
      // фон в духе аркадного Sound Test
      const g = ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,'#071224'); g.addColorStop(0.55,'#0d2550'); g.addColorStop(1,'#153a6b');
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='rgba(120,190,255,0.07)'; ctx.lineWidth=1;
      for (let y=0; y<H; y+=12*S){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
      for (let x=0; x<W; x+=24*S){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
      // декоративные пиксельные огоньки
      for (let i=0;i<24;i++){
        const px = ((i*97 + t*12*(i%3?1:-1)) % W + W) % W;
        const py = ((i*53) % Math.max(1, H*0.42));
        ctx.globalAlpha = 0.25 + 0.25*Math.sin(t*1.7+i);
        ctx.fillStyle = i%2 ? '#8fe3ff' : '#ffe45c';
        ctx.fillRect(Math.round(px), Math.round(py), Math.max(1,Math.round(2*S)), Math.max(1,Math.round(2*S)));
      }
      ctx.globalAlpha = 1;
      const entries = this.ostEntries();
      const rowH = 20*S;
      const panelW = Math.min(W - 24*S, 560*S);
      const panelH = Math.min(H - 12*S, 326*S);
      const px = (W - panelW)/2, py = (H - panelH)/2;
      this.panel(ctx, px, py, panelW, panelH, {bg:'rgba(8,20,42,0.94)', border:'#f5d76e'});
      RB.font.draw(ctx, RB.x('ost_title'), W/2, py+8*S, {size:1.5*S, color:'#ffe45c', align:'center', shadow:true});
      // NOW PLAYING display
      const nx = px+14*S, ny = py+38*S, nw = panelW-28*S, nh = 34*S;
      ctx.fillStyle='rgba(4,12,28,0.9)'; ctx.fillRect(nx, ny, nw, nh);
      ctx.strokeStyle='#57c7e1'; ctx.lineWidth=1.5*S; ctx.strokeRect(nx, ny, nw, nh);
      const p = this.ostPlaying;
      RB.font.draw(ctx, RB.x('ost_now'), nx+8*S, ny+4*S, {size:0.62*S, color:'#57c7e1'});
      const nowText = p ? (p.num + '  ' + p.label + (p.loop ? '  [LOOP]' : '')) : RB.x('ost_stopped');
      RB.font.draw(ctx, nowText, nx+8*S, ny+16*S, {size:0.82*S, color:p?'#ffffff':'#7b8fac'});
      // эквалайзер
      const eqX = nx + nw - 86*S, eqY = ny + nh - 5*S, bars = 12, bw = 5*S, gap = 2*S;
      for (let i=0;i<bars;i++){
        const hh = p ? (3*S + Math.abs(Math.sin(t*7 + i*0.9)) * 18*S * (0.55+0.45*Math.sin(t*2.3+i))) : 2*S;
        ctx.fillStyle = p ? (i%3===0?'#ffe45c':'#8fe3ff') : '#263a58';
        ctx.fillRect(Math.round(eqX + i*(bw+gap)), Math.round(eqY - Math.max(2*S, hh)), Math.round(bw), Math.max(2*S, Math.round(hh)));
      }
      // колонки MUSIC / SFX
      const colGap = 10*S;
      const colW = (panelW - 28*S - colGap)/2;
      const lx = px + 14*S, rx = lx + colW + colGap;
      const headY = py + 80*S, rowsY = py + 98*S;
      RB.font.draw(ctx, RB.x('ost_music'), lx, headY, {size:0.85*S, color:'#8fe3ff'});
      RB.font.draw(ctx, RB.x('ost_sfx'), rx, headY, {size:0.85*S, color:'#8fe3ff'});
      ctx.strokeStyle='rgba(143,227,255,0.35)'; ctx.lineWidth=1*S;
      ctx.beginPath(); ctx.moveTo(lx, headY+13*S); ctx.lineTo(lx+colW, headY+13*S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx, headY+13*S); ctx.lineTo(rx+colW, headY+13*S); ctx.stroke();
      const drawCol = (list, startIdx, x, w)=>{
        for (let i=0;i<list.length;i++){
          const e = list[i];
          const idx = startIdx + i;
          const ry = rowsY + i*rowH;
          const sel = idx === this.ostSel;
          const playing = p && p.id === e.id && p.kind === e.kind;
          ctx.fillStyle = sel ? 'rgba(255,228,92,0.94)' : (playing ? 'rgba(87,199,225,0.18)' : (i%2?'rgba(255,255,255,0.035)':'rgba(255,255,255,0.065)'));
          ctx.fillRect(x, ry, w, rowH-2*S);
          if (playing && !sel){
            ctx.strokeStyle='#57c7e1'; ctx.lineWidth=1*S; ctx.strokeRect(x+0.5, ry+0.5, w-1, rowH-2*S-1);
          }
          RB.font.draw(ctx, e.num, x+6*S, ry+4*S, {size:0.72*S, color: sel?'#132746':(playing?'#8fe3ff':'#7b8fac')});
          RB.font.draw(ctx, e.label, x+34*S, ry+4*S, {size:0.76*S, color: sel?'#132746':'#ffffff', wrapW:w-38*S});
          this.addHotspot(x, ry, w, rowH-2*S, ()=>{ this.ostSel=idx; this.playOstEntry(idx); });
        }
      };
      drawCol(entries.music, 0, lx, colW);
      drawCol(entries.sfx, 9, rx, colW);
      // нижняя строка: подсказка + кнопки (Стоп, Банк, Назад)
      const by = py + panelH - 32*S;
      const btnH = 24*S, btnW = 76*S, bankW = 96*S;
      const backX = px + panelW - 14*S - btnW;
      const stopX = backX - 8*S - btnW;
      const bankX = stopX - 8*S - bankW;
      RB.font.draw(ctx, RB.x('ost_hint'), lx, by+7*S, {size:0.62*S, color:'#a9c3de', wrapW: bankX - lx - 10*S});
      {
        const sets = RB.audio.constructor.SOUND_SETS;
        const bankName = s => s.charAt(0).toUpperCase() + s.slice(1);
        ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(bankX, by, bankW, btnH);
        ctx.strokeStyle='#8fe3ff'; ctx.lineWidth=1.5*S; ctx.strokeRect(bankX+0.5, by+0.5, bankW-1, btnH-1);
        RB.font.draw(ctx, RB.x('bank') + ': ' + bankName(RB.audio.soundSet), bankX+bankW/2, by+6*S, {size:0.7*S, color:'#dff0ff', align:'center'});
        this.addHotspot(bankX, by, bankW, btnH, ()=>{
          const next = sets[(sets.indexOf(RB.audio.soundSet)+1) % sets.length];
          RB.audio.setSoundSet(next);
          this.save.settings.soundSet = next; this.persist();
          if (this.ostPlaying !== undefined && this.ostPlaying) this.playOstEntry(this.ostSel);
          RB.audio.sfx('click');
        });
      }
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(stopX, by, btnW, btnH);
      ctx.strokeStyle='#ff8b6a'; ctx.lineWidth=1.5*S; ctx.strokeRect(stopX+0.5, by+0.5, btnW-1, btnH-1);
      RB.font.draw(ctx, RB.x('ost_stop'), stopX+btnW/2, by+6*S, {size:0.78*S, color:'#ffd9c9', align:'center'});
      this.addHotspot(stopX, by, btnW, btnH, ()=>{ this.stopOst(); });
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(backX, by, btnW, btnH);
      ctx.strokeStyle='#f5d76e'; ctx.lineWidth=1.5*S; ctx.strokeRect(backX+0.5, by+0.5, btnW-1, btnH-1);
      RB.font.draw(ctx, RB.x('back'), backX+btnW/2, by+6*S, {size:0.78*S, color:'#ffffff', align:'center'});
      this.addHotspot(backX, by, btnW, btnH, ()=>{ this.closeOst(); });
    }
    openInstructions(fromPause){
      this.screen = 'instructions';
      this.pause = null; this.dialog = null;
      this.insScroll = 0;
      this.insFrom = fromPause ? (this.tower ? 'tower' : 'city') : 'menu';
      if (!fromPause) this.startMusicForScreen();
    }
    closeInstructions(){
      if (this.insFrom && this.insFrom !== 'menu' && this.screen === 'instructions'){
        this.screen = this.insFrom;
        if (this.insFrom==='tower') this.openPause();
        else if (this.insFrom==='city') this.openPause();
      } else this.showMenu();
    }

    // ---------- menu items ----------
    menuItems(){
      const items = [];
      if (this.save.city && this.save.city.started){
        items.push({label:RB.t(15), sub:RB.x('continue_city'), icon:3, action:()=>this.continueCity()});
        items.push({label:RB.x('newCity'), sub:RB.t(92), icon:3, small:true, action:()=>this.confirmNewCity()});
      } else {
        items.push({label:RB.t(92), sub:RB.x('goal_pop',[RB.THRESH[20]]), icon:3, action:()=>this.confirmNewCity()});
      }
      if (this.save.quick){
        items.push({label:RB.t(153), sub:RB.x('continue_quick'), icon:2, action:()=>this.continueQuick()});
        items.push({label:RB.x('newQuick'), sub:RB.t(91), icon:2, small:true, action:()=>this.confirmNewQuick()});
      } else {
        items.push({label:RB.t(91), sub:(RB.getLang()==='ru'?'3 промаха · комбо':'3 misses · combo'), icon:2, action:()=>this.confirmNewQuick()});
      }
      items.push({label:RB.t(151), sub:RB.x('hof_quick'), icon:5, action:()=>{ this.screen='scores'; this.scoresScroll=0; }});
      items.push({label:RB.x('ost_test'), sub:RB.x('ost_sub'), icon:1, action:()=>this.openOst()});
      items.push({label:RB.t(19), sub:RB.x('controls_title'), icon:4, action:()=>{ this.screen='instructions'; this.insScroll=0; this.insFrom='menu'; }});
      return items;
    }

    // ---------- update ----------
    update(dt){
      if (!this.ready) return;
      this._lastDt = dt;
      if (this.screen === 'city' && this.city){
        if (!this.dialog && !this.pause && !this.nameMode) RB.City.update(this.city, dt, this);
      } else if (this.screen === 'tower' && this.tower){
        if (!this.dialog && !this.pause && !this.nameMode) RB.Tower.step(this.tower, dt);
        else RB.Tower.step(this.tower, 0); // погода/частицы
      }
      this.saveTimer += dt;
      if (this.saveTimer > 900){
        this.saveTimer = 0;
        if (this.screen === 'tower' && this.tower && !this.tower.finished) this.persist();
      }
    }

    // ---------- drawing helpers ----------
    panel(ctx,x,y,w,h,opts){
      opts=opts||{};
      const S=RB.uiScale(this.V);
      ctx.fillStyle=opts.bg||'rgba(13,30,54,0.86)'; ctx.fillRect(x,y,w,h);
      ctx.strokeStyle=opts.border||'#f5d76e'; ctx.lineWidth=2*S; ctx.strokeRect(x+S,y+S,w-2*S,h-2*S);
      ctx.strokeStyle=opts.inner||'rgba(255,255,255,0.20)'; ctx.lineWidth=1*S; ctx.strokeRect(x+4*S,y+4*S,w-8*S,h-8*S);
    }
    drawMenuBackground(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      const t = performance.now()/1000;
      const g = ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,'#65b2ea'); g.addColorStop(0.5,'#a9d8f5'); g.addColorStop(1,'#d9effb');
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      // pixel clouds
      const sp=this.assets.sprites;
      const cloudIds=[46,69,70,48,51,52];
      for (let i=0;i<10;i++){
        const img=sp[cloudIds[i%cloudIds.length]];
        if (!img) continue;
        const sc=S*(0.7+ (i%3)*0.25);
        const x=((t*(6+i*1.5)*(i%2?1:-1) + i*173)% (W+240*S)) - 120*S;
        const y=40*S + (i*41)%Math.floor(H*0.35);
        ctx.globalAlpha=0.85;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(img.width*sc), Math.round(img.height*sc));
      }
      ctx.globalAlpha=1;
      // distant skyline bottom
      if (window.SKYLINE){
        const cols=window.SKYLINE.colors, bs=window.SKYLINE.buildings;
        const n = 0;
        for (let i=0;i<bs.length;i++){
          const b=bs[i];
          const sc=S*1.125; const h0=b[2]*2*sc, h1=b[3]*2*sc;
          const y = H*0.48 - h0 - h1 + n;
          if (y+h1<0) break;
          if (y>H) continue;
          let col = cols[b[4]] & 0xffffff;
          ctx.fillStyle = '#'+col.toString(16).padStart(6,'0');
          ctx.fillRect(Math.round((b[0]/176)*W), Math.round(y), Math.ceil((b[1]/176)*W), Math.ceil(h1));
        }
        // ground band
        ctx.fillStyle='#7dc24b'; ctx.fillRect(0,H*0.55,W,H*0.45);
        ctx.fillStyle='#5aa036'; ctx.fillRect(0,H*0.55,W,4*S);
        ctx.fillStyle='#a8e06b'; ctx.fillRect(0,H*0.60,W,2*S);
      }
    }
    drawMenu(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      this.drawMenuBackground(ctx,V);
      const wide = W > H*1.15;
      const sp=this.assets.sprites;
      const items = this.menuItems();
      if (this.menuSel >= items.length) this.menuSel = 0;
      const rowH = 37*S;
      const panelH = items.length*rowH + 68*S;
      // logo image 11
      const logo=sp[11];
      let logoW, logoH, logoX, logoY, panelW, panelX, panelY;
      const titleSize = (wide?1.45:1.35)*S;
      if (wide){
        logoW = Math.min(W*0.40, 270*S); logoH = logoW * (195/240);
        logoX = W*0.06; logoY = Math.max(12*S, H*0.08);
        panelW = Math.min(W*0.46, 320*S);
        panelX = W - panelW - W*0.05;
        panelY = Math.max(12*S, (H-panelH)/2 - 4*S);
      } else {
        panelW = Math.min(W-24*S, 360*S);
        logoW = Math.min(W*0.62, 260*S); logoH = logoW*(195/240);
        const titleH = Math.round(titleSize*1.28);
        const totalH = logoH + 6*S + titleH + 12*S + panelH;
        const startY = Math.max(8*S, (H - totalH)/2 - H*0.03);
        logoX = (W-logoW)/2; logoY = startY;
        panelX = (W-panelW)/2;
        panelY = Math.min(H - panelH - 8*S, logoY + logoH + 6*S + titleH + 8*S);
        logoY = Math.max(6*S, Math.min(logoY, panelY - logoH - 8*S - titleH));
      }
      if (logo){
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(logo, Math.round(logoX), Math.round(logoY), Math.round(logoW), Math.round(logoH));
      }
      // title
      const titleY = logoY + logoH + 6*S;
      RB.font.draw(ctx, 'CITY BLOXX', wide ? logoX+logoW/2 : W/2, titleY, {size: titleSize, color:'#17325e', align:'center'});
      this.panel(ctx, panelX, panelY, panelW, panelH, {bg:'rgba(13,32,64,0.86)', border:'#f5d76e'});
      for (let i=0;i<items.length;i++){
        const it=items[i];
        const ry = panelY + 10*S + i*rowH;
        const selected = i===this.menuSel;
        ctx.fillStyle = selected ? 'rgba(255,221,70,0.92)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(panelX+10*S, ry, panelW-20*S, rowH-4*S);
        if (selected){
          ctx.strokeStyle='#17325e'; ctx.lineWidth=1; ctx.strokeRect(panelX+10*S+0.5, ry+0.5, panelW-20*S-1, rowH-4*S-1);
        }
        const ic = sp[it.icon];
        if (ic){
          const sc = Math.min(1.1*S, (rowH-10*S)/ic.height);
          ctx.imageSmoothingEnabled=false;
          ctx.drawImage(ic, Math.round(panelX+14*S), Math.round(ry + (rowH-4*S - ic.height*sc)/2), Math.round(ic.width*sc), Math.round(ic.height*sc));
        }
        RB.font.draw(ctx, it.label, panelX+44*S, ry+2*S, {size:(it.small?0.84:0.96)*S, color: selected?'#132746':'#ffffff'});
        if (it.sub) RB.font.draw(ctx, it.sub, panelX+44*S, ry+18*S, {size:0.6*S, color: selected?'#294066':'#9fc0e6'});
        this.addHotspot(panelX+10*S, ry, panelW-20*S, rowH-4*S, ()=>{ this.menuSel=i; RB.audio.sfx('click'); if (it.action) it.action(); });
      }
      // settings buttons
      const sy = panelY + panelH - 42*S;
      const btnH = 24*S, btnGap = 6*S;
      const btnW = (panelW - 24*S - 3*btnGap)/4;
      const sets = RB.audio.constructor.SOUND_SETS;
      const bankName = s => s.charAt(0).toUpperCase() + s.slice(1);
      const labels = [ RB.x('language') + ': ' + RB.getLocale(), RB.audio.enabled?RB.x('sound_on'):RB.x('sound_off'), RB.x('bank') + ': ' + bankName(RB.audio.soundSet), RB.x('fullscreen') ];
      this.menuSetSel = this.menuSetSel || null;
      const actions = [
        ()=>this.openLangMenu(false),
        ()=>this.toggleSound(),
        ()=>{ // цикл звуковых банков
          const next = sets[(sets.indexOf(RB.audio.soundSet)+1) % sets.length];
          RB.audio.setSoundSet(next);
          this.save.settings.soundSet = next; this.persist();
          RB.audio.sfx('click');
        },
        ()=>this.toggleFullscreen()
      ];
      for (let i=0;i<4;i++){
        const bx = panelX + 12*S + i*(btnW+btnGap);
        ctx.fillStyle='rgba(20,48,86,0.9)'; ctx.fillRect(bx, sy, btnW, btnH);
        ctx.strokeStyle='#7fb6e6'; ctx.lineWidth=1*S; ctx.strokeRect(bx+0.5, sy+0.5, btnW-1, btnH-1);
        if (this.menuSetSel === i){
          ctx.strokeStyle='#ffe97a'; ctx.lineWidth=2*S;
          ctx.strokeRect(bx-1.5, sy-1.5, btnW+3, btnH+3);
        }
        RB.font.draw(ctx, labels[i], bx+btnW/2, sy+6*S, {size:0.6*S, color:'#dff0ff', align:'center', wrapW:btnW-4*S});
        this.addHotspot(bx, sy, btnW, btnH, actions[i]);
      }
      this._menuSetActions = actions;
      RB.font.draw(ctx, RB.x('credits'), W/2, H-30*S, {size:0.6*S, color:'rgba(23,50,94,0.8)', align:'center', wrapW:W-20*S});
      // классическая softkey-полоса (оригинал: Select / Exit)
      ctx.fillStyle='#000000'; ctx.fillRect(0, H-22*S, W, 22*S);
      RB.font.draw(ctx, RB.x('select'), 12*S, H-18*S, {size:0.78*S, color:'#ffffff'});
      RB.font.draw(ctx, RB.x('exit'), W-12*S, H-18*S, {size:0.78*S, color:'#ffffff', align:'right'});
      this.addHotspot(0, H-22*S, W*0.5, 22*S, ()=>{ const it=items[this.menuSel]; if (it && it.action){ RB.audio.sfx('click'); it.action(); } });
    }
    drawScores(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      this.drawMenuBackground(ctx,V);
      ctx.fillStyle='rgba(8,20,40,0.35)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-32*S, 560*S), ph=H-70*S, px=(W-pw)/2, py=28*S;
      this.panel(ctx, px,py,pw,ph,{bg:'rgba(13,30,54,0.92)'});
      RB.font.draw(ctx, RB.t(151), px+pw/2, py+14*S, {size:1.4*S, color:'#ffe45c', align:'center'});
      const wide = pw > 460*S;
      const colW = wide ? (pw-48*S)/2 : pw-32*S;
      const drawList=(x,y,w,title,rows,type)=>{
        RB.font.draw(ctx, title, x+w/2, y, {size:0.95*S, color:'#8fe3ff', align:'center'});
        let yy=y+22*S;
        if (!rows.length){ RB.font.draw(ctx, RB.x('no_scores'), x+w/2, yy+8*S, {size:0.8*S, color:'#a9c3de', align:'center'}); return; }
        RB.font.draw(ctx, RB.t(155), x+14*S, yy, {size:0.7*S, color:'#a9c3de'});
        RB.font.draw(ctx, RB.t(156), x+w-92*S, yy, {size:0.7*S, color:'#a9c3de', align:'right'});
        if (type==='quick') RB.font.draw(ctx, RB.t(157), x+w-14*S, yy, {size:0.7*S, color:'#a9c3de', align:'right'});
        yy += 14*S;
        const maxRows = Math.min(rows.length, 10);
        for (let i=0;i<maxRows;i++){
          const r=rows[i];
          ctx.fillStyle = i%2? 'rgba(255,255,255,0.04)':'rgba(255,255,255,0.08)';
          ctx.fillRect(x+6*S, yy-2*S, w-12*S, 18*S);
          RB.font.draw(ctx, (i+1)+'. '+(r.name||'-'), x+14*S, yy, {size:0.78*S, color:'#fff'});
          RB.font.draw(ctx, String(r.pop), x+w-92*S, yy, {size:0.78*S, color:'#ffe45c', align:'right'});
          if (type==='quick') RB.font.draw(ctx, String(r.height||0), x+w-14*S, yy, {size:0.78*S, color:'#8fe3ff', align:'right'});
          yy += 20*S;
        }
      };
      const quick = (this.save.high.quick||[]).slice().sort((a,b)=>(b.pop-a.pop)||(b.height-a.height));
      const city = (this.save.high.city||[]).slice().sort((a,b)=>b.pop-a.pop);
      if (wide){
        drawList(px+18*S, py+52*S, colW, RB.x('hof_quick'), quick, 'quick');
        drawList(px+30*S+colW, py+52*S, colW, RB.x('hof_city'), city, 'city');
      } else {
        drawList(px+14*S, py+52*S, colW, RB.x('hof_quick'), quick.slice(0,5), 'quick');
        drawList(px+14*S, py+52*S+190*S, colW, RB.x('hof_city'), city.slice(0,5), 'city');
      }
      const bw=110*S, bh=28*S, bx=W/2-bw/2, by=H-42*S;
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle='#f5d76e'; ctx.lineWidth=2*S; ctx.strokeRect(bx+S,by+S,bw-2*S,bh-2*S);
      RB.font.draw(ctx, RB.x('back'), W/2, by+8*S, {size:0.9*S, color:'#fff', align:'center'});
      this.addHotspot(bx,by,bw,bh, ()=>{ RB.audio.sfx('click'); this.showMenu(); });
    }
    drawInstructions(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      this.drawMenuBackground(ctx,V);
      ctx.fillStyle='rgba(8,20,40,0.35)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-32*S, 600*S), ph=H-76*S, px=(W-pw)/2, py=28*S;
      this.panel(ctx, px,py,pw,ph,{bg:'rgba(13,30,54,0.92)'});
      RB.font.draw(ctx, RB.x('controls_title'), px+pw/2, py+12*S, {size:1.3*S, color:'#ffe45c', align:'center'});
      const content = [
        RB.x('city_help'), '', RB.x('quick_help'), '',
        RB.x('controls_title')+':', RB.x('ctrl_move'), RB.x('ctrl_drop'), RB.x('ctrl_place'), RB.x('ctrl_menu'), RB.x('ctrl_click'), RB.x('ctrl_touch'), '',
        RB.t(3,[keyName()]), '', RB.t(2,[RB.keyName()])
      ].join('\n');
      const wrapW = pw-40*S, size=0.86*S;
      const m = RB.font.measure(content, size, wrapW);
      const viewX=px+20*S, viewY=py+44*S, viewH=ph-90*S;
      const maxScroll = Math.max(0, m.h - viewH + 8*S);
      this.insScroll = RB.clamp(this.insScroll, 0, maxScroll);
      ctx.save(); ctx.beginPath(); ctx.rect(viewX, viewY, wrapW, viewH); ctx.clip();
      RB.font.draw(ctx, content, viewX, viewY - this.insScroll, {size, color:'#eaf4ff', wrapW});
      ctx.restore();
      if (maxScroll>0){
        RB.font.draw(ctx, '▲/▼', px+pw-34*S, viewY+4*S, {size:0.7*S, color:'#8fe3ff'});
        const barH=viewH, thumbH=Math.max(16*S, barH*viewH/m.h), thumbY=viewY + (barH-thumbH)*(this.insScroll/maxScroll);
        ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.fillRect(px+pw-16*S, viewY, 4*S, barH);
        ctx.fillStyle='#f5d76e'; ctx.fillRect(px+pw-16*S, thumbY, 4*S, thumbH);
      }
      const bw=110*S, bh=28*S, bx=W/2-bw/2, by=H-42*S;
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle='#f5d76e'; ctx.lineWidth=2*S; ctx.strokeRect(bx+S,by+S,bw-2*S,bh-2*S);
      RB.font.draw(ctx, RB.x('back'), W/2, by+8*S, {size:0.9*S, color:'#fff', align:'center'});
      this.addHotspot(bx,by,bw,bh, ()=>{ RB.audio.sfx('click'); this.closeInstructions(); });
    }

    drawLangMenu(ctx, V){
      const m = this.langMenu; if (!m) return;
      const W=V.w, H=V.h, S=RB.uiScale(V);
      ctx.fillStyle='rgba(3,8,18,0.72)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-40*S, 430*S), ph=Math.min(H-30*S, 350*S);
      const px=(W-pw)/2, py=(H-ph)/2;
      this.panel(ctx, px,py,pw,ph,{bg:'rgba(13,32,64,0.97)', border:'#f5d76e'});
      RB.font.draw(ctx, RB.x('language'), px+pw/2, py+12*S, {size:1.25*S, color:'#ffe45c', align:'center'});
      const rowH=24*S, viewRows=10;
      m.scroll = RB.clamp(m.scroll, 0, Math.max(0, m.list.length - viewRows));
      const listY=py+40*S, listH=viewRows*rowH;
      const listX=px+14*S, listW=pw-28*S;
      ctx.save(); ctx.beginPath(); ctx.rect(listX, listY, listW, listH); ctx.clip();
      for (let vis=0; vis<viewRows; vis++){
        const idx=m.scroll+vis; if (idx>=m.list.length) break;
        const it=m.list[idx];
        const ry=listY+vis*rowH;
        const isSel=idx===m.sel, isCur=it.code===RB.getLocale();
        ctx.fillStyle = isSel ? 'rgba(255,233,122,0.92)' : (isCur?'rgba(120,190,255,0.18)':'rgba(255,255,255,0.04)');
        ctx.fillRect(listX, ry, listW, rowH-2*S);
        const codeStr = it.code;
        RB.font.draw(ctx, (isCur?'● ':'  ')+codeStr, listX+8*S, ry+5*S, {size:0.78*S, color:isSel?'#132746':'#8fe3ff'});
        RB.font.draw(ctx, it.name, listX+listW-8*S, ry+5*S, {size:0.82*S, color:isSel?'#132746':'#ffffff', align:'right'});
        this.addModalHotspot(listX, ry, listW, rowH-2*S, ()=>{
          m.sel=idx; const code=it.code; this.applyLocale(code); this.closeLangMenu(true);
        });
      }
      ctx.restore();
      // scrollbar
      if (m.list.length > viewRows){
        const sbX=listX+listW+2*S, sbY=listY, sbH=listH;
        const thumbH=Math.max(14*S, sbH*viewRows/m.list.length);
        const thumbY=sbY + (sbH-thumbH)*m.scroll/Math.max(1,m.list.length-viewRows);
        ctx.fillStyle='rgba(255,255,255,0.12)'; ctx.fillRect(sbX,sbY,3*S,sbH);
        ctx.fillStyle='#f5d76e'; ctx.fillRect(sbX,thumbY,3*S,thumbH);
      }
      const bw=110*S, bh=26*S, bx=W/2-bw/2, by=py+ph-bh-12*S;
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle='#7fb6e6'; ctx.lineWidth=2*S; ctx.strokeRect(bx+S,by+S,bw-2*S,bh-2*S);
      RB.font.draw(ctx, RB.x('close'), W/2, by+6*S, {size:0.82*S, color:'#fff', align:'center'});
      this.addModalHotspot(bx,by,bw,bh, ()=>this.closeLangMenu(false));
    }
    drawDialog(ctx, V){
      // классический диалог (порт House.c, 4273-4325): белый бокс, 4 линии-рамки,
      // slide-down 600мс, чёрный текст по центру, бейдж-клавиша img_0 снизу
      const d=this.dialog; if (!d) return;
      const W=V.w,H=V.h,S=RB.uiScale(V);
      const K = (H/S)/320, KS = K*S;
      ctx.fillStyle='rgba(3,8,18,0.35)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-40*S, 540*S);
      const btnH=34*S;
      const img = d.image;
      const imgW = img ? Math.min(90*S, img.width*S*1.4) : 0;
      const textWrapW = pw - 36*S - imgW;
      const size = 0.92*S;
      const m = RB.font.measure(d.text, size, textWrapW);
      const maxTextH = Math.max(80*S, H*0.56);
      const textH = Math.min(m.h, maxTextH);
      const imgH = img ? Math.min(H*0.34, img.height*(imgW/img.width)) : 0;
      const contentH = Math.max(textH, imgH);
      const ph = Math.min(H-40*S, contentH + btnH + 52*S + 24*KS);
      const px=(W-pw)/2, py=(H-ph)/2;
      // slide-down: бокс приезжает сверху за 600мс (House.c: min = h*(cg-bX)/600)
      const elapsed = performance.now() - (d.openT||0);
      const slide = elapsed < 600 ? Math.round(ph * (600-elapsed)/600) : 0;
      const pyS = py - slide;
      // рамка: 4 линии (#7D6E6E, #EBE1E1, #915555) + белая заливка + тени #140C0C
      ctx.fillStyle='#7D6E6E'; ctx.fillRect(px-2, pyS-2, pw+4, ph+4);
      ctx.fillStyle='#EBE1E1'; ctx.fillRect(px-1, pyS-1, pw+2, ph+2);
      ctx.fillStyle='#915555'; ctx.fillRect(px, pyS, pw, ph);
      ctx.fillStyle='#ffffff'; ctx.fillRect(px+1, pyS+1, pw-2, ph-2);
      ctx.fillStyle='#140C0C'; ctx.fillRect(px+pw, pyS, 1.5, ph+1.5); ctx.fillRect(px, pyS+ph, pw+1.5, 1.5);
      const viewX=px+18*S, viewY=pyS+16*S+12*KS;
      if (img){
        const sc = imgW/img.width;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(img, Math.round(viewX), Math.round(viewY), Math.round(img.width*sc), Math.round(img.height*sc));
      }
      const tx = viewX + imgW + (img? 10*S : 0);
      const maxScroll = Math.max(0, m.h - textH + 4*S);
      d.scroll = RB.clamp(d.scroll||0, 0, maxScroll);
      ctx.save(); ctx.beginPath(); ctx.rect(tx, viewY, textWrapW, textH); ctx.clip();
      RB.font.draw(ctx, d.text, img ? tx : tx + textWrapW/2, viewY - d.scroll, {size, color:'#000000', wrapW:textWrapW, align: img ? 'left' : 'center'});
      ctx.restore();
      if (maxScroll > 12*S){
        RB.font.draw(ctx, '▲▼', tx+textWrapW-26*S, viewY+textH-14*S, {size:0.65*S, color:'#915555'});
      }
      // кнопки: белые с чёрным текстом, выбранный — оранжевая рамка #F83600
      const n=d.buttons.length;
      const bw=Math.min(140*S, (pw-40*S - (n-1)*10*S)/n);
      const totalW = n*bw + (n-1)*10*S;
      let bx0 = px + (pw-totalW)/2;
      const by = pyS+ph-btnH-16*S;
      for (let i=0;i<n;i++){
        const b=d.buttons[i];
        const bx=bx0+i*(bw+10*S);
        const sel = i===d.sel;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx,by,bw,btnH);
        ctx.strokeStyle = '#140C0C'; ctx.lineWidth=1.5*S;
        ctx.strokeRect(bx+S,by+S,bw-2*S,btnH-2*S);
        if (sel){ ctx.strokeStyle='#F83600'; ctx.lineWidth=2.5*S; ctx.strokeRect(bx-1,by-1,bw+2,btnH+2); }
        RB.font.draw(ctx, b.label, bx+bw/2, by+10*S, {size:0.85*S, color:'#000000', align:'center'});
        this.addModalHotspot(bx,by,bw,btnH, ()=>{ RB.audio.sfx('click'); this.closeDialog(i); });
      }
    }
    drawPause(ctx, V){
      const p=this.pause; if (!p) return;
      const W=V.w,H=V.h,S=RB.uiScale(V);
      ctx.fillStyle='rgba(3,8,18,0.7)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-40*S, 340*S);
      const rowH=32*S;
      const ph=p.items.length*rowH + 68*S;
      const px=(W-pw)/2, py=(H-ph)/2;
      this.panel(ctx,px,py,pw,ph,{bg:'rgba(13,32,64,0.97)'});
      RB.font.draw(ctx, RB.x('pause'), px+pw/2, py+12*S, {size:1.3*S, color:'#ffe45c', align:'center'});
      for (let i=0;i<p.items.length;i++){
        const it=p.items[i];
        const ry=py+44*S+i*rowH;
        const sel=i===p.sel;
        ctx.fillStyle = sel ? 'rgba(255,221,70,0.92)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(px+14*S, ry, pw-28*S, rowH-4*S);
        RB.font.draw(ctx, it.label, px+pw/2, ry+7*S, {size:0.9*S, color: sel?'#132746':'#fff', align:'center'});
        this.addModalHotspot(px+14*S, ry, pw-28*S, rowH-4*S, ()=>{ p.sel=i; RB.audio.sfx('click'); if (it.action) it.action(); });
      }
    }
    drawPauseButton(ctx, V){
      if (this.screen!=='city' && this.screen!=='tower') return;
      if (this.dialog || this.pause) return;
      const W=V.w,H=V.h,S=RB.uiScale(V);
      const bw=32*S, bh=24*S;
      if (this.screen==='city'){
        // кнопка паузы вписана в классический бар: на широких экранах — в зазор между
        // одометром и боксами сравнения; на узких — в правый угол белой нижней строки
        const K=Math.min((H/S)/320, W/(240*S)), KS=K*S, E0=W/KS;
        const gapStart=190*KS, gapEnd=(E0-64)*KS;
        let inBar = (gapEnd-gapStart) > bw+12*S;
        var bx, by;
        if (inBar){
          bx = gapEnd - bw - 2*S; by = (58*K*S - bh)/2;
          ctx.fillStyle='#AD9C83'; ctx.fillRect(bx,by,bw,bh);
          ctx.strokeStyle='#140C0C'; ctx.lineWidth=Math.max(1,1.5*S);
          ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
        } else {
          const stripH = 56*KS, y0 = H - stripH;
          bx = W-bw-8*S; by = y0 + (stripH-bh)/2;
          ctx.fillStyle='#EBE1E1'; ctx.fillRect(bx,by,bw,bh);
          ctx.strokeStyle='#140C0C'; ctx.lineWidth=Math.max(1,1.5*S);
          ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
        }
        ctx.fillStyle='#513030';
        ctx.fillRect(bx+bw*0.30, by+bh*0.25, bw*0.13, bh*0.5);
        ctx.fillRect(bx+bw*0.57, by+bh*0.25, bw*0.13, bh*0.5);
        this.addHotspot(bx,by,bw,bh, ()=>{ this.openPause(); });
        return;
      }
      var bx = 6*S, by = 6*S;
      ctx.fillStyle='rgba(10,26,50,0.78)'; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle='#f5d76e'; ctx.lineWidth=1.5*S; ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
      ctx.fillStyle='#ffe45c';
      for (let i=0;i<3;i++) ctx.fillRect(bx+7*S, by+6*S+i*5*S, 18*S, 2.5*S);
      this.addHotspot(bx,by,bw,bh, ()=>{ this.openPause(); });
    }

    drawFrame(){
      const V=this.V;
      const bg=this.ctx.bg, fg=this.ctx.fg;
      this.hotspots = [];
      this.modalHotspots = [];
      bg.setTransform(V.scale,0,0,V.scale,0,0);
      fg.setTransform(V.scale,0,0,V.scale,0,0);
      bg.clearRect(0,0,V.w,V.h);
      fg.clearRect(0,0,V.w,V.h);
      if (this.gl) this.gl.clear();
      if (this.screen==='tower' && this.tower){
        const T=this.tower;
        RB.Tower.renderBackground(T, bg, V, this);
        RB.Tower.renderCrane2D(T, bg, V, this);
        if (this.gl && this.gl.ready){
          const cam=RB.Tower.camera(T,V);
          this.gl.draw(RB.Tower.glItems(T), cam);
        }
        RB.Tower.renderOverlay(T, fg, V, this);
      } else if (this.screen==='city' && this.city){
        RB.City.render(this.city, fg, V, this);
      } else if (this.screen==='menu'){
        this.drawMenu(fg, V);
      } else if (this.screen==='scores'){
        this.drawScores(fg, V);
      } else if (this.screen==='ost'){
        this.drawOst(fg, V);
      } else if (this.screen==='instructions'){
        this.drawInstructions(fg, V);
      }
      if (!this.langMenu) this.drawPauseButton(fg, V);
      if (this.dialog) this.drawDialog(fg, V);
      else if (this.pause) this.drawPause(fg, V);
      if (this.langMenu) this.drawLangMenu(fg, V);
      // loading overlay fade handled DOM
    }

    frame(now){
      const dt = Math.min(150, Math.max(0, now - this.lastTime));
      this.lastTime = now;
      try {
        this.update(dt);
        this.drawFrame();
      } catch(e){ console.error('frame error', e); }
      requestAnimationFrame(t=>this.frame(t));
    }
  }

  RB.App = App;
  window.addEventListener('load', ()=>{
    const app = RB.app = new App();
    app.boot().catch(e=>{ console.error(e); const t=document.getElementById('loadText'); if(t) t.textContent='Ошибка: '+e.message; });
  });
})();
