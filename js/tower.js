// Миниигра стройки башни — порт логики House.java (оригинальные формулы/константы)
(function(){
  const RB = window.RB = window.RB || {};
  const aQ=[213,256,298,341,384], aR=[85,106,128,149,170], aS=[1670,1700,1650,1600,1550,1500,1450];
  const TARGETS=[10,20,30,40], ROOF_MIN=[70,250,550,1000];
  const BE=2560, BD=1920;
  const FOV = 67.8 * Math.PI/180;
  const CAMZ = 1280 / Math.tan(FOV/2);
  const idiv = (a,b)=> Math.trunc(a/b);
  const trigJ = d => Math.round(Math.sin(d*Math.PI/180)*32768);
  const trigK = d => Math.round(-Math.cos(d*Math.PI/180)*32768);
  const rnd = n => Math.abs(Math.floor(Math.random()*n)) % n;
  // Тихий режим для read-only предсказания (previewDrop): не проигрываем SFX и не трогаем игру.
  let simQuiet = false;
  function playSfx(n){ if (!simQuiet) RB.audio.sfx(n); }

  function defaultWeather(){
    return {type:0, phase:0, elapsed:0, dark:0, darkMax:0, target:0, ramp:0, peak:0, down:0,
      flash:0, rainWill:false, snowWill:false, rainDone:false, snowDone:false};
  }
  function defaults(){
    return {
      mode:'city', bl:1, bD:false, bg:10, cheat:false, easy:false,
      cg:0, acc:0, cL:0,
      bs:0, aF:new Array(20).fill(0), bx:0, by:0,
      bi:[0,0,0,0,0], bj:[0,0,0,0,0], bh:[0,0,0,0,0], cF:[0,0,0,0,0],
      aw:[1,0,0,0,0], ax:[0,0,0,0,0], ay:[0,0,0,0,0], az:[0,0,0,0,0],
      aA:[0,0,0,0,0], aB:[0,0,0,0,0], aC:[0,0,0,0,0], aD:[0,0,0,0,0],
      cG:[0,0,0,0,0], cH:[0,0,0,0,0], cl:[0,0,0,0,0],
      aE:0, aH:1664, aI:0, aJ:2432, aK:0, aL:768, aM:0, aN:0, aO:0,
      aP:2000, aV:0, aW:2432, aX:512, aY:0, dropQueued:false,
      cI:128, cM:-800, cN:0, cO:1670, cP:128, cQ:64, cR:0, cS:0,
      bn:0, bm:0, bo:0, bp:0, bq:0, br:0, bt:0, bu:0, bv:0, bw:0,
      bz:0, bA:-2000, bB:0, bC:0, ba:3, bb:0, bc:0, bk:4,
      ch:-600, cp:-1, dC:1, dD:-100, dE:0, dH:0, dF: [],
      finished:false, resultShown:false, paused:false,
      dispPop:0, popFrom:0, popTo:0, popAnimT:0, popAnimDur:0, lastBt:0,
      birds:[], popups:[], atmo:[], atmoSeed:1, rain:[], snow:[],
      skyTime:0, weather:defaultWeather(),
      tutorialPerfectShown:false
    };
  }
  function init(opts){
    const T = defaults();
    T.mode = opts.mode || 'city';
    T.bl = opts.bl || (T.mode==='quick'?4:1);
    T.bD = !!opts.bD;
    T.cheat = !!opts.cheat;
    T.easy = !!opts.easy;
    T.bg = T.mode==='city' ? TARGETS[T.bl-1] : 40;
    // J()
    T.aw = [1,0,0,0,0]; T.ax=[0,0,0,0,0]; T.ay=[0,0,0,0,0]; T.az=[0,0,0,0,0];
    T.aA=[0,0,0,0,0]; T.aB=[0,0,0,0,0]; T.aC=[0,0,0,0,0]; T.aD=[0,0,0,0,0];
    T.cg = 0; T.bj[0] = -256; T.aF = new Array(20).fill(0); T.bs=0;
    T.bo=0; T.bp=0; T.bn=0; T.aI=0; T.aJ=2432;
    T.bh=[0,0,0,0,0]; T.bi=[0,0,0,0,0]; T.bj=[0,0,0,0,0];
    T.aK=0; T.aV=0; T.aW=2432; T.aw[0]=1; T.aH=1664; T.aX=512; T.aY=T.cg+3000; T.dropQueued=false;
    T.aA[0]=T.aJ-T.aH; T.aL=T.aJ-T.aH;
    T.cF=[0,0,0,0,0]; T.cG=[0,0,0,0,0]; T.cH=[0,0,0,0,0];
    T.br=0; T.bm=0; T.bv=0; T.bw=0; T.cg=0; T.bt=0; T.bA=-2000; T.ba=3; T.bq=0;
    T.dC=1; T.aP=2000; T.cO=aS[T.bl]; T.cP=128; T.cQ=64; T.cN=0;
    T.ch=-600; T.cp=-1; T.dD=-100; T.dH=0; T.bB=0; T.bk=4; T.bC=0; T.cM=-800;
    T.aw[0]=1; T.aK=0; T.aL=T.aJ-T.aH; T.aA[0]=T.aL;
    // Один бросок погоды на всю башню (оригинал House.J(): cT=204/1024 rain, cU=307/1024 snow).
    T.weather = defaultWeather();
    T.weather.rainWill = Math.random() * 1024 < 204.8;
    T.weather.snowWill = Math.random() * 1024 < 307.2;
    return T;
  }
  function saveState(T){
    const o = {};
    for (const k of Object.keys(T)){
      if (k==='birds'||k==='popups'||k==='atmo'||k==='rain'||k==='snow'||k==='dF'||k==='acc') continue;
      o[k]=T[k];
    }
    return o;
  }
  function loadState(T, s){
    if (!s) return T;
    Object.assign(T, s);
    T.dropQueued = false; T.acc = 0; T.dispPop = T.bt; T.popFrom = T.bt; T.popTo = T.bt; T.popAnimT = 0; T.popAnimDur = 0; T.lastBt = T.bt; T.birds=[]; T.popups=[]; T.atmo=[]; T.atmoSeed=1; T.atmoInit=false; T.rain=[]; T.snow=[];
    T.easy = !!T.easy;
    T.weather = Object.assign(defaultWeather(), T.weather || {});
    if (T.weather.phase > 0 && !T.weather.rainDone && !T.weather.snowDone){ /* active weather restored */ }
    T.paused=false;
    return T;
  }

  // ---------- scoring / combo ----------
  function yScore(T, n){
    if (T.bk===1) { T.bt += n; return; }
    if (n>0){
      if (T.bA>0) T.bB += T.bz * (2 + idiv(T.bs,10)*2);
      T.bt += idiv(T.bs,10) + n;
    } else {
      T.bt -= idiv(T.bs,10) - n;
    }
  }
  function comboEnd(T){
    T.bt += T.bB;
    T.bz = 0; T.bA = 0;
  }
  function popup(T, text, color){
    T.popups.push({text:String(text), x:T.aK, y:T.aL+128, t:0, color:color||'#fff'});
  }
  function spawnBirds(T, quality, idx){
    const q = quality||1;
    const n = Math.min(4, idiv(q,2));
    for (let i=0;i<n;i++){
      const side = rnd(2)?1:-1;
      T.birds.push({
        x: T.aK + side*(80+rnd(220)),
        y: T.aL + 120 + rnd(260),
        vx: side*(40+rnd(90)),
        vy: 30+rnd(50),
        t:0, frame:0, type:1+(rnd(2)),
        size: 18+rnd(10)
      });
    }
  }
  function cEffect(T, quality, idx){
    if (T.bk===1) return;
    yScore(T, quality);
    spawnBirds(T, quality, idx);
    if (quality===4) popup(T, '+'+quality, '#fff6a0');
  }

  // ---------- blocks: add/remove & sway ----------
  function zBlock(T, delta){
    if (delta<0){
      const abs = Math.abs(T.aF[((T.bs-1)%20+20)%20]);
      yScore(T, abs<25?-4:abs<50?-3:abs<80?-2:-1);
    }
    if (delta>0 && T.bs>4) T.bn += T.aF[((T.bx%20)+20)%20];
    else if (delta<0) T.bm -= T.aF[((T.bs-1)%20+20)%20];
    T.bs += delta;
    T.bx = Math.max(0, T.bs-5);
    T.by = Math.min(4, T.bs-1);
    if (delta<0) T.bn -= T.aF[((T.bx%20)+20)%20];
    T.dE = 0;
    for (let i=T.bx;i<T.bs;i++) T.dE += Math.abs(T.aF[((i%20)+20)%20]);
    T.dE = idiv(T.dE,5);
    T.dE = Math.min(idiv(T.bs*T.dE,20),100);
    T.bv = Math.min(idiv(T.bs,2)+idiv(Math.abs(T.bm),20), idiv(T.bs*(idiv(T.bs,2)+idiv(Math.abs(T.bm),20)),6));
    const oldO = T.cO;
    const bl = T.bl;
    if (T.mode==='city'){
      T.cO = aS[bl] - idiv(T.bs*(aS[bl]-aS[bl+2]), TARGETS[T.bl-1]);
      T.cP = Math.min(aQ[bl], aQ[1] + idiv(T.bs*(aQ[bl]-aQ[1]), (T.bg>>1)));
      T.cQ = Math.min(aR[bl], aR[1] + idiv(T.bs*(aR[bl]-aR[1]), (T.bg>>1)));
      const a=128, b=idiv(T.bs*256,100);
      T.cN = -Math.min(a,b);
    } else {
      T.cP = Math.min(aQ[bl], aQ[0] + idiv(T.bs*(aQ[bl]-aQ[0]), 60));
      T.cQ = Math.min(aR[bl], aR[0] + idiv(T.bs*(aR[bl]-aR[0]), 60));
      if (T.bs < 100){
        T.cN = -Math.min(128, idiv(T.bs*256,200));
        T.cO = Math.max(aS[bl+2], aS[0] - idiv(T.bs*(aS[0]-aS[bl+2]),100));
      } else {
        T.cO = aS[bl+1] - idiv((T.bs-100)*100,150);
        const a=256, b=128 + idiv((T.bs-100)*256,300);
        T.cN = -Math.min(a,b);
      }
    }
    if (oldO) T.aP = idiv(T.aP * T.cO, oldO);
    if (T.bk!==1 && T.bk!==4) oCamera(T, delta*256);
  }
  function oCamera(T, n){
    T.aY = T.cg;
    T.aX = (T.bs>1) ? (T.aX + n) : 512;
  }
  function sway(T){
    let nOut = 0;
    let n2 = 0;
    let n3 = T.bn + T.br;
    const max = Math.max(0, T.bs-5);
    let n4 = (max-1)*256 + 128;
    for (let i=max;i<T.bs;i++){
      const b = T.aF[((i%20)+20)%20];
      let n5=0, n6=0;
      if (T.cR>0){
        if (b<0){ n5 = T.dE*b*T.cR; n6 = 29491200; }
        else { n5 = -(T.dE*b*T.cR); n6 = 58982400; }
      } else {
        if (b>0){ n5 = -(T.dE*b*T.cR); n6 = 29491200; }
        else { n5 = T.dE*b*T.cR; n6 = 58982400; }
      }
      const n7 = idiv(n5,n6);
      if (i===T.bs-1 && i!==T.bg-1){
        const n8 = T.cg - T.dD;
        if (n8 < 100) n2 = idiv(n2,8) + idiv(b,6) + idiv(n8*b,600);
        else if (n8 < 500){ n2 = idiv(n2,8) + idiv(b,6) + idiv((400-(n8-100))*b,2400); T.cS = n2; }
        else if (n8 < 800) n2 = T.cS - idiv((T.cS - n2)*(n8-500),300);
      }
      n2 += n7;
      const n10 = (T.cR>0) ? (n2>>1) : (-(n2>>1));
      if (i===0) T.bh[0] = -999;
      else if (T.bk===2 && i===T.bs-1 && T.bq!==0) T.bh[4] = -888;
      else T.bh[nOut] = n2;
      n3 += b + 2*n2;
      T.bi[nOut] = n3;
      T.bj[nOut] = n4 + n10 + 256;
      n4 = T.bj[nOut];
      nOut++;
    }
  }

  // ---------- camera / crane / input ----------
  function yCamera(T){
    if (T.aW < T.aX){
      T.aW = Math.min(T.aX, T.aX + idiv((T.cg - T.aY - 500)*256,500));
      if (T.bk!==1 && T.bk!==4) T.aJ = T.aW + 1920;
    } else if (T.aW > T.aX){
      T.aW = Math.max(T.aX, T.aX - idiv((T.cg - T.aY - 500)*256,500));
      T.dH = 0;
      if (T.bk!==1 && T.bk!==4) T.aJ = T.aW + 1920;
    }
    if (T.cg - T.cM < 800) T.aW += 32 - rnd(64);
  }
  function pCrane(T, dt){
    T.aP += dt;
    if (T.aw[0]===6){
      T.aH += idiv(2*dt,3);
      const ah = (T.bk===1)?1408:1664;
      if (T.aH>=ah){ T.aH=ah; T.aw[0]=1; }
    }
    const ang = idiv(200*T.aP, T.cO);
    T.aK = (T.cP * trigK(ang)) >> 15;
    T.aM = T.aK >> 4;
    T.aL = T.aJ - T.cN - T.aH - ((T.cQ * trigJ(ang)) >> 15);
    if (T.aw[0]===1 && T.bk!==4){
      T.aB[0] = idiv((T.aK - T.aN)*256, dt);
      T.aC[0] = idiv((T.aL - T.aO)*256, dt);
    }
    T.aN = T.aK; T.aO = T.aL;
  }
  function qSway(T, dt){
    T.cR = 0;
    if (T.bk===2){
      if (T.bu>0) T.bu--; else if (T.bu<0) T.bu++;
    } else {
      T.bw = (T.bw + dt) % 3600;
      T.cR = trigK(idiv(T.bw,10));
      T.bu = (T.bv * T.cR) >> 16;
    }
    T.br = idiv(-(T.cR*T.bv), 10000);
  }

  function doDrop(T, silent){
    T.dropQueued = false;
    T.aw[0]=2; T.aD[0]=T.aL; T.ay[0]=0; T.aE=T.cg; T.cl[0]=0; T.cH[0]=0; T.cG[0]=0;
    if (!silent) playSfx('drop');
  }
  function tryDrop(T){
    if (T.finished || T.paused) return false;
    if (T.aw[0]===1 && T.bk!==2){
      if (T.aW===T.aX){ doDrop(T); return true; }
      // Камера ещё доезжает к башне — запоминаем сброс и выполним его сразу по готовности.
      if (T.cg - T.cM >= 800){ T.dropQueued = true; return true; }
    }
    return false;
  }

  // ---------- collision / landing ----------
  function E(T){
    let i2 = -1;
    do {
      if (T.aA[0] < T.bj[T.dC]) T.dC = Math.max(0, T.dC-1);
      if (T.aA[0] >= T.bj[T.dC]+256 || T.aA[0] <= T.bj[T.dC]-256 || T.az[0] >= T.bi[T.dC]+256 || T.az[0] <= T.bi[T.dC]-256) return i2;
      i2 = T.dC;
      T.dC--;
    } while (T.dC >= 0);
    return i2;
  }
  function retry(T, n){
    T.cM = T.cg; // c.a(800) vibration в оригинале
    T.bb = n; T.ba -= n; T.bc = T.cg;
    if (T.ba === 0 && !T.cheat){
      T.bk = 2;
    } else {
      playSfx('error');
    }
  }
  function detachBlocks(T, dir, count){
    if (count !== -1){
      let by = T.by;
      if (count > 4) count = 4;
      for (let i=0;i<count;i++){
        if (T.bs === 1){ retry(T,1); return; }
        T.ay[i+1] = -dir*45;
        T.aC[i+1] = 50 + (4-i)*30;
        T.aB[i+1] = dir*400 - (4-i)*30;
        T.aw[i+1] = 5;
        T.aA[i+1] = T.bj[by];
        T.az[i+1] = T.bi[by];
        T.aD[i+1] = T.aA[i+1];
        T.cH[i+1] = (1 - rnd(2)*2)*60;
        T.cG[i+1] = 0; T.cl[i+1] = 0; T.ax[i+1] = T.bh[by];
        // dust/birds
        spawnBirds(T, 2, T.bs);
        zBlock(T, -1);
        by--;
      }
      if (!T.cK) retry(T,1);
      return;
    }
    let n3 = 20, n4 = 1;
    for (let min = Math.min(4,T.bs-1); min>0; min--){
      const a = T.bi[min] - T.bi[min-1];
      if (Math.abs(a) <= n3) break;
      const n5 = idiv(a, Math.abs(a));
      T.ay[n4] = -n5*45;
      T.aC[n4] = 50;
      T.aB[n4] = n5*400;
      T.aw[n4] = 7;
      T.cl[n4] = [0,150,350,550,750][Math.min(4,n4)];
      T.cH[n4] = (1 - rnd(2)*2)*60;
      T.cG[n4] = 0;
      n4++;
      n3 <<= 1;
    }
    retry(T, 1);
  }
  function F(T){
    const e = E(T);
    if (T.bk===1 && T.dC!==4 && e!==4){
      T.bq=0; T.aw[0]=3; retry(T,1); return false;
    }
    if (e===-1) return false;
    T.aE = T.cg;
    let n = T.az[0] - T.bi[e];
    // Лёгкий режим: широкое окно perfect (±90 вместо ±25) и снап смещения к центру.
    // Обычный режим не затрагивается (T.easy=false).
    if (T.easy && Math.abs(n) < 90) n = 0;
    const abs = Math.abs(n);
    if (T.bs===0){
      T.dD=T.cg; T.cM=T.cg;
      T.aw[0]=4; T.ax[0]=0; T.bo=n; T.bn=n; T.bm=n;
      T.aF[0] = 0;
      zBlock(T, 1);
      playSfx('land');
      spawnBirds(T, 2, 1);
      return true;
    }
    if (e !== Math.min(4, T.bs-1)){
      const n2 = idiv(n, Math.abs(n));
      detachBlocks(T, -n2, Math.min(4,T.bs-1)-e+1);
      if (T.bA>0) comboEnd(T);
      T.aw[0]=5; T.aB[0]=n2*500; T.aD[0]=T.aA[0]; T.ay[0]=-n2*45; T.aE=T.cg; T.aC[0]=50;
      return true;
    }
    if (n <= 127 && n >= -127){
      T.aw[0]=4; T.dD=T.cg;
      if (T.bz===0){ T.bB=0; T.bz++; }
      else if (T.bA>0){ T.bz++; }
      if (T.bz>1) T.bC=Math.max(T.bC,T.bz);
      T.bm += n;
      const oldBs = T.bs;
      if (abs < 25){
        if (T.bk!==1) T.bA=6000;
        T.aF[oldBs%20]=0;
        cEffect(T, 4, oldBs+1);
        T.ch=T.cg;
        if (!T.tutorialPerfectShown){ T.tutorialPerfectShown=true; T.wantComboTutorial=true; }
        playSfx('perfect');
      } else {
        T.aF[oldBs%20]=n;
        const q = (abs<50)?3:((abs<80)?2:1);
        cEffect(T, q, oldBs+1);
        playSfx(abs<80?'combo':'land');
      }
      for (let i=1;i<5;i++) T.cF[i-1]=T.cF[i];
      T.cF[e]=idiv(n,4);
      if (rnd(2)===0) T.cF[e] = -T.cF[e];
      zBlock(T, 1);
      if (T.bk===1){
        let bq;
        if (T.bD){ T.bB = idiv((128-abs)*T.bl, 2); bq=2; }
        else { T.bB = idiv(128-abs, 5-T.bl); bq=1; }
        T.bq = bq; yScore(T, T.bB); T.bA=0;
        popup(T, T.bB, bq===2?'#ffe45c':'#ffffff');
      }
      return true;
    }
    if (T.bA>0) comboEnd(T);
    if (T.bk===1){
      T.bq=0; T.aw[0]=3; retry(T,1); return false;
    }
    T.aw[0]=5;
    const n3 = idiv(n, Math.abs(n));
    detachBlocks(T, n3, -1);
    T.aB[0]=n3*500; T.aD[0]=T.aA[0]; T.ay[0]=-n3*45; T.cH[0]=(1-rnd(2)*2)*60; T.aE=T.cg; T.aC[0]=50;
    return false;
  }

  function sStep(T, dt){
    let n2 = 0;
    T.cK = false;
    for (let i=0;i<5;i++){
      const n3 = T.aw[i];
      if (n3===1 || n3===6){
        T.ax[i]=T.aM; T.az[i]=T.aK; T.aA[i]=T.aL;
        return;
      }
      if (n3===3){
        T.aA[i] += (15*(T.cg - T.aE)) >> 8;
        if (T.aA[i] >= T.aJ - 512 && T.bk !== 2){
          T.aw[0]=6; T.aH=0; T.dC=Math.min(4,T.bs-1); T.cO=aS[1];
        }
        T.aK=T.az[0]; T.aL=T.aA[0]; T.ax[0]=888;
        return;
      }
      let n5;
      if (n3===7){
        if (T.aE + T.cl[i] < T.cg){
          T.aA[i]=T.bj[T.by]; T.az[i]=T.bi[T.by]; T.aw[i]=5; T.aD[i]=T.aA[i]; T.ax[i]=T.bh[T.by];
          spawnBirds(T,2,T.bs);
          zBlock(T, -1);
        }
        n5 = 1;
      } else {
        if (n3!==2 && n3!==5) continue;
        const n6 = T.cg - T.aE - T.cl[i];
        if (T.ax[i] < T.ay[i] && T.ax[i] !== 999) T.ax[i] = Math.min(T.ay[i], T.ax[i] + idiv(n6*(T.ay[i]-T.ax[i]),500));
        else if (T.ax[i] > T.ay[i] && T.ax[i] !== 999) T.ax[i] = Math.max(T.ay[i], T.ax[i] - idiv(n6*(T.ax[i]-T.ay[i]),500));
        if (T.cG[i] < T.cH[i] && T.cG[i] !== 999) T.cG[i] = Math.min(T.cH[i], T.cG[i] + idiv(n6*(T.cH[i]-T.cG[i]),500));
        else if (T.cG[i] > T.cH[i] && T.cG[i] !== 999) T.cG[i] = Math.max(T.cH[i], T.cG[i] - idiv(n6*(T.cG[i]-T.cH[i]),500));
        let n11 = (T.bk===1)?400:200;
        const oldA = T.aA[i];
        T.aA[i] = T.aD[i] + idiv(T.aC[i]*n6,256) - idiv(n6*n6, n11);
        if (T.aA[i] < oldA - 256) T.aA[i] = oldA - 256;
        T.az[i] += idiv(T.aB[i]*dt,512);
        if (T.aA[i] < T.aW - (BE>>1)){
          T.aw[i]=4;
          if (n3===2){
            if (T.bA>0) comboEnd(T);
            retry(T,1);
            T.cK=true;
          }
        }
        if (n3===2 && F(T)){
          if (T.bk===4) T.bk=0;
          else if (T.bs === T.bg-1 && T.mode==='city' && T.bk!==1){
            T.bk=1;
            if (T.bA>0) comboEnd(T);
            if (T.bD && T.bt < ROOF_MIN[T.bl-1]) T.bD=false;
            T.aA[0]=T.aJ; T.aw[0]=6; T.aH=0; T.dC=Math.min(4,T.bs-1); T.cO=aS[1];
          } else if (T.bk===1){
            T.bk=2; T.aE=T.cg;
          }
        }
        n5 = 1;
      }
      n2 = n5;
    }
    if (T.bk===1 || T.bk===2){
      T.aK=T.az[0]; T.aL=T.aA[0];
      if (T.bk!==2) T.ax[0]=888;
    }
    if (T.aw[0]===4 && T.aE < T.cg-400 && n2===0){
      T.aH=1664;
      if (T.bk!==2){
        T.aw[0]=1; T.az[0]=T.aK; T.aA[0]=T.aL; T.cH[0]=0; T.cG[0]=0;
        T.dC=Math.max(0, Math.min(4, T.bs-1));
      }
    }
  }

  // ---------- per-frame update ----------
  function step(T, dtMs){
    // плавная прокрутка счётчика населения
    if (T.popAnimDur > 0){
      T.popAnimT = Math.min(T.popAnimDur, T.popAnimT + dtMs);
      const pp = T.popAnimT / T.popAnimDur;
      const ee = 1 - Math.pow(1 - pp, 2);
      T.dispPop = T.popFrom + (T.popTo - T.popFrom) * ee;
      if (T.popAnimT >= T.popAnimDur){ T.dispPop = T.popTo; T.popAnimDur = 0; }
    }
    if (T.bt !== T.lastBt){ T.popFrom = T.dispPop; T.popTo = T.bt; T.popAnimT = 0; T.popAnimDur = 520; T.lastBt = T.bt; }
    if (T.finished) return;
    T.skyTime += dtMs;
    // weather & particles run even when paused? gentle
    updateWeather(T, dtMs);
    updateFx(T, dtMs);
    if (T.paused) return;
    if (T.bk===2 && T.cg - T.aE > 2000){ triggerFinish(T); return; }
    T.acc += dtMs;
    let guard=0;
    while (T.acc >= 25 && !T.finished && guard++ < 8){
      T.acc -= 25;
      const dt=25;
      if (T.wantComboTutorial){
        T.wantComboTutorial = false;
        const app = RB.app;
        if (app && !app.save.tut.combo){
          app.save.tut.combo = true; app.persist();
          T.paused = true;
          app.showDialog(RB.t(35), null, [{label:RB.x('ok'), action:()=>{ T.paused=false; }}]);
          return;
        }
      }
      T.cg += dt;
      if (T.bk===2 && T.cg - T.aE > 2000){ triggerFinish(T); break; }
      yCamera(T);
      pCrane(T, dt);
      sStep(T, dt);
      qSway(T, dt);
      sway(T);
      if (T.dropQueued && T.aw[0]===1 && T.aW===T.aX && T.bk!==2) doDrop(T);
      if (T.bA>0){
        T.bA = T.bA - dt - idiv((T.bz-1)*dt, 6);
        if (T.bA <= 0) comboEnd(T);
      } else if (T.bA > -2000) T.bA -= dt;
    }
  }

  function triggerFinish(T){
    if (T.finished) return;
    T.finished = true; T.resultShown = true;
    const app = RB.app;
    let jingle = 84;
    if (T.mode==='city'){
      jingle = (T.bq===0) ? 83 : ((T.bq===2) ? 85 : 84);
    } else {
      // В оригинале House.a(boolean) выставляет bf при новом рекорде и играет 85 в quick;
      // в отличие от липкого bf оригинала, считаем рекорд именно этого забега.
      const rec = T.easy ? (app && app.save.recordsEasy) : (app && app.save.records);
      const isNew = !T.cheat && rec && (T.bt > (rec.bestPop||0) || T.bs > (rec.bestHeight||0));
      jingle = isNew ? 85 : 84;
    }
    // Оригинал перед джинглом останавливает фоновую музыку (House.b.a() stopAll).
    RB.audio.stopMusic();
    RB.audio.playJingle(jingle);
    if (app && app.onTowerFinished) app.onTowerFinished(T);
  }

  function startWeather(T, type){
    const w = T.weather;
    w.type = type; w.phase = 1; w.elapsed = 0; w.dark = 0; w.flash = 0;
    // Длительности фаз из cV: rain {20000±2000, 20000±5000, 20000±2000}, ramp 20000;
    // snow {10000±2000, 30000±5000, 10000±2000}, ramp 10000.
    if (type === 1){
      w.ramp = 20000; w.peak = 20000 + Math.random() * 5000; w.down = 20000; w.darkMax = 1 - 409/1024; w.rainDone = true;
    } else {
      w.ramp = 10000; w.peak = 30000 + Math.random() * 5000; w.down = 10000; w.darkMax = 1 - 819/1024; w.snowDone = true;
    }
    w.target = 1 - w.darkMax;
    T.rain = []; T.snow = [];
  }
  function updateWeather(T, dt){
    if (!T.weather || typeof T.weather.rainWill !== 'boolean') T.weather = defaultWeather();
    const w = T.weather;
    if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 2.2);
    if (w.phase === 0){
      if (w.rainWill && !w.rainDone && T.aW >= 0 && T.aW <= 3840) startWeather(T, 1);
      else if (w.snowWill && !w.snowDone && T.aW >= 10240 && T.aW <= 12800) startWeather(T, 2);
    } else {
      w.elapsed += dt;
      if (w.phase === 1){
        w.dark = w.darkMax * Math.min(1, w.elapsed / Math.max(1, w.ramp));
        if (w.elapsed >= w.ramp){ w.phase = 2; w.elapsed = 0; }
      } else if (w.phase === 2){
        w.dark = w.darkMax;
        if (w.type === 1 && Math.random() < dt / 3300){ w.flash = 512; }
        if (w.elapsed >= w.peak){ w.phase = 3; w.elapsed = 0; }
      } else if (w.phase === 3){
        w.dark = w.darkMax * Math.max(0, 1 - w.elapsed / Math.max(1, w.down));
        if (w.elapsed >= w.down){
          w.phase = 0; w.type = 0; w.dark = 0; w.flash = 0; T.rain = []; T.snow = [];
        }
      }
    }
    const speed = 1 + T.aW / 3000;
    if (w.type === 1 && w.phase > 0){
      while (T.rain.length < 300){
        T.rain.push({x:Math.random()*1600-400, y:Math.random()*900-200, vx:-220-80*Math.random(), vy:520+220*Math.random(), len:14+Math.random()*10, fg:T.rain.length>=210});
      }
      for (const p of T.rain){
        p.x += p.vx*dt/1000*speed; p.y += p.vy*dt/1000*speed;
        if (p.y > 520 || p.x < -500){ p.x = Math.random()*1700-350; p.y = -300-Math.random()*200; }
      }
    } else if (w.type === 2 && w.phase > 0){
      while (T.snow.length < 300){
        T.snow.push({x:Math.random()*1600-400, y:Math.random()*900-200, vy:55+60*Math.random(), ph:Math.random()*6.28, r:1+Math.floor(Math.random()*2), fg:T.snow.length>=210});
      }
      for (const p of T.snow){
        p.y += p.vy*dt/1000*speed; p.x += Math.sin(p.ph + T.skyTime/700)*18*dt/1000;
        if (p.y > 520){ p.y=-250-Math.random()*200; p.x=Math.random()*1600-400; }
      }
    } else if (w.phase === 0){ T.rain.length = 0; T.snow.length = 0; }
    // atmo objects spawn based on altitude
    const alt = T.aW - 512;
    const list = [
      {img:46, alt:-999, y:0.35, sp:10, cloud:true}, {img:69, alt:0, y:0.24, sp:6, cloud:true}, {img:70, alt:600, y:0.29, sp:8, cloud:true},
      {img:45, alt:800, y:0.45, sp:-5}, {img:44, alt:1200, y:0.38, sp:7}, {img:49, alt:1500, y:0.30, sp:22},
      {img:50, alt:2200, y:0.25, sp:-28}, {img:47, alt:2600, y:0.4, sp:14}, {img:54, alt:3600, y:0.22, sp:3},
      {img:58, alt:5200, y:0.18, sp:-2}, {img:61, alt:7000, y:0.15, sp:1}, {img:64, alt:8800, y:0.12, sp:2},
      {img:65, alt:10600, y:0.20, sp:-1}, {img:66, alt:12200, y:0.10, sp:2}, {img:60, alt:13800, y:0.16, sp:4},
      {img:59, alt:14600, y:0.28, sp:-8}, {img:63, alt:16000, y:0.35, sp:-12}, {img:68, alt:15000, y:0.42, sp:6}
    ];
    if (!T.atmoInit){
      T.atmoInit = true;
      T.atmo = list.map((o,i)=>({...o, x: ((i*0.37)%1)*1.2-0.1, active: alt>=o.alt}));
    }
    for (const o of T.atmo){
      if (!o.active && alt >= o.alt) o.active = true;
      if (o.active){
        o.x += o.sp*dt/1000/1600;
        if (o.x > 1.25) o.x = -0.25; else if (o.x < -0.25) o.x = 1.25;
      }
    }
  }
  function drawWeatherParticles(T, ctx, V, foreground){
    const w = T.weather; if (!w || w.phase <= 0) return;
    const W = V.w, H = V.h, S = RB.uiScale(V);
    if (w.type === 1){
      ctx.strokeStyle = 'rgba(190,215,245,' + (foreground ? 0.62 : 0.38) + ')';
      ctx.lineWidth = Math.max(1, (foreground ? 1.4 : 1.0) * S);
      for (const p of T.rain){
        if (!!p.fg !== foreground) continue;
        const x = (p.x/1600)*W, y = (p.y/520)*H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (p.vx/p.vy)*p.len*S*0.8, y - p.len*S); ctx.stroke();
      }
    } else if (w.type === 2){
      ctx.fillStyle = 'rgba(255,255,255,' + (foreground ? 0.9 : 0.55) + ')';
      for (const p of T.snow){
        if (!!p.fg !== foreground) continue;
        const x = (p.x/1600)*W, y = (p.y/520)*H;
        const r = (p.r * (foreground ? 1.5 : 0.9)) * S;
        ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(r)), Math.max(1, Math.round(r)));
      }
    }
  }
  function updateFx(T, dt){
    for (let i=T.birds.length-1;i>=0;i--){
      const b=T.birds[i]; b.t+=dt; b.x += b.vx*dt/1000; b.y += b.vy*dt/1000;
      b.vy += 8*dt/1000;
      b.frame = Math.floor(b.t/70)%10;
      if (b.t > 5000) T.birds.splice(i,1);
    }
    for (let i=T.popups.length-1;i>=0;i--){
      const p=T.popups[i]; p.t+=dt; p.y += 30*dt/1000;
      if (p.t > 1200) T.popups.splice(i,1);
    }
  }

  // ---------- projection ----------
  function camera(T, V){
    const cy = V.h * 0.5;
    const f = 1/Math.tan(FOV/2);
    return {x:T.aV, y:T.aW, z:CAMZ, fovY:FOV, w:V.w, h:V.h, cx:V.w/2, cy, fovTan:Math.tan(FOV/2)};
  }
  // fast projection for z=0 with fixed visible height:
  function proj2(T, V, x, y){
    const scale = V.h / BE; // world->logical px
    return { x: V.w/2 + (x - T.aV)*scale, y: V.h/2 - (y - T.aW)*scale };
  }

  // ---------- render background ----------
  const SKY_PALETTES = [
    ['#5aa9e6','#a9d8f5','#d9effb'], // day
    ['#e07a5f','#f2b880','#ffe6b0'], // sunset
    ['#192a56','#2b3f77','#4a5e99'], // night
    ['#6d8ac9','#c3b6d9','#f0d4c8']  // dawn
  ];
  function darken(hex, f){
    const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16);
    const t = RB.clamp(f,0,1);
    return 'rgb('+Math.round(r*t)+','+Math.round(g*t)+','+Math.round(b*t)+')';
  }
  function renderBackground(T, ctx, V, app){
    const W=V.w, H=V.h;
    // sky palette: cycle slowly + altitude space transition
    const cycle = (T.skyTime/1000/55 + T.aW/9000) % 4;
    const idx = Math.floor(cycle) % 4;
    const next = (idx+1)%4;
    const f = cycle - Math.floor(cycle);
    const p0 = SKY_PALETTES[idx], p1 = SKY_PALETTES[next];
    const mixHex = (a,b,t)=>{
      const ar=parseInt(a.slice(1,3),16),ag=parseInt(a.slice(3,5),16),ab=parseInt(a.slice(5,7),16);
      const br=parseInt(b.slice(1,3),16),bg=parseInt(b.slice(3,5),16),bb=parseInt(b.slice(5,7),16);
      const ch=v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');
      return '#'+ch(ar+(br-ar)*t)+ch(ag+(bg-ag)*t)+ch(ab+(bb-ab)*t);
    };
    const top = mixHex(p0[0],p1[0],f), mid = mixHex(p0[1],p1[1],f), bot = mixHex(p0[2],p1[2],f);
    const altSpace = RB.clamp((T.aW-9000)/12000,0,1);
    const grad = ctx.createLinearGradient(0,0,0,H);
    grad.addColorStop(0, mixHex(top,'#050818',0.15+altSpace*0.85));
    grad.addColorStop(0.55, mixHex(mid,'#0d1430',0.15+altSpace*0.8));
    grad.addColorStop(1, mixHex(bot,'#1c2440',0.10+altSpace*0.7));
    ctx.fillStyle = grad; ctx.fillRect(0,0,W,H);
    // stars when night/space
    const starAlpha = Math.max(0, (cycle>2?0.35:0) + altSpace*0.8 + T.weather.dark*0.4);
    if (starAlpha>0.05){
      ctx.save(); ctx.fillStyle='rgba(255,255,255,'+Math.min(0.9,starAlpha)+')';
      for (let i=0;i<70;i++){
        const sx = ((i*97.13 + T.aW*0.013)%1)*W;
        const sy = ((i*53.7)%1)*H*0.72;
        const tw = (Math.sin(T.skyTime/600 + i)*0.5+0.5);
        if (tw>0.25) ctx.fillRect(Math.round(sx), Math.round(sy), i%7===0?2:1, i%7===0?2:1);
      }
      ctx.restore();
    }
    // sun/moon
    const sunY = H*0.22 + (cycle>1? (cycle-2)*H*0.1:0);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = (idx===2||idx===3)?'#f4f1d0':'#fff2a8';
    ctx.beginPath(); ctx.arc(W*0.78, sunY, 18, 0, Math.PI*2); ctx.fill();
    ctx.globalAlpha = 1;
    // distant skyline from res89
    if (window.SKYLINE){
      const sc = RB.uiScale(V)*1.125;
      const n = T.aW * (H / 2560);
      const cols = window.SKYLINE.colors, bs = window.SKYLINE.buildings;
      for (let i=0;i<bs.length;i++){
        const b = bs[i];
        const h0 = b[2]*2*sc, h1 = b[3]*2*sc;
        const y = H/2 - h0 - h1 + n;
        if (y + h1 < 0) break;
        if (y > H) continue;
        const x = (b[0]/176)*W, w = Math.max(1,(b[1]/176)*W);
        ctx.fillStyle = darken('#000000'.slice(0,7), 0.0) || '#555';
        let col = cols[b[4]] & 0xffffff;
        ctx.fillStyle = darken('#'+col.toString(16).padStart(6,'0'), 1 - T.weather.dark);
        ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h1));
      }
    }
    // atmospheric sprites
    if (T.atmo){
      for (const o of T.atmo){
        if (!o.active) continue;
        const img = app.assets.sprites[o.img];
        if (!img) continue;
        const uiSc = RB.uiScale(V)*1.125; const scale = (o.img>=54)? uiSc*0.85 : uiSc*1.1;
        const dw = img.width*scale, dh = img.height*scale;
        let x, y;
        if (o.cloud){
          // Облака живут в небесной полосе над горизонтом и сдвигаются с высотой камеры,
          // а не прилипают к экрану/земле.
          const bandTop = 0.05*H, bandH = 0.43*H;
          const drift = T.skyTime/1000 * (4 + Math.abs(o.sp)) * 0.6 * RB.uiScale(V);
          const camShift = (T.aW - 512) * (H / BE) * 0.35;
          y = bandTop + ((((o.y*H + camShift) - bandTop) % bandH) + bandH) % bandH;
          const span = W + dw + 20*RB.uiScale(V);
          x = ((((o.x*W + drift) % span) + span) % span) - dw;
        } else {
          x = o.x*W;
          y = o.y*H - Math.sin(T.skyTime/5000+o.img)*10;
        }
        ctx.globalAlpha = 0.9;
        ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(dw), Math.round(dh));
      }
      ctx.globalAlpha = 1;
    }
    // ground strip at tower base
    const base = proj2(T, V, 0, 0);
    const gy = base.y;
    if (gy < H + 80 && gy > -120){
      const sc = RB.uiScale(V)*1.125*1.05;
      const tileA = app.assets.sprites[33], tileB = app.assets.sprites[34], tileC = app.assets.sprites[35], tree = app.assets.sprites[36];
      // земля под забором: как в оригинале House.i() — 2px #463C14 + остаток #1E190F
      const groundY = Math.round(gy + 4);
      if (groundY < H){
        ctx.fillStyle = '#463C14'; ctx.fillRect(0, groundY, W, 2);
        ctx.fillStyle = '#1E190F'; ctx.fillRect(0, groundY + 2, W, H - groundY - 2);
      }
      if (tileA && tileB && tileC){
        const cx = Math.round(base.x);
        const twA = Math.round(tileA.width*sc), thA = Math.round(tileA.height*sc);
        const twB = Math.round(tileB.width*sc), thB = Math.round(tileB.height*sc);
        const twC = Math.round(tileC.width*sc);
        // left side repeated tiles
        let x = cx - Math.round(twA/2);
        let cnt=0;
        while (x > -twA){
          const im = (cnt===0)?tileA:tileB;
          ctx.drawImage(im, Math.round(x-twA/2), Math.round(gy-thA+4), twA, thA);
          x -= twB; cnt++;
        }
        // right side
        x = cx + Math.round(twA/2);
        while (x < W+twC){
          ctx.drawImage(tileC, Math.round(x-twC/2), Math.round(gy-thB+4), twC, thB);
          x += twC;
        }
        if (tree) ctx.drawImage(tree, Math.round(cx + 24*sc), Math.round(gy - tree.height*sc + 6), Math.round(tree.width*sc), Math.round(tree.height*sc));
      }
    }
    // weather: фоновый слой частиц (перед затемнением), затем затемнение и вспышка
    drawWeatherParticles(T, ctx, V, false);
    if (T.weather.dark > 0.001){
      ctx.fillStyle = 'rgba(12,24,48,'+ (T.weather.dark*0.55) +')';
      ctx.fillRect(0,0,W,H);
    }
    if (T.weather.flash > 0){
      ctx.fillStyle = 'rgba(235,245,255,' + Math.min(0.45, T.weather.flash / 1024 * 0.45) + ')';
      ctx.fillRect(0,0,W,H);
    }
  }

  function renderCrane2D(T, ctx, V, app){
    const mast = proj2(T, V, 0, T.aJ);
    const hook = proj2(T, V, T.aK, T.aL + 528);
    ctx.save();
    ctx.strokeStyle = '#111'; ctx.lineWidth = Math.max(1.5, V.h/240);
    ctx.beginPath(); ctx.moveTo(mast.x, mast.y); ctx.lineTo(hook.x, hook.y); ctx.stroke();
    const img = app.assets.sprites[41];
    if (img){
      const sc = RB.uiScale(V)*1.125;
      const w = img.width*sc, h = img.height*sc;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(mast.x - w + 4*sc), Math.round(mast.y), Math.round(w), Math.round(h));
    }
    ctx.restore();
  }

  // ---------- GL items ----------
  function glItems(T){
    const items = [];
    const bl = T.bl;
    const meshBase = 9+bl, meshRoofNorm = 29+bl, meshRoofTrophy = 39+bl, meshGroundFloor = 19+bl;
    const addBlock = (x,y,z,code,ry)=>{
      if (y < -256) return;
      let id, rz = code;
      if (code===888){ id = T.bD ? meshRoofTrophy : meshRoofNorm; rz = 0; }
      else if (code===999){ id = meshGroundFloor; rz = 0; }
      else { id = meshBase; }
      items.push({id, x, y, z, rz, ry:ry||0});
    };
    if (T.bs <= 5) items.push({id:9, x:0,y:0,z:0,rz:0,ry:0});
    if (T.bk===0){
      items.push({id:8, x:T.aK, y:T.aL, z:0, rz:(T.aM/540)*360, ry:0});
    } else if (T.bk===1 || T.aw[0]===3 || (T.bk===4 && T.aw[0]!==2)){
      items.push({id:7, x:T.aK, y:T.aL, z:0, rz:0, ry:0});
    }
    for (let i=0;i<5;i++){
      if (T.aw[i]!==4 && T.aw[i]!==0){
        let code = T.ax[i];
        // House.java выставляет перед рендером: bk==1 -> ax[0]=888 (крыша), bk==4 -> ax[0]=999 (цоколь с дверью)
        if (T.bk===1 && i===0 && T.aw[0]!==4) code = 888;
        if (T.bk===4 && i===0) code = 999;
        addBlock(T.az[i], T.aA[i], 0, code, T.cG[i]);
      }
    }
    for (let j=0;j<Math.min(T.bs,5);j++){
      addBlock(T.bi[j], T.bj[j], T.cF[j], -T.bh[j], 0);
    }
    return items;
  }

  // ---------- HUD & overlay ----------
  function drawPanel(ctx, x,y,w,h, opts){
    opts=opts||{};
    ctx.fillStyle = opts.bg || 'rgba(10,20,38,0.72)';
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle = opts.border || '#f5d76e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x+1,y+1,w-2,h-2);
    ctx.strokeStyle = opts.inner || 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x+4,y+4,w-8,h-8);
  }

  function renderOverlay(T, ctx, V, app){
    const W=V.w, H=V.h;
    const S = RB.uiScale(V); // масштаб логических единиц (360 = высота)
    const sprites = app.assets.sprites;
    ctx.save();
    // weather: передний слой частиц и вспышка молнии
    drawWeatherParticles(T, ctx, V, true);
    if (T.weather.flash > 0){
      ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.3, T.weather.flash / 1024 * 0.3) + ')';
      ctx.fillRect(0,0,W,H);
    }
    // birds
    for (const b of T.birds){
      const img = sprites[b.type===1?12:13];
      if (!img) continue;
      const p = proj2(T, V, b.x, b.y);
      const frameW = img.width/10, frameH = img.height;
      const sc = S*1.125*1.1;
      const flip = b.vx<0;
      const dw = frameW*sc*(b.size/24), dh = frameH*sc*(b.size/24);
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0,(b.t-3500))/1500);
      if (flip){
        ctx.translate(p.x, p.y); ctx.scale(-1,1);
        ctx.drawImage(img, b.frame*frameW, 0, frameW, frameH, Math.round(-dw/2), Math.round(-dh/2), Math.round(dw), Math.round(dh));
      } else {
        ctx.drawImage(img, b.frame*frameW, 0, frameW, frameH, Math.round(p.x-dw/2), Math.round(p.y-dh/2), Math.round(dw), Math.round(dh));
      }
      ctx.restore();
    }
    // ===== Классический HUD башни (порт House.java:3471-3626) =====
    // логика оригинала 240x320, у ремастера min-сторона = 360 -> K = 1.5
    ctx.textBaseline='alphabetic';
    ctx.imageSmoothingEnabled=false;
    const K = (H/S)/320;
    const D = v => v*K*S;                         // orig-logical -> device px
    const F0 = H/(K*S), E0 = W/(K*S);
    const co = Math.floor(F0/15);                 // House.co = F/15
    const cn = Math.max(8, Math.floor(E0/20));    // House.cn = E/20
    const modeCity = T.mode === 'city' || T.mode === 'place';
    // Индикатор лёгкого режима, чтобы игрок видел assist во время стройки.
    if (T.easy){
      RB.font.draw(ctx, RB.x('easy_badge'), D(E0-8), D(6), {size:0.62*S, color:'#ffe45c', align:'right', outline:'rgba(0,0,0,0.75)'});
    }
    // 0) искры вокруг верхнего блока после идеальной установки (House.h, 600мс)
    if (T.bs > 0 && T.cg - (T.ch||0) < 600){
      const n = T.cg - T.ch;
      const topIdx = Math.min(4, Math.max(0, T.by||0));
      const n5 = E0/2 + Math.floor(32*(T.bi[topIdx]-T.aV)/256);
      const n6 = F0/2 - Math.floor(32*(T.bj[topIdx]-T.aW)/256);
      let n2 = 48, n3 = 32, n4 = 0;
      if (n < 30){
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(D(n5-1), D(n6-1), Math.max(1,D(2)), Math.max(1,D(2)));
      } else if (n < 200){
        ctx.fillStyle = 'rgb(255,'+(255-(n>>2))+',0)';
        const n7 = Math.max(2, 6 - Math.floor(n*6/200));
        ctx.fillRect(D(n5 - Math.floor(n7/2)), D(n6 + Math.floor((32-n7)/2)), Math.max(1,D(n7)), Math.max(1,D(n7)));
        n2 = 16 + Math.floor(n*32/200);
        n3 = 16 + Math.floor(n*32/400);
        ctx.strokeStyle = 'rgb(255,'+(255-(n>>2))+',0)'; ctx.lineWidth = Math.max(1, D(1));
        ctx.beginPath();
        ctx.moveTo(D(n5+16), D(n6+16)); ctx.lineTo(D(n5+n2), D(n6+n3));
        ctx.moveTo(D(n5-16), D(n6+16)); ctx.lineTo(D(n5-n2), D(n6+n3));
        ctx.moveTo(D(n5-16), D(n6-16)); ctx.lineTo(D(n5-n2), D(n6-n3));
        ctx.stroke();
      } else {
        n4 = Math.floor(n/50) % 3;
      }
      const ai = sprites[37];
      if (ai && ai.width >= 39){
        // кадр ai: 3 кадра по 13px
        const drawFrame = (sx, sy)=>{
          ctx.save(); ctx.beginPath(); ctx.rect(D(sx), D(sy), D(13), D(13)); ctx.clip();
          ctx.drawImage(ai, n4*13, 0, 13, ai.height, D(sx), D(sy), D(13), D(ai.height));
          ctx.restore();
        };
        drawFrame(n5+n2-6, n6+n3-6);
        drawFrame(n5-n2-6, n6+n3-6);
        drawFrame(n5-n2-6, n6-n2-6);
      }
    }
    // 1) колонка попыток X=img19 (10 кадров 11x12), вертикально у крана (3480-3500)
    const xImg = sprites[19];
    if (xImg){
      const fw = xImg.width/10;
      ctx.save(); ctx.beginPath(); ctx.rect(D(cn+(cn>>1)+14+4), D(F0-co-72), D(11), D(72)); ctx.clip();
      for (let i=0;i<=3;i++){
        let fr = (T.bl-1)*2;
        if (i > T.ba) fr = (T.cg - (T.bc||0) < 100 && i <= T.ba + (T.bb||0)) ? (T.bl-1)*2+1 : 8;
        else if (T.ba===1 && Math.floor(T.cg/500)%2===0) fr = 9;
        fr = RB.clamp(fr,0,9);
        ctx.drawImage(xImg, D(cn+(cn>>1)+14 - fr*11 + 4), D(F0-co - i*12), D(xImg.width), D(xImg.height));
      }
      ctx.restore();
    }
    // 2a) быстрый режим: оранжевая иконка крана img20 + высота img15 (3525-3535)
    if (!modeCity){
      const qx = Math.max(2, cn - 9);
      const oimg = sprites[20];
      if (oimg) ctx.drawImage(oimg, D(qx), D(F0-co-50), D(oimg.width), D(oimg.height));
      const hImg15 = sprites[15];
      if (hImg15){
        let hx = qx + 23, hv = T.bs, d5 = 0;
        while (hv > 0 || d5 < 3){
          const d = hv % 10; hv = Math.floor(hv/10);
          ctx.save(); ctx.beginPath(); ctx.rect(D(hx-7), D(F0-co-50+37), D(7), D(hImg15.height)); ctx.clip();
          ctx.drawImage(hImg15, D(hx-7-d*7), D(F0-co-50+37), D(hImg15.width), D(hImg15.height));
          ctx.restore();
          hx -= 6; d5++;
        }
      }
    }
    // 2b) городской режим: человек (клип 11x19) + одометр населения img16 шаг 6 (3497-3503)
    if (T.bs > 0){
      const person = sprites[18];
      if (person){
        ctx.save(); ctx.beginPath(); ctx.rect(D(E0-cn-28-3-11), D(F0-co-2-19), D(11), D(19)); ctx.clip();
        ctx.drawImage(person, D(E0-cn-28-3-11), D(F0-co-2-19), D(person.width), D(person.height));
        ctx.restore();
      }
      const pImg = sprites[16];
      if (pImg){
        let px = E0 - cn, pv = Math.max(0, Math.round(T.dispPop)), d6 = 0;
        while (pv > 0 || d6 < 5){
          const d = pv % 10; pv = Math.floor(pv/10);
          ctx.save(); ctx.beginPath(); ctx.rect(D(px-7), D(F0-co-2-12), D(7), D(pImg.height)); ctx.clip();
          ctx.drawImage(pImg, D(px-7-d*7), D(F0-co-2-12), D(pImg.width), D(pImg.height));
          ctx.restore();
          px -= 6; d6++;
        }
      }
    }
    // 2c) индикатор высоты города: бейдж img14 + стопка-указатель (House.java:3505-3535)
    if (modeCity){
      const badge = sprites[14];
      if (badge){
        let n3 = T.bl - 1;
        if (T.bk === 1 && Math.floor(T.cg/500)%2 === 0) n3 = 4;
        ctx.save(); ctx.beginPath(); ctx.rect(D(cn-3), D(F0-co-21-3*T.bg), D(20), D(21)); ctx.clip();
        ctx.drawImage(badge, D(cn-3-n3*20), D(F0-co-21-3*T.bg), D(badge.width), D(badge.height));
        ctx.restore();
      }
      const stack = sprites[18];
      if (stack){
        const segs = Math.min(T.bs, T.bg - 1);
        for (let j=0;j<segs;j++){
          ctx.save(); ctx.beginPath(); ctx.rect(D(cn), D(F0-co-2-(j+1)*3), D(14), D(3)); ctx.clip();
          ctx.drawImage(stack, D(cn+2), D(F0-co-2-20-(j+1)*3-(T.bl-1)*3), D(stack.width), D(stack.height));
          ctx.restore();
        }
        ctx.save(); ctx.beginPath(); ctx.rect(D(cn-1), D(F0-co-2), D(14), D(2)); ctx.clip();
        ctx.drawImage(stack, D(cn+1), D(F0-co-2-29), D(stack.width), D(stack.height));
        ctx.restore();
        // рамка шкалы и тёмная незаполненная часть (House.java:3521-3535)
        const yTop = F0 - co - 2 - 3*(T.bg - 1), yBot = F0 - co - 2;
        ctx.fillStyle = RB.JC(4725760);
        ctx.fillRect(D(cn-1), D(yTop), Math.max(1, D(1)), D(yBot - yTop));
        ctx.fillRect(D(cn+14), D(yTop), Math.max(1, D(1)), D(yBot - yTop));
        ctx.fillStyle = RB.JC(16776960);
        ctx.fillRect(D(cn), D(yTop), Math.max(1, D(1)), D(yBot - yTop));
        ctx.fillRect(D(cn+13), D(yTop), Math.max(1, D(1)), D(yBot - yTop));
        const darkH = 3*(T.bg - T.bs - 1);
        if (darkH > 0){
          ctx.fillStyle = RB.JC(2301460);
          ctx.fillRect(D(cn+1), D(yTop), D(12), D(darkH));
        }
        if (T.cg - T.dD < 100 && T.bk !== 2){
          ctx.fillStyle = RB.JC(16776960);
          ctx.fillRect(D(cn+1), D(F0 - co - 2 - 3*T.bs), D(12), D(3));
        }
      }
    }
    // 3) комбо-бар сверху по центру (3561-3568): рамки чёрная+жёлтая, заливка жёлтая/белая
    if (T.bA > 0){
      const cx0 = E0/2 - E0/4 - 2, cw0 = E0/2 + 4;
      ctx.strokeStyle = '#6B1A00'; ctx.lineWidth = 1;
      ctx.strokeRect(D(cx0)-1.5, D(co)-1.5, D(cw0)+3, D(11));
      ctx.strokeStyle = '#FCFF00';
      ctx.strokeRect(D(cx0)-0.5, D(co)-0.5, D(cw0)+1, D(9));
      ctx.fillStyle = T.bA > 5850 ? '#FFFFFF' : '#FCFF00';
      ctx.fillRect(D(cx0), D(co+2), Math.max(0, D(T.bA*(E0/2)/6000)), D(4));
      // звезда img38 (4 кадра 22px) слева от бара
      const star = sprites[38];
      if (star){
        const fr = Math.floor(T.cg/80)%4;
        ctx.save(); ctx.beginPath(); ctx.rect(D(cx0-11), D(co-7), D(22), D(22)); ctx.clip();
        ctx.drawImage(star, D(cx0-11-fr*22), D(co-7), D(star.width), D(star.height));
        ctx.restore();
      }
      // «×» + цифры комбо справа от бара: img16 (House.java:3568-3582)
      if (T.bz > 1){
        const dImg = sprites[16];
        if (dImg){
          const xGlyphX = E0/2 + E0/4 + 5;
          ctx.save(); ctx.beginPath(); ctx.rect(D(xGlyphX), D(co-2), D(7), D(12)); ctx.clip();
          ctx.drawImage(dImg, D(xGlyphX-91), D(co-2), D(dImg.width), D(dImg.height));
          ctx.restore();
          const nd = T.bz > 9 ? 2 : 1;
          let dxx = E0/2 + E0/4 + 10 + 2 + nd*7, dval = T.bz, dd = 0;
          while (dval > 0 || dd < nd){
            const d = dval % 10; dval = Math.floor(dval/10);
            ctx.save(); ctx.beginPath(); ctx.rect(D(dxx-7), D(co-2), D(7), D(dImg.height)); ctx.clip();
            ctx.drawImage(dImg, D(dxx-7-d*7), D(co-2), D(dImg.width), D(dImg.height));
            ctx.restore();
            dxx -= 6; dd++;
          }
        }
      }
    } else if (T.bB !== 0 && T.bA > -2000 && Math.floor(-T.bA/100) % 2 === 0){
      // после завершения комбо: мигающие цифры bB с '+' (House.java:3585-3595)
      const dImg = sprites[16];
      if (dImg){
        let dxx = E0/2 + 14 + 1, dval = Math.abs(Math.floor(T.bB)), dd = 0;
        while (dval > 0 || dd < 3){
          const d = dval % 10; dval = Math.floor(dval/10);
          ctx.save(); ctx.beginPath(); ctx.rect(D(dxx-7), D(co), D(7), D(dImg.height)); ctx.clip();
          ctx.drawImage(dImg, D(dxx-7-d*7), D(co), D(dImg.width), D(dImg.height));
          ctx.restore();
          dxx -= 6; dd++;
        }
        ctx.save(); ctx.beginPath(); ctx.rect(D(dxx-7), D(co), D(7), D(dImg.height)); ctx.clip();
        ctx.drawImage(dImg, D(dxx-7-70), D(co), D(dImg.width), D(dImg.height));
        ctx.restore();
      }
    }
    // target rings around active/top blocks when combo active
    if (T.bA>0 && sprites[39]){
      const ring = sprites[39];
      const fw = ring.width/3, fh = ring.height;
      const drawRing = (wx,wy,phase)=>{
        const p = proj2(T, V, wx, wy);
        const sc = S*1.125*1.25;
        const fr = Math.floor(T.cg/100 + phase)%3;
        const dw = fw*sc, dh = fh*sc;
        ctx.imageSmoothingEnabled=false;
        ctx.globalAlpha = 0.9;
        ctx.drawImage(ring, fr*fw,0,fw,fh, Math.round(p.x-dw/2), Math.round(p.y-dh/2), Math.round(dw), Math.round(dh));
        ctx.globalAlpha = 1;
      };
      if (T.aw[0]===1 || T.aw[0]===2) drawRing(T.az[0], T.aA[0], 0);
      for (let i=T.by; i>Math.max(0, T.by - T.bz); i--){
        if (i>=0 && i<T.bi.length) drawRing(T.bi[i], T.bj[i], i);
      }
    }
    // popups
    for (const p of T.popups){
      const s = proj2(T, V, p.x, p.y);
      ctx.globalAlpha = Math.max(0, 1 - p.t/1200);
      RB.font.draw(ctx, p.text, s.x, s.y, {size:1.2*S, color:p.color, align:'center'});
      ctx.globalAlpha = 1;
    }
    // Экранная кнопка сброса блока (нужна на телефоне, где нет ПРОБЕЛА; на десктопе скрыта)
    if (!T.finished && RB.isTouch()){
      const bw = 120*S, bh = 34*S, bx = W/2 - bw/2, by = H - 46*S;
      const can = T.aw[0]===1 && T.bk!==2;
      ctx.fillStyle = can ? 'rgba(245,215,110,0.28)' : 'rgba(70,80,100,0.30)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = can ? '#ffe45c' : '#66758c'; ctx.lineWidth = 2*S;
      ctx.strokeRect(bx+S, by+S, bw-2*S, bh-2*S);
      RB.font.draw(ctx, RB.x('drop_btn'), W/2, by+9*S, {size:0.9*S, color: can?'#ffffff':'#9aa9bd', align:'center'});
      if (!app.dialog && !app.pause && !app.langMenu){
        app.addHotspot(bx, by, bw, bh, ()=>{ if (!tryDrop(T)) playSfx('error'); });
      }
    }
    ctx.restore();
  }

  // Read-only прогноз результата сброса ПРЯМО СЕЙЧАС: клонирует состояние и прогоняет
  // те же тики 25 мс (yCamera/pCrane/sStep/qSway/sway/F), не меняя исходную башню.
  // Возвращает {land, perfect, offset} или null, если сброс сейчас невозможен.
  function previewDrop(T, opts){
    if (!T || T.finished || T.paused || T.aw[0] !== 1 || T.bk === 2) return null;
    let C;
    try { C = JSON.parse(JSON.stringify(T)); } catch(e){ return null; }
    // opts.raw=true — прогноз без easy-снапа (для QA сравнения окна попадания).
    if (opts && opts.raw) C.easy = false;
    const oldBs = C.bs;
    simQuiet = true;
    try {
      doDrop(C, true);
      for (let step=0; step<160; step++){
        C.cg += 25;
        yCamera(C);
        pCrane(C, 25);
        sStep(C, 25);
        qSway(C, 25);
        sway(C);
        if (C.bA > 0){
          C.bA = C.bA - 25 - idiv((C.bz-1)*25, 6);
          if (C.bA <= 0) comboEnd(C);
        } else if (C.bA > -2000) C.bA -= 25;
        // Успешное приземление: F() ставит aE=cg и увеличивает bs; при этом aw может
        // стать 4 (обычный этаж), 6 (подъём крана к крыше при bs==bg-1) или bk=2 (крыша).
        if (C.aE === C.cg && C.bs > oldBs){
          let off = 0;
          if (oldBs > 0){
            const af = C.aF[((oldBs%20)+20)%20];
            off = (af === undefined) ? 9999 : af;
          }
          return {land:true, perfect: (oldBs === 0) || off === 0, offset: off, step, bsAfter:C.bs, bkAfter:C.bk, bqAfter:C.bq, awAfter:C.aw[0]};
        }
        if (C.aw[0] !== 2){
          return {land:false, perfect:false, offset:null, step, aw:C.aw[0], bk:C.bk};
        }
        if (C.finished) break;
      }
      return {land:false, perfect:false, offset:null, step:-1};
    } finally { simQuiet = false; }
  }

  RB.Tower = {
    defaults, init, saveState, loadState, step, tryDrop, camera, proj2, previewDrop,
    renderBackground, renderCrane2D, renderOverlay, glItems,
    get BE(){return BE;}, FOV, CAMZ, TARGETS, ROOF_MIN
  };
})();
