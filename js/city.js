// Экран города (режим Build city) — порт правил k.java
(function(){
  const RB = window.RB = window.RB || {};
  const THRESH = RB.THRESH, AI=RB.AI, AJ=RB.AJ, AL=RB.AL, BUILD=RB.BUILD;
  const idiv = (a,b)=> Math.trunc(a/b);
  const AM = ['-', 71,72,73,74,75,76,77,78,79]; // индексы строк размеров города (id 71..79 -> lang idx)
  function amStr(i){ return RB.t(71 + (i-1)); } // i=1..9 -> id 71..79? проверим ниже
  // Правильные id для am[i]: g.d(71+i-1)? В оригинале am = {"-",g.d(71),..g.d(79)}; id 71..79 -> lang 71..79
  function citySizeName(i){ if (i<=0) return '-'; return RB.t(70 + i); } // 71..79 -> id 71..79? g.d(71)->idx71; id=70+i =>71..79
  function defaults(){
    return {
      started:false, grid:new Array(25).fill(null), pop:0, h:0, e:0, ak:0, m:-1, n:0, az:0,
      req:new Array(25).fill(0), flags:new Array(46).fill(false),
      mode:'overview', W:1, X:0, Y:1, ci:2, cj:2,
      buildTimer:0, pendingBl:0, pendingBD:false, pendingE:0,
      anim:null, fade:0, cheat:false, cheatBuf:'', cheatProgress:0,
      lastMsg:'', tutWaiting:false, cityBest:0, enteredOnce:false,
      tutorialDone:false, placingTutorialShown:false
    };
  }
  function newCity(T){
    const d = defaults();
    d.started = true;
    return d;
  }
  function computeReqs(T){
    let az = 0, full = true;
    for (let r=0;r<5;r++){
      for (let c=0;c<5;c++){
        const idx=r*5+c;
        const flags=[false,false,false];
        const neigh=[];
        if (c-1>=0) neigh.push(T.grid[idx-1]);
        if (c+1<5) neigh.push(T.grid[idx+1]);
        if (r-1>=0) neigh.push(T.grid[idx-5]);
        if (r+1<5) neigh.push(T.grid[idx+5]);
        for (const nb of neigh){
          if (nb && nb.t>0 && nb.t<4) flags[nb.t-1]=true;
        }
        const req = (flags[0]&&flags[1]&&flags[2])?3 : ((flags[0]&&flags[1])?2 : (flags[0]?1:0));
        T.req[idx]=req;
        if (req>az) az=req;
        if (!T.grid[idx]) full=false;
      }
    }
    T.az = az; T.allFull = full;
  }
  function milestones(T){
    const total = T.pop;
    let h=0;
    for (let i=0;i<THRESH.length;i++) if (total >= THRESH[i]) h=i;
    T.h = h;
    const oldAk = T.ak;
    for (let i=0;i<AI.length;i++) if (h >= AI[i] || T.cheat) T.ak=i;
    for (let i=0;i<AJ.length;i++) if (h >= AJ[i] || T.cheat) T.m=i;
    if (oldAk !== T.ak) T.e = T.ak;
    for (let i=0;i<AL.length;i++) if (h >= AL[i]) T.n=i;
  }
  function nextTypeCode(T){
    // k.d(): m >= e ? e+5 : e+1
    return (T.m >= T.e) ? T.e+5 : T.e+1;
  }
  function typeName(t){ return RB.t(BUILD[t-1].names[0]); }
  function typeReqText(t){ return RB.t(BUILD[t-1].req); }
  function unlockPop(e){ return THRESH[AI[e]]; }
  function reqTextForSelect(T){
    if (T.m >= T.e){
      return RB.t(62, [typeName(T.e+1), RB.TARGETS[0] /* placeholder */]).replace(RB.TARGETS[0], String([70,250,550,1000][T.e]));
    }
    if (T.e <= T.ak){
      return RB.t(BUILD[T.e].req);
    }
    return RB.t(63, [unlockPop(T.e)]);
  }
  function selectText(T){
    if (T.m >= T.e) return RB.t(62, [typeName(T.e+1), [70,250,550,1000][T.e]]);
    if (T.e <= T.ak) return RB.t(BUILD[T.e].req);
    return RB.t(63, [unlockPop(T.e)]);
  }
  function update(T, dt, app){
    if (!T.started) return;
    if (T.fade > 0) T.fade = Math.max(0, T.fade - dt);
    // тик мигания счётчика + линейное затухание u за 3с (k.java:331-345, 465)
    if (T.popBlink){
      const b = T.popBlink;
      if (b.s === undefined){ T.popBlink = null; } // старое сохранение
      else {
      if (b.s >= 0){
        b.s -= dt;
        if (b.t > 0){
          b.ap = b.ap % 2 + 1;
          if (b.s < 0){ b.t--; b.s = b.t > 0 ? 300 : 1199; }
        }
      }
      if (b.t <= 0 && b.s < 0) T.popBlink = null;
      }
    }
    if (T.popUt > 0){
      T.popUt = Math.max(0, T.popUt - dt);
      T.popU = (T.popU0 || 0) * T.popUt / 3000;
    } else T.popU = 0;
    // тикер нижней строки: смена страницы каждые 2с, сброс при смене сообщения (k.aE/aD)
    T._tickT = (T._tickT || 0) + dt;
    if (T.buildTimer > 0){
      T.buildTimer -= dt;
      if (T.buildTimer <= 0 && T.pendingBl){
        const bl = T.pendingBl, bd = T.pendingBD;
        T.pendingBl = 0; T.buildTimer = 0;
        if (app.startTowerFromCity) app.startTowerFromCity(bl, bd, T.e);
      }
    }
    if (T.anim){
      T.anim.t += dt;
      if (T.anim.t >= T.anim.dur){
        const a = T.anim;
        if (a.kind === 'place'){
          T.grid[a.cell] = {t:a.W, pop:a.X, frame:a.Y};
          T.pop = a.endTotal;
          computeReqs(T);
          const oldH = T.h, oldN = T.n, oldAk = T.ak, oldM = T.m;
          milestones(T);
          if (T.pop > T.cityBest){ T.cityBest = T.pop; if (app.onCityRecord) app.onCityRecord(T.pop); }
          if (T.h>oldH || T.n>oldN || T.ak>oldAk || T.m>oldM) setTimeout(()=>RB.audio.playJingle(87), 60);
          T.lastMsg = a.msg || '';
        } else if (a.kind === 'discard') {
          T.lastMsg = '';
        }
        T.anim = null;
        T.mode = 'overview';
        T.fade = 1200;
        if (app.persist) app.persist();
        if (a.kind === 'place' && !T.flags[4] && app.showDialog){
          T.flags[4] = true;
          T.tutWaiting = true;
          app.persist();
          app.showDialog(RB.t(40), null, [{label:RB.x('ok'), action:()=>{ T.tutWaiting=false; }}]);
        }
      }
    }
    if (!T.anim && !(T.buildTimer > 0) && !T.tutWaiting && app.dialog === null){
      maybeTutorials(T, app);
    }
  }
  function maybeTutorials(T, app){
    if (T.mode !== 'overview') return;
    const show = (text, image, flag)=>{ T.tutWaiting=true; if (app.persist) app.persist(); app.showDialog(text, image, [{label:RB.x('ok'), action:()=>{ T.tutWaiting=false; }}]); };
    if (!T.flags[0]){
      T.flags[0]=true;
      show(RB.t(36), null, 0); return;
    }
    if (!T.flags[1]){ T.flags[1]=true; show(RB.t(37), null, 1); return; }
    if (!T.flags[2]){ T.flags[2]=true; show(RB.isTouch()? RB.x('touch_select_hint') : RB.t(38,[RB.keyName()]), null, 2); return; }
    if (!T.flags[5] && T.h===1){ T.flags[5]=true; show(RB.t(41,[THRESH[1]]), null, 5); return; }
    if (T.h>1 && T.h<20 && !T.flags[4+T.h]){
      T.flags[4+T.h]=true;
      const id = (T.h===5)?58:((T.h===17)?59:((T.h===19)?60:43));
      show(RB.t(id,[THRESH[T.h]]), null, 4+T.h); return;
    }
    if (!T.flags[43] && T.h===20){ T.flags[43]=true; show(RB.t(52), null, 43); return; }
    if (!T.flags[24] && T.n===1){
      T.flags[24]=true;
      const badge = app.assets.sprites[71]; // c[0]
      show(RB.t(45), badge, 24); return;
    }
    if (T.n>1 && !T.flags[23+T.n]){
      T.flags[23+T.n]=true;
      const badge = app.assets.sprites[71 + (T.n-2)]; // c[n-2]? оригинал c[n-1], c index 0..8 => c[n-2]? c[n-1] is index n-1; for n=2 => c[1]=img72; badge index 71 + (n-1)? c[0]=img71 => c[n-1]=img71+(n-1)
      const img = app.assets.sprites[71 + (T.n-1)];
      show(RB.t(44, [citySizeName(T.n-1), citySizeName(T.n)]), img || badge, 23+T.n); return;
    }
    if (!T.flags[33] && T.h===2){ T.flags[33]=true; show(RB.t(42), null, 33); return; }
    if (T.ak>0 && !T.flags[33+T.ak] && !T.anim){
      T.flags[33+T.ak]=true;
      const an = [RB.t(47, ['↑','↓']), RB.t(49), RB.t(50)];
      show(an[T.ak-1], null, 33+T.ak); return;
    }
    if (T.m>=0 && !T.flags[39+T.m] && !T.anim){
      T.flags[39+T.m]=true;
      const aoPlural = RB.t(87 + T.m); // 87..90? id 87+? g.d(87..90) -> idx 92,86,88,90; map carefully:
      // strings for plural types: use RB.t([id 87,88,89,90][T.m])? g.d(83..86) singular; g.d(87..90) plural:
      const plur = RB.t([87,88,89,90][T.m]);
      show(RB.t(51,[plur]), null, 39+T.m); return;
    }
    if (T.allFull && !T.flags[44]){ T.flags[44]=true; show(RB.t(53,[citySizeName(T.n)]), null, 44); return; }
    if (T.flags[44] && !T.flags[45]){ T.flags[45]=true; show(RB.t(54,[THRESH[20]]), null, 45); return; }
  }

  function inputKey(T, key, app){
    if (!T.started) return;
    if (app.dialog) return;
    if (T.anim || T.buildTimer > 0) return;
    // cheat code input (digits)
    if (key.length===1 && key>='0' && key<='9'){
      T.cheatBuf += key;
      if (RB.CHEAT.startsWith(T.cheatBuf)){
        if (T.cheatBuf === RB.CHEAT){ T.cheat = true; const oldAk=T.ak; computeReqs(T); milestones(T); RB.audio.sfx('unlock'); if (app.persist) app.persist(); }
      } else T.cheatBuf = (RB.CHEAT[0]===key)? key : '';
      return;
    }
    if (T.mode === 'overview'){
      if (key==='up'){ if (T.e>0){ T.e--; RB.audio.sfx('move'); } }
      else if (key==='down'){ if (T.e<3){ T.e++; RB.audio.sfx('move'); } }
      else if (key==='ok'){
        if ((T.e <= T.ak && T.e <= T.az) || T.cheat){
          const code = nextTypeCode(T);
          let bl = code, bd=false;
          if (bl>4){ bl-=4; bd=true; }
          T.pendingBl = bl; T.pendingBD = bd; T.buildTimer = 450;
          RB.audio.sfx('click');
        } else RB.audio.sfx('error');
      }
    } else if (T.mode === 'place'){
      const i = T.ci, j = T.cj;
      if (key==='up'){
        if (i>=0 && j>0){ T.cj--; RB.audio.sfx('move'); }
      } else if (key==='down'){
        if (i>=0 && j<4){ T.cj++; RB.audio.sfx('move'); }
      } else if (key==='left'){
        if (i>0){ T.ci--; RB.audio.sfx('move'); }
        else if (i===0 && app.V && app.V.w >= app.V.h*0.95){ T.ci=-1; T.cj=4; RB.audio.sfx('move'); }
      } else if (key==='right'){
        if (i<0){ T.ci=0; T.cj=4; RB.audio.sfx('move'); }
        else if (i<4){ T.ci++; RB.audio.sfx('move'); }
      } else if (key==='ok'){
        placeConfirm(T, app);
      }
    }
  }
  function startDiscard(T){
    if (T.anim || T.mode!=='place') return;
    T.anim = {kind:'discard', t:0, dur:1400, cell:-1, W:T.W,X:T.X,Y:T.Y, old:null, endTotal:T.pop, msg:''};
    T.mode='place';
    RB.audio.playJingle(88, {gain:0.85, duck:false});
  }
  function placeConfirm(T, app){
    if (T.anim || T.mode!=='place') return;
    const i=T.ci, j=T.cj;
    if (i<0){
      startDiscard(T);
      return;
    }
    const idx = j*5+i;
    const valid = T.cheat || T.req[idx] >= T.W-1;
    if (!valid){ RB.audio.sfx('error'); return; }
    const old = T.grid[idx];
    const oldPopT = old ? old.pop : 0;
    const startTotal = T.pop;
    const endTotal = T.pop - oldPopT + T.X;
    let msg;
    if (T.X > oldPopT) msg = RB.t(67, [T.X-oldPopT]);
    else if (T.X < oldPopT) msg = RB.t(69, [oldPopT-T.X]);
    else msg = RB.t(68);
    T.anim = {kind:'place', t:0, dur:3000, cell:idx, old, W:T.W,X:T.X,Y:T.Y, startTotal, endTotal, msg};
    T.pop = endTotal; // как в оригинале g меняется сразу, u анимируется только в полосе прогресса
    if (app){ app._cityPopShown = endTotal; app._cityPopAnim = null; }
    // стейт-машина мигания как в оригинале (k.java:604-645): t=число изменившихся старших разрядов,
    // фаза докатки s=300 (t-- каждые 300мс, барабаны мигают кадрами ap), потом s=1199 (белое↔красное)
    T.popBlink = { t: RB.blinkT(endTotal, startTotal), s: 300, ap: 1, red: endTotal < startTotal };
    if (T.popBlink.t > 0){ T.popU0 = startTotal - endTotal; T.popUt = 3000; }
    else { T.popU0 = 0; T.popUt = 0; }
    T.mode='place';
    RB.audio.sfx('place');
    if (app.persist) app.persist();
  }
  function enterPlacement(T, bl, pop, frame, app){
    T.mode = 'place';
    T.W = bl; T.X = pop; T.Y = frame || 1;
    T.ci = 2; T.cj = 2;
    computeReqs(T);
    T.anim = null;
    if (!T.flags[3]){
      T.flags[3] = true;
      T.tutWaiting = true;
      app.persist();
      const placeHint = RB.isTouch() ? RB.x('touch_select_hint') : RB.t(39,['←','→','↑','↓',RB.keyName()]);
      app.showDialog(placeHint+'\n'+RB.t(158), null, [{label:RB.x('ok'), action:()=>{ T.tutWaiting=false; }}]);
    }
    app.persist();
  }
  function curPlaceMsg(T){
    if (T.ci < 0) return RB.t(64, [RB.keyName()]);
    const idx=T.cj*5+T.ci;
    const old = T.grid[idx];
    const oldPop = old? old.pop : 0;
    if (T.X > oldPop) return RB.t(67,[T.X-oldPop]);
    if (T.X < oldPop) return RB.t(69,[oldPop-T.X]);
    return RB.t(68);
  }

  // ---------- rendering ----------
  function drawPanel(ctx,x,y,w,h,opts){
    opts=opts||{};
    ctx.fillStyle=opts.bg||'rgba(13,30,54,0.84)'; ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=opts.border||'#f5d76e'; ctx.lineWidth=opts.lw||2; ctx.strokeRect(x+1,y+1,w-2,h-2);
    ctx.strokeStyle=opts.inner||'rgba(255,255,255,0.22)'; ctx.lineWidth=1; ctx.strokeRect(x+4,y+4,w-8,h-8);
  }
  function drawDigits(ctx, img, str, rightX, y, scale){
    if (!img) return rightX;
    const fw=7, fh=img.height;
    let x=rightX; scale=scale||1;
    ctx.imageSmoothingEnabled=false;
    for (let i=str.length-1;i>=0;i--){
      const ch=str[i];
      let idx=(ch>='0'&&ch<='9')? ch.charCodeAt(0)-48 : (ch==='-'?10:null);
      if (idx===null) continue;
      ctx.drawImage(img, idx*fw,0,fw,fh, Math.round(x-fw*scale),Math.round(y),Math.round(fw*scale),Math.round(fh*scale));
      x -= (fw-1)*scale;
    }
    return x;
  }
  function hexCol(n){ return '#'+((n>>>0)&0xffffff).toString(16).padStart(6,'0'); }
  function render(T, ctx, V, app){
    const W=V.w, H=V.h, S=RB.uiScale(V);
    const sprites = app.assets.sprites;
    // sky gradient original A
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'rgb(175,229,255)');
    g.addColorStop(0.55,'rgb(130,185,255)');
    g.addColorStop(1,'rgb(88,140,255)');
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    // subtle pixel clouds
    ctx.globalAlpha=0.25; ctx.fillStyle='#ffffff';
    for (let i=0;i<8;i++){
      const x=((i*137 + 40)%W), y=((i*53+30)%Math.max(1,H*0.35));
      ctx.fillRect(x,y,60*S,10*S); ctx.fillRect(x+16*S,y-8*S,34*S,8*S);
    }
    ctx.globalAlpha=1;

    const pad = 10*S;
    // Классический интерфейс оригинала рассчитан на 240x320. На узком портретном экране
    // вписываем его по ширине (240 ед.), иначе правая часть HUD уезжает за край.
    const KC = Math.min((H/S)/320, W/(240*S));
    const topH = Math.ceil(58*KC*S);
    // классический верхний бар (порт k.a(Graphics) из k.java:685-800)
    {
      const sel = T.ci >= 0 ? T.grid[T.cj*5+T.ci] : null;
      RB.drawClassicCityBar(ctx, W, S, {
        x0: 0, K: KC, h: T.h, pop: Math.max(0, T.pop), u: T.popU || 0,
        blink: T.popBlink, thresh: THRESH, sprites,
        placing: T.mode === 'place',
        f: (T.mode === 'overview' && sel) ? 1 : 0, W: T.W || 1, X: T.X || 0,
        oldLevel: sel ? sel.t : 0, oldPop: sel ? sel.pop : 0
      });
    }
    const portrait = W < H * 0.95;

    // layout for main area
    const mainY = pad + topH + 8*S;
    const bottomH = Math.ceil(60*KC*S);
    const mainH = H - mainY - bottomH - pad - 4*S;
    const leftW = 122*S;
    const rightW = Math.min(196*S, W*0.31);
    let paletteY = mainY, paletteH = 0;
    let infoX = W - pad - rightW, infoY = mainY, infoW = rightW, infoH = mainH;
    let mapSize, cell, gridW, gridX, gridY;
    if (portrait){
      paletteH = 88*S;
      infoH = 138*S;
      const bottomY = H - pad - bottomH;
      const top = paletteY + paletteH + 10*S;
      const avail = bottomY - infoH - 10*S - top;
      mapSize = Math.max(110*S, Math.min(W - pad*2, avail));
      cell = Math.floor(mapSize/5); gridW = cell*5;
      gridX = Math.round((W-gridW)/2);
      gridY = Math.round(top + Math.max(0,(avail-gridW)/2));
      infoX = pad; infoY = gridY + gridW + 10*S; infoW = W - pad*2;
    } else {
      mapSize = Math.min(mainH, W - pad*2 - leftW - rightW - 16*S);
      cell = Math.floor(mapSize/5);
      gridW = cell*5;
      gridX = Math.round(pad + leftW + 8*S + Math.max(0, (W - pad*2 - leftW - rightW - 16*S - gridW)/2));
      gridY = Math.round(mainY + Math.max(0,(mainH-gridW)/2));
    }

    // палитра башен: слева на широком экране, сверху на портретном
    if (!portrait){
    drawPanel(ctx, pad, mainY, leftW, mainH, {bg:'rgba(13,34,66,0.85)'});
    RB.font.draw(ctx, RB.x('select_tower'), pad+leftW/2, mainY+7*S, {size:0.95*S, color:'#ffe97a', align:'center'});
    const cardX = pad+7*S, cardW = leftW-14*S, cardH = Math.min(54*S, (mainH-34*S)/4 - 4*S);
    for (let i=0;i<4;i++){
      const cy = mainY + 27*S + i*(cardH+4*S);
      const unlocked = (i <= T.ak) || T.cheat;
      const selected = i===T.e && T.mode==='overview';
      ctx.fillStyle = selected ? 'rgba(255,233,122,0.24)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(cardX, cy, cardW, cardH);
      ctx.strokeStyle = selected ? '#ffe97a' : (unlocked ? '#7fb6e6' : '#44546a');
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(cardX+0.5, cy+0.5, cardW-1, cardH-1);
      const textW = cardW - 34*S;
      RB.font.draw(ctx, RB.t(BUILD[i].names[0]), cardX+5*S, cy+7*S, {size:0.58*S, color: unlocked?'#ffffff':'#8a99ad', wrapW:textW});
      const sp = sprites[25+i];
      if (sp && unlocked){
        const fw = sp.width/4, fh=sp.height;
        const sc = Math.min((cardH-8*S)/fh, (cardW*0.30)/fw);
        ctx.imageSmoothingEnabled=false;
        ctx.globalAlpha = selected?1:0.88;
        ctx.drawImage(sp, 3*fw,0,fw,fh, Math.round(cardX+cardW-6*S-fw*sc), Math.round(cy+(cardH-fh*sc)/2 - 4*S), Math.round(fw*sc), Math.round(fh*sc));
        ctx.globalAlpha = 1;
      }
      if (!unlocked){
        RB.font.draw(ctx, '>'+unlockPop(i), cardX+cardW-5*S, cy+cardH-13*S, {size:0.62*S, color:'#ffb086', align:'right'});
      } else if (i <= T.m){
        RB.font.draw(ctx, '★', cardX+textW-4*S, cy+cardH-15*S, {size:0.85*S, color:'#ffe45c'});
      }
      if (T.mode==='overview' && unlocked && !T.anim && !(T.buildTimer > 0)){
        app.addHotspot(cardX, cy, cardW, cardH, ()=>{ T.e=i; RB.audio.sfx('move'); });
      }
    }

    } else {
      const cardGap = 4*S;
      const cardW = (W - pad*2 - cardGap*3)/4;
      const cardH = paletteH;
      for (let i=0;i<4;i++){
        const cx = pad + i*(cardW+cardGap), cy = paletteY;
        const unlocked = (i <= T.ak) || T.cheat;
        const selected = i===T.e && T.mode==='overview';
        ctx.fillStyle = selected ? 'rgba(255,233,122,0.24)' : 'rgba(13,34,66,0.85)';
        ctx.fillRect(cx, cy, cardW, cardH);
        ctx.strokeStyle = selected ? '#ffe97a' : (unlocked ? '#7fb6e6' : '#44546a');
        ctx.lineWidth = selected ? 2 : 1;
        ctx.strokeRect(cx+0.5, cy+0.5, cardW-1, cardH-1);
        RB.font.draw(ctx, RB.t(BUILD[i].names[0]), cx+cardW/2, cy+5*S, {size:0.55*S, color: unlocked?'#ffffff':'#8a99ad', align:'center', wrapW:cardW-6*S});
        const sp = sprites[25+i];
        if (sp && unlocked){
          const fw = sp.width/4, fh = sp.height;
          const sc = Math.min((cardH*0.42)/fh, (cardW*0.52)/fw);
          ctx.imageSmoothingEnabled=false;
          ctx.globalAlpha = selected?1:0.88;
          const dw=fw*sc, dh=fh*sc;
          ctx.drawImage(sp, 3*fw,0,fw,fh, Math.round(cx+(cardW-dw)/2), Math.round(cy+cardH-dh-6*S), Math.round(dw), Math.round(dh));
          ctx.globalAlpha = 1;
        }
        if (!unlocked){
          RB.font.draw(ctx, '>'+unlockPop(i), cx+cardW/2, cy+cardH-14*S, {size:0.6*S, color:'#ffb086', align:'center'});
        } else if (i <= T.m){
          RB.font.draw(ctx, '★', cx+cardW-12*S, cy+6*S, {size:0.85*S, color:'#ffe45c'});
        }
        if (T.mode==='overview' && unlocked && !T.anim && !(T.buildTimer > 0)){
          app.addHotspot(cx, cy, cardW, cardH, ()=>{ T.e=i; RB.audio.sfx('move'); });
        }
      }
    }

    // map grid
    const D=[-12355561,-11506121,-10983088,-10329750], E=[-8864728,-8409274,-8084131,-7693196];
    const akIdx = T.ak;
    // белая площадка 173x173 с рамкой #404040 (k.java:824-838)
    ctx.fillStyle='#ffffff'; ctx.fillRect(gridX-4*S, gridY-4*S, gridW+8*S, gridW+8*S);
    ctx.strokeStyle='#404040'; ctx.lineWidth=Math.max(1, Math.round(1.5*S));
    ctx.strokeRect(gridX-4*S+0.5, gridY-4*S+0.5, gridW+8*S-1, gridW+8*S-1);
    const cellDraw = (cx,cy,idx)=>{
      const isCursor = T.mode==='place' && T.ci>=0 && T.ci===idx%5 && T.cj===Math.floor(idx/5);
      const valid = T.mode==='place' && T.ci>=0 && (T.cheat || T.req[idx] >= T.W-1);
      ctx.fillStyle = hexCol(D[akIdx]); ctx.fillRect(cx,cy,cell-2*S,cell-2*S);
      let c1 = hexCol(E[akIdx]);
      if (T.mode==='place' && T.ci>=0 && !T.anim){
        if (valid){
          // плавная пульсация заливки (400мс, как интерполяция k.ax в k.java:887-897) + свечение
          const ph = (Math.sin(performance.now()/400*Math.PI*2)+1)/2;
          c1 = RB.lerpHex(hexCol(E[akIdx]), '#eafcff', 0.45+0.5*ph);
          ctx.save();
          ctx.shadowColor = 'rgba(170,235,255,'+(0.5+0.4*ph).toFixed(2)+')';
          ctx.shadowBlur = 16*S;
          ctx.fillStyle = c1; ctx.fillRect(cx+2*S,cy+2*S,cell-6*S,cell-6*S);
          ctx.restore();
        } else c1 = '#2a3c57';
      }
      if (!ctx.shadowBlur){ ctx.fillStyle = c1; ctx.fillRect(cx+2*S,cy+2*S,cell-6*S,cell-6*S); }
      ctx.fillStyle = hexCol(E[akIdx]); ctx.fillRect(cx+4*S,cy+4*S,cell-10*S,cell-10*S);
      if (isCursor && !T.anim){
        ctx.strokeStyle='#ffe45c'; ctx.lineWidth=Math.max(2,2.5*S);
        ctx.strokeRect(cx+1*S,cy+1*S,cell-4*S,cell-4*S);
        if (valid){
          ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=1;
          ctx.strokeRect(cx+4*S,cy+4*S,cell-10*S,cell-10*S);
        }
      }
    };
    for (let r=0;r<5;r++) for (let c=0;c<5;c++){
      const cx=gridX+c*cell, cy=gridY+r*cell;
      cellDraw(cx,cy,r*5+c);
      // clickable cell
      if (T.mode==='place' && !T.anim && !T.tutWaiting && !app.dialog){
        const idx=r*5+c;
        app.addHotspot(cx,cy,cell-2*S,cell-2*S, ()=>{
          if (T.ci===c && T.cj===r) placeConfirm(T, app);
          else { T.ci=c; T.cj=r; RB.audio.sfx('move'); }
        });
      }
      // connections between occupied cells (original dashed lines)
    }
    // draw dashed green connectors for neighbor pairs
    ctx.strokeStyle='#f6e05e'; ctx.lineWidth=Math.max(1,1.5*S);
    const occ=(r,c)=> (r>=0&&r<5&&c>=0&&c<5&&T.grid[r*5+c]);
    for (let r=0;r<5;r++) for (let c=0;c<5;c++){
      if (!occ(r,c)) continue;
      if (c<4 && occ(r,c+1)){
        const x=gridX+(c+1)*cell, y0=gridY+r*cell+4*S, y1=gridY+(r+1)*cell-6*S;
        for (let yy=y0; yy<y1; yy+=Math.max(4,6*S)){ ctx.beginPath(); ctx.moveTo(x,yy); ctx.lineTo(x,yy+Math.max(2,3*S)); ctx.stroke(); }
      }
      if (r<4 && occ(r+1,c)){
        const y=gridY+(r+1)*cell, x0=gridX+c*cell+4*S, x1=gridX+(c+1)*cell-6*S;
        for (let xx=x0; xx<x1; xx+=Math.max(4,6*S)){ ctx.beginPath(); ctx.moveTo(xx,y); ctx.lineTo(xx+Math.max(2,3*S),y); ctx.stroke(); }
      }
    }
    // buildings on map
    for (let r=0;r<5;r++) for (let c=0;c<5;c++){
      const idx=r*5+c;
      const b = T.grid[idx];
      if (!b) continue;
      // if anim active placing on this cell: old hidden/new animated separately
      if (T.anim && T.anim.kind==='place' && T.anim.cell===idx) continue;
      const sp = sprites[25+b.t-1];
      if (!sp) continue;
      const fw=sp.width/4, fh=sp.height;
      const frame = RB.clamp(b.frame||0,0,3);
      const sc = (cell*0.88)/fh;
      const dw=fw*sc, dh=fh*sc;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(sp, frame*fw,0,fw,fh, Math.round(gridX+c*cell + (cell-dw)/2), Math.round(gridY+(r+1)*cell - dh - 5*S), Math.round(dw), Math.round(dh));
    }
    // ghost building in placement mode: в оригинале башня «летит» к выбранному участку
    // (k.java:940-960) и паркуется у зоны сноса, когда участок не выбран
    if (T.mode==='place' && !T.anim){
      if (T._pCi!==T.ci || T._pCj!==T.cj){
        if (T._lastPos && T.ci>=0) { T._flyFrom = {x:T._lastPos.x, y:T._lastPos.y}; T._flyT0 = performance.now(); }
        T._pCi = T.ci; T._pCj = T.cj;
      }
      const sp = sprites[25+T.W-1];
      if (sp){
        const fw=sp.width/4, fh=sp.height;
        const sc=(cell*0.9)/fh, dw=fw*sc, dh=fh*sc;
        let tx, ty, ghost=true;
        if (T.ci>=0){
          const idx=T.cj*5+T.ci;
          const valid = T.cheat || T.req[idx]>=T.W-1;
          tx = gridX+T.ci*cell+(cell-dw)/2;
          ty = gridY+(T.cj+1)*cell - dh - 8*S;
          if (T._flyFrom && performance.now() - (T._flyT0||0) < 340){
            const t = RB.clamp((performance.now()-T._flyT0)/340, 0, 1), e = 1-Math.pow(1-t,2);
            tx = T._flyFrom.x + (tx-T._flyFrom.x)*e;
            ty = T._flyFrom.y + (ty-T._flyFrom.y)*e - Math.sin(Math.PI*t)*26*S;
          }
          ctx.globalAlpha = valid?0.92:0.45;
        } else if (!portrait){
          // парковка у зоны сноса
          const dlW2 = 48*S, dlX2 = gridX - dlW2 - 4*S, dlY2 = gridY + gridW - 62*S;
          tx = dlX2 + (dlW2-dw)/2;
          ty = dlY2 + 6*S;
          ghost = false;
        } else { tx = ty = null; }
        if (tx !== null){
          ctx.imageSmoothingEnabled=false;
          ctx.drawImage(sp, RB.clamp(T.Y,0,3)*fw,0,fw,fh, Math.round(tx), Math.round(ty), Math.round(dw), Math.round(dh));
          ctx.globalAlpha=1;
          T._lastPos = {x:tx, y:ty};
        }
      }
    }
    // demolition lot to the left of grid (на широком экране)
    if (T.mode==='place' && !portrait){
      const dlW = 48*S, dlX = gridX - dlW - 4*S, dlY = gridY + gridW - 62*S;
      const sel = T.ci<0;
      drawPanel(ctx, dlX, dlY, dlW, 62*S, {bg:sel?'rgba(120,30,20,0.85)':'rgba(40,20,20,0.7)', border:sel?'#ff8b6a':'#8a5a4a'});
      const oimg = sprites[24];
      if (oimg){
        const sc=(48*S)/oimg.width*0.9;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(oimg, Math.round(dlX+6*S), Math.round(dlY+8*S), Math.round(oimg.width*sc), Math.round(oimg.height*sc));
      }
      RB.font.draw(ctx, RB.x('demolish'), dlX+dlW/2, dlY+62*S-15*S, {size:0.7*S, color:'#ffd9c9', align:'center', wrapW:dlW-4*S});
      if (!T.anim && !T.tutWaiting && !app.dialog){
        app.addHotspot(dlX, dlY, dlW, 62*S, ()=>{ T.ci=-1; T.cj=4; RB.audio.sfx('move'); });
      }
    }
    // placement animation
    if (T.anim && T.anim.kind==='place'){
      const a=T.anim;
      const t=RB.clamp(a.t/a.dur,0,1);
      const ease = 1 - Math.pow(1-t,3);
      const sp = sprites[25+a.W-1];
      if (sp){
        const fw=sp.width/4, fh=sp.height;
        const sc=(cell*0.9)/fh, dw=fw*sc, dh=fh*sc;
        const col=a.cell%5, row=Math.floor(a.cell/5);
        const yOff = -(1-ease)*140*S;
        // dust/impact
        if (t>0.85){
          ctx.globalAlpha = (1-t)/0.15*0.5;
          ctx.fillStyle='#ffffff';
          const cx=gridX+col*cell+cell/2, cy=gridY+(row+1)*cell-4*S;
          for (let i=0;i<4;i++) ctx.fillRect(cx-18*S+i*12*S, cy-4*S, 6*S, 6*S);
          ctx.globalAlpha=1;
        }
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sp, RB.clamp(a.Y,0,3)*fw,0,fw,fh, Math.round(gridX+col*cell+(cell-dw)/2), Math.round(gridY+(row+1)*cell - dh - 6*S + yOff), Math.round(dw), Math.round(dh));
      }
      // old tower fading
      if (a.old){
        const sp2=sprites[25+a.old.t-1];
        if (sp2){
          const fw=sp2.width/4, fh=sp2.height, sc=(cell*0.88)/fh;
          ctx.globalAlpha = Math.max(0, 1-t*3);
          ctx.imageSmoothingEnabled=false;
          ctx.drawImage(sp2, 0,0,fw,fh, Math.round(gridX+(a.cell%5)*cell+(cell-fw*sc)/2), Math.round(gridY+(Math.floor(a.cell/5)+1)*cell - fh*sc - 5*S), Math.round(fw*sc), Math.round(fh*sc));
          ctx.globalAlpha=1;
        }
      }
    } else if (T.anim && T.anim.kind==='discard'){
      const a=T.anim, t=RB.clamp(a.t/a.dur,0,1);
      const sp=sprites[25+a.W-1];
      const dlX = portrait ? Math.round(gridX + gridW/2 - 28*S) : gridX - 48*S - 4*S;
      const dlY = portrait ? Math.round(gridY + gridW - 72*S) : gridY + gridW - 62*S;
      if (sp){
        const fw=sp.width/4, fh=sp.height;
        const sc=Math.min((44*S)/fw, (40*S)/fh);
        const rimg=sprites[31];
        ctx.imageSmoothingEnabled=false;
        ctx.save();
        ctx.beginPath(); ctx.rect(dlX+4*S, dlY+4*S, 40*S, 40*S); ctx.clip();
        ctx.globalAlpha = 1-t*0.8;
        ctx.drawImage(sp, 0,0,fw,fh, Math.round(dlX+10*S), Math.round(dlY+6*S + t*14*S), Math.round(fw*sc), Math.round(fh*sc));
        if (rimg){
          const fr=Math.floor(t*5)%6, rfw=rimg.width/6;
          ctx.drawImage(rimg, fr*rfw,0,rfw,rimg.height, Math.round(dlX+2*S), Math.round(dlY+12*S), Math.round(44*S), Math.round(28*S));
        }
        ctx.restore();
      }
    }

    // общие действия кнопок
    const getActionState = ()=>{
      let label = RB.x('build'), enabled = false, kind = 'build';
      if (T.mode==='overview'){
        enabled = ((T.e<=T.ak && T.e<=T.az) || T.cheat) && !T.anim && !(T.buildTimer > 0) && !T.tutWaiting;
        label = RB.x('build') + ' · ' + RB.t(BUILD[T.e].names[0]);
      } else if (T.mode==='place'){
        kind = 'place';
        if (T.ci<0){ label = RB.x('demolish'); enabled = !T.anim && !T.tutWaiting; }
        else {
          const idx=T.cj*5+T.ci;
          const valid = T.cheat || T.req[idx] >= T.W-1;
          label = valid ? RB.x('place') : RB.x('cannot_place');
          enabled = valid && !T.anim && !T.tutWaiting;
        }
      }
      return {label, enabled, kind};
    };
    const doAction = ()=>{
      if (T.mode==='overview'){
        const code=nextTypeCode(T); let bl=code, bd=false; if (bl>4){bl-=4;bd=true;}
        if ((T.e<=T.ak && T.e<=T.az)||T.cheat){ T.pendingBl=bl; T.pendingBD=bd; T.buildTimer=300; RB.audio.sfx('click'); }
      } else if (T.mode==='place'){
        placeConfirm(T, app);
      }
    };
    const drawBtn = (x,y,w,h,label,enabled,hot,cb,accent)=>{
      ctx.fillStyle = enabled ? 'rgba(245,215,110,0.25)' : 'rgba(70,80,100,0.35)';
      ctx.fillRect(x,y,w,h);
      ctx.strokeStyle = enabled ? (accent||'#ffe45c') : '#55657d'; ctx.lineWidth=2; ctx.strokeRect(x+1,y+1,w-2,h-2);
      RB.font.draw(ctx, label, x+w/2, y+8*S, {size:0.86*S, color: enabled?'#ffffff':'#8a99ad', align:'center', wrapW:w-8*S});
      if (enabled && hot && !app.dialog) app.addHotspot(x,y,w,h,cb);
    };

    if (!portrait){
      // правая панель информации (широкий экран)
      const rx = W - pad - rightW, ry = mainY;
      drawPanel(ctx, rx, ry, rightW, mainH, {bg:'rgba(13,34,66,0.85)'});
      const badgeImg = sprites[71 + RB.clamp(T.n,0,8)];
      let by = ry + 10*S;
      if (badgeImg){
        const maxW = rightW - 24*S, maxH = Math.min(96*S, mainH*0.38);
        const sc = Math.min(maxW/badgeImg.width, maxH/badgeImg.height);
        const dw=badgeImg.width*sc, dh=badgeImg.height*sc;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(badgeImg, Math.round(rx+(rightW-dw)/2), Math.round(by), Math.round(dw), Math.round(dh));
        by += dh + 6*S;
      }
      RB.font.draw(ctx, citySizeName(T.n), rx+rightW/2, by, {size:1.05*S, color:'#ffe97a', align:'center', wrapW:rightW-12*S});
      by += 16*S;
      if (T.h < 20){
        RB.font.draw(ctx, RB.x('next_milestone',[THRESH[T.h+1]]) + '\n' + RB.x('goal_pop',[THRESH[20]]), rx+rightW/2, by, {size:0.76*S, color:'#cfe8ff', align:'center', wrapW:rightW-14*S});
      } else {
        RB.font.draw(ctx, RB.x('milestone_done'), rx+rightW/2, by, {size:0.78*S, color:'#ffe97a', align:'center', wrapW:rightW-14*S});
      }
      const st = getActionState();
      const btnW = rightW-20*S, btnH = 30*S;
      const btnX = rx+10*S, btnY = ry+mainH-btnH-12*S;
      drawBtn(btnX, btnY, btnW, btnH, st.label, st.enabled, true, doAction);
      RB.font.draw(ctx, RB.x('ctrl_menu'), rx+rightW-10*S, ry+9*S, {size:0.62*S, color:'#a9c3de', align:'right'});
    } else {
      // портретная раскладка: компактная панель под картой
      drawPanel(ctx, infoX, infoY, infoW, infoH, {bg:'rgba(13,34,66,0.85)'});
      const badgeImg = sprites[71 + RB.clamp(T.n,0,8)];
      const bsize = Math.max(54*S, Math.min(88*S, infoH - 34*S));
      if (badgeImg){
        const sc = bsize / Math.max(badgeImg.width, badgeImg.height);
        const dw=badgeImg.width*sc, dh=badgeImg.height*sc;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(badgeImg, Math.round(infoX+10*S+(bsize-dw)/2), Math.round(infoY+10*S+(bsize-dh)/2), Math.round(dw), Math.round(dh));
      }
      const tx = infoX + 10*S + bsize + 12*S;
      const tw = infoX + infoW - 10*S - tx;
      RB.font.draw(ctx, citySizeName(T.n), tx, infoY+9*S, {size:1.0*S, color:'#ffe97a', wrapW:tw});
      if (T.h < 20){
        RB.font.draw(ctx, RB.x('next_milestone',[THRESH[T.h+1]]) + '\n' + RB.x('goal_pop',[THRESH[20]]), tx, infoY+27*S, {size:0.72*S, color:'#cfe8ff', wrapW:tw});
      } else {
        RB.font.draw(ctx, RB.x('milestone_done'), tx, infoY+27*S, {size:0.75*S, color:'#ffe97a', wrapW:tw});
      }
      const st = getActionState();
      const btnH = 30*S, btnY = infoY + infoH - 42*S;
      if (T.mode==='overview'){
        drawBtn(tx, btnY, tw, btnH, st.label, st.enabled, true, doAction);
      } else {
        const gapB = 8*S;
        const bw = (tw - gapB)/2;
        drawBtn(tx, btnY, bw, btnH, st.label, st.enabled, true, doAction);
        drawBtn(tx+bw+gapB, btnY, bw, btnH, RB.x('demolish'), !T.anim && !T.tutWaiting, true, ()=>startDiscard(T), '#ff8b6a');
      }
    }

    // классическая нижняя строка-сообщение (порт k.java:794-816): белая панель + тикер
    const K2C = KC;
    let msg = '';
    if (T.mode==='overview') msg = selectText(T);
    else if (T.mode==='place'){
      if (T.anim && T.anim.kind==='place') msg = T.anim.msg;
      else if (T.anim && T.anim.kind==='discard') msg = RB.x('discard');
      else msg = (T.ci<0) ? (RB.isTouch()? RB.x('touch_demolish_hint') : RB.t(64, [RB.keyName()])) : (curPlaceMsg(T) + '  ·  ' + (T.cheat||T.req[T.cj*5+T.ci]>=T.W-1 ? (RB.isTouch()? RB.x('touch_place_hint') : RB.t(65, [RB.keyName()])) : RB.t(66)));
    }
    if (!msg && T.lastMsg) msg = T.lastMsg;
    if (!msg) msg = RB.x('city_help');
    {
      const KS = KC*S;
      const stripH = 56*KS;
      const y0 = H - stripH;
      ctx.imageSmoothingEnabled=false;
      ctx.fillStyle = RB.JC(-15463412); ctx.fillRect(0, y0, W, KS);
      ctx.fillStyle = RB.JC(-8556946);  ctx.fillRect(0, y0+KS, W, KS);
      ctx.fillStyle = RB.JC(-1318431);  ctx.fillRect(0, y0+2*KS, W, KS);
      ctx.fillStyle = '#ffffff';        ctx.fillRect(0, y0+3*KS, W, 51*KS);
      ctx.fillStyle = RB.JC(-1318431);  ctx.fillRect(0, y0+54*KS, W, KS);
      ctx.fillStyle = RB.JC(-8556946);  ctx.fillRect(0, y0+55*KS, W, KS);
      const edge = sprites[21];
      if (edge){
        ctx.save(); ctx.beginPath(); ctx.rect(0, y0, 3*KS, edge.height*KS); ctx.clip();
        ctx.drawImage(edge, -6*KS, y0, 12*KS, edge.height*KS); ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.rect(W-3*KS, y0, 3*KS, edge.height*KS); ctx.clip();
        ctx.drawImage(edge, (W-12)*KS, y0, 12*KS, edge.height*KS); ctx.restore();
      }
      // текст-тикер: страницы по aC строк, смена каждые 2с
      // на узких экранах кнопка паузы живёт в правом углу строки — резервируем место
      const E0w = W/(K2C*S);
      const wrapW = (E0w - 254 < 26) ? W - 20*KS - 44*S : W - 20*KS;
      const lines = RB.font.wrapText(msg || '', 0.88*S, wrapW);
      const lineH = RB.font.measure(msg || '', 0.88*S, wrapW).lineH;
      const aC = Math.max(1, Math.floor(48*KS / lineH));
      const pages = Math.max(1, Math.ceil(lines.length / aC));
      if ((T._tickMsg || '') !== (msg || '')){ T._tickMsg = msg; T._tickT = 0; }
      const page = Math.floor((T._tickT || 0) / 2000) % pages;
      for (let i=0;i<aC;i++){
        const ln = lines[page*aC + i];
        if (ln === undefined) break;
        RB.font.draw(ctx, ln, 10*KS, y0 + 4*KS + i*lineH, {size:0.88*S, color:'#000000'});
      }
    }
    const hudX = pad + 34*S, hudW = W - pad - hudX;
    // contextual popup when animation complete
    if (T.fade>0 && T.mode==='overview'){
      ctx.globalAlpha = Math.min(1, T.fade/500);
      RB.font.draw(ctx, T.lastMsg || RB.x('city_title'), W/2, mainY+6*S, {size:1.0*S, color:'#ffe45c', align:'center', wrapW:W*0.5});
      ctx.globalAlpha=1;
    }
  }

  RB.City = {
    defaults, newCity, computeReqs, milestones, nextTypeCode,
    update, inputKey, placeConfirm, enterPlacement, curPlaceMsg, render, selectText,
    citySizeName, unlockPop, typeName
  };
})();
