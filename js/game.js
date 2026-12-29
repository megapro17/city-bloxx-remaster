// Оркестратор ремастера: меню, диалоги, ввод, сохранения, сцены
(function(){
  const RB = window.RB = window.RB || {};
  const STORAGE_KEY = 'citybloxx_remaster_v1';
  const BUILD = RB.BUILD;

  function defaultSave(){
    return {
      version:1,
      settings:{ lang:'ru-RU', sound:true, lastName:'PLAYER', soundSet:'lloyd', easy:false },
      city:null,
      cityTower:null,
      quick:null,
      tut:{ cityTower:false, quickTower:false, combo:false },
      high:{ quick:[], city:[] },
      records:{ bestPop:0, bestHeight:0, bestCombo:0 },
      recordsEasy:{ bestPop:0, bestHeight:0, bestCombo:0 }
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
      s.settings.easy = !!s.settings.easy;
      s.tut = Object.assign(d.tut, s.tut||{});
      s.high = Object.assign(d.high, s.high||{});
      s.records = Object.assign(d.records, s.records||{});
      s.recordsEasy = Object.assign(d.recordsEasy, s.recordsEasy||{});
      return s;
    } catch(e){ return defaultSave(); }
  }
  function keyName(){ return RB.keyName(); }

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
        if (typeof this.city.towersCompleted !== 'number') this.city.towersCompleted = 0;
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
      nameSave.addEventListener('click', ()=>{ if (performance.now() - (this.nameOpenT || 0) < 300) return; this.submitName(); });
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
        const p = !document.fullscreenElement ? document.documentElement.requestFullscreen() : document.exitFullscreen();
        if (p && p.catch) p.catch(()=>{});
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
      else if (act==='ok'){
        RB.audio.sfx('click');
        if (d.buttons.length===1 && this.dialogAdvance(d)) return;
        this.closeDialog(d.sel);
      }
      else if (act==='menu' || act==='back'){ RB.audio.sfx('click'); this.closeDialog(d.buttons.length-1); }
    }
    dialogAdvance(d){
      if (d && d.maxScroll > 4 && (d.scroll||0) < d.maxScroll - 4){
        d.scroll = Math.min(d.maxScroll, (d.scroll||0) + Math.max(40, d.pageH || 60));
        return true;
      }
      return false;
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
        if (typeof this.city.towersCompleted !== 'number') this.city.towersCompleted = 0;
        this.city.tutWaiting = false;
        this._cityPopShown = this.city.pop; this._cityPopAnim = null;
        RB.City.computeReqs(this.city);
        RB.City.milestones(this.city);
        this.save.city = this.city;
        this.enterCity();
      }
    }
    enterCity(){
      if (this.city) this.city.e = 0;
      this.screen = 'city';
      this.dialog = null; this.pause = null; this.tower = null;
      this.startMusicForScreen();
      this.persist();
    }
    startTowerFromCity(bl, bD, e){
      const T = RB.Tower.init({mode:'city', bl, bD, bg:RB.TARGETS[bl-1], cheat:this.city && this.city.cheat, easy:!!this.save.settings.easy});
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
      const T = RB.Tower.init({mode:'quick', bl:4, bD:false, bg:40, cheat:!!(this.city && this.city.cheat), easy:!!this.save.settings.easy});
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
        // House.d++ на каждое завершение городской башни (House.java:1891) — нужно для prompt 46.
        const cityObj = this.city || Object.assign(RB.City.defaults(), this.save.city);
        if (!this.city) { this.city = cityObj; this.save.city = cityObj; }
        if (typeof cityObj.towersCompleted !== 'number') cityObj.towersCompleted = 0;
        cityObj.towersCompleted++;
        this.persist();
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
          this.showDialog(RB.t(56), null, [{label:RB.x('ok'), action:()=>{ proceed(); }}]);
        } else if (T.bq === 2){
          this.showDialog(RB.t(57), null, [{label:RB.x('ok'), action:()=>{ proceed(); }}]);
        } else proceed();
      } else {
        // quick result; рекорды лёгкого режима храним отдельно от обычных
        const easy = !!T.easy;
        // Под читом рекорды не обновляем; лёгкий режим пишет в отдельную таблицу recordsEasy.
        const rec = T.cheat ? {bestPop:0, bestHeight:0, bestCombo:0} : (easy ? this.save.recordsEasy : this.save.records);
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
          if (!T.cheat && this.quickQualifies(pop, height, easy)){
            this.pendingQuickResult = {pop, height, combo, name:'PLAYER', easy};
            this.showNameEntry();
          } else {
            this.showMenu();
          }
        }}]);
      }
    }
    quickQualifies(pop, height, easy){
      if (pop <= 0) return false;
      const list = (this.save.high.quick || []).filter(x => !!x.easy === !!easy);
      if (list.length < 10) return true;
      list.sort((a,b)=> (b.pop-a.pop) || (b.height-a.height));
      const last = list[list.length-1];
      return pop > last.pop || (pop === last.pop && height > (last.height||0));
    }
    onCityRecord(pop, easy){
      if (!this.save.high.city) this.save.high.city = [];
      this.save.high.city.push({pop, date:Date.now(), easy:!!easy});
      this.save.high.city.sort((a,b)=> b.pop-a.pop);
      this.save.high.city = this.save.high.city.slice(0,10);
      this.persist();
    }
    showNameEntry(){
      this.nameOpenT = performance.now();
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
        this.save.high.quick.push({name, pop:r.pop, height:r.height, combo:r.combo, date:Date.now(), easy:!!r.easy});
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
      items.push({label: RB.x('easy') + ': ' + (this.save.settings.easy ? RB.x('on') : RB.x('off')), action:()=>{
        this.toggleEasy();
        this.pause.items = this.pauseItems();
        this.pause.sel = Math.min(this.pause.sel, this.pause.items.length-1);
      }});
      return items;
    }
    toggleEasy(){
      this.save.settings.easy = !this.save.settings.easy;
      if (this.tower) this.tower.easy = !!this.save.settings.easy;
      RB.audio.sfx('click');
      this.persist();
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
