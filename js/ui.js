// Отрисовка экранов и HUD (вынесено из game.js по ответственности)
(function(){
  const RB = window.RB = window.RB || {};
  const Screens = class {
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
      const btnH = 24*S, btnW = 68*S, bankW = 88*S;
      const backX = px + panelW - 14*S - btnW;
      const stopX = backX - 8*S - btnW;
      const bankX = stopX - 8*S - bankW;
      RB.font.draw(ctx, RB.x('ost_hint'), lx, by+4*S, {size:0.54*S, color:'#a9c3de', wrapW: bankX - lx - 8*S});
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
      g.addColorStop(0,'#63b4ec'); g.addColorStop(0.55,'#a9d8f5'); g.addColorStop(1,'#d9effb');
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      const sp=this.assets.sprites;
      // облака и высотные объекты — как в оригинальном меню (спрайты 42..70)
      const deco=[46,69,70,48,51,52,45,49,44];
      for (let i=0;i<10;i++){
        const img=sp[deco[i%deco.length]];
        if (!img) continue;
        const sc=S*(0.55+(i%3)*0.18);
        const speed=(6+i*1.5)*(i%2?1:-1);
        const x=((t*speed + i*173)%(W+240*S)+ (W+240*S))%(W+240*S) - 120*S;
        const y=(H*0.10) + (i*47)%Math.max(1,Math.floor(H*0.62));
        ctx.globalAlpha=0.72;
        ctx.imageSmoothingEnabled=false;
        const dw=Math.round(img.width*sc), dh=Math.round(img.height*sc);
        // отражение по горизонтали для «парящих» объектов
        if (i%4===2){ ctx.save(); ctx.translate(Math.round(x+dw), Math.round(y)); ctx.scale(-1,1); ctx.drawImage(img,0,0,dw,dh); ctx.restore(); }
        else ctx.drawImage(img, Math.round(x), Math.round(y), dw, dh);
      }
      ctx.globalAlpha=1;
    }
    drawMenu(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      this.drawMenuBackground(ctx,V);
      const wide = W > H*1.15;
      const sp=this.assets.sprites;
      const items = this.menuItems();
      if (this.menuSel >= items.length) this.menuSel = 0;
      let rowH = 37*S;
      // при сохранённых городе и быстрой игре пунктов 7 — ужимаем строки, чтобы панель
      // не наезжала на кнопки настроек и softkey-полосу
      const maxPanelH = H - (W > H*1.15 ? 70*S : 44*S);
      if (items.length*rowH + 76*S > maxPanelH) rowH = Math.max(24*S, Math.floor((maxPanelH - 76*S) / items.length));
      const panelH = items.length*rowH + 76*S;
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
        const titleH = Math.round(titleSize*10*1.28); // RB.font рисует px = size*10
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
      RB.font.draw(ctx, 'CITY BLOXX', wide ? logoX+logoW/2 : W/2, titleY, {size: titleSize, color:'#a5221b', align:'center', shadow:true});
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
      // settings buttons (порядок первых четырёх сохранён для совместимости QA/привычного UI;
      // лёгкий режим — пятая явная кнопка с состоянием вкл/выкл)
      const sy = panelY + panelH - 48*S;
      const btnH = 28*S, btnGap = 5*S;
      const btnW = (panelW - 24*S - 4*btnGap)/5;
      const sets = RB.audio.constructor.SOUND_SETS;
      const bankName = s => s.charAt(0).toUpperCase() + s.slice(1);
      const langCode = RB.getLocale().split('-')[0].toUpperCase();
      const easyOn = !!this.save.settings.easy;
      const labels = [ RB.x('language_short') + ': ' + langCode, RB.audio.enabled?RB.x('sound_on_short'):RB.x('sound_off_short'), RB.x('bank') + ': ' + bankName(RB.audio.soundSet), RB.x('fullscreen_short'), RB.x('easy_short') + ': ' + (easyOn?RB.x('on'):RB.x('off')) ];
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
        ()=>this.toggleFullscreen(),
        ()=>this.toggleEasy()
      ];
      for (let i=0;i<5;i++){
        const bx = panelX + 12*S + i*(btnW+btnGap);
        ctx.fillStyle = i===4 && easyOn ? 'rgba(90,72,20,0.92)' : 'rgba(20,48,86,0.9)';
        ctx.fillRect(bx, sy, btnW, btnH);
        ctx.strokeStyle = i===4 && easyOn ? '#ffe45c' : '#7fb6e6'; ctx.lineWidth = (i===4 && easyOn)?2*S:1*S; ctx.strokeRect(bx+0.5, sy+0.5, btnW-1, btnH-1);
        if (this.menuSetSel === i){
          ctx.strokeStyle='#ffe97a'; ctx.lineWidth=2*S;
          ctx.strokeRect(bx-1.5, sy-1.5, btnW+3, btnH+3);
        }
        RB.font.draw(ctx, labels[i], bx+btnW/2, sy+7*S, {size:0.46*S, color:i===4&&easyOn?'#fff2a8':'#dff0ff', align:'center', wrapW:btnW-2*S});
        this.addHotspot(bx, sy, btnW, btnH, actions[i]);
      }
      this._menuSetActions = actions;
      RB.font.draw(ctx, RB.x('credits'), W/2, H-30*S, {size:0.6*S, color:'rgba(23,50,94,0.8)', align:'center', wrapW:W-20*S});
      // классическая softkey-полоса (оригинал: Select / Exit)
      ctx.fillStyle='#000000'; ctx.fillRect(0, H-22*S, W, 22*S);
      RB.font.draw(ctx, RB.x('select'), 12*S, H-18*S, {size:0.78*S, color:'#ffffff'});
      RB.font.draw(ctx, RB.x('exit'), W-12*S, H-18*S, {size:0.78*S, color:'#ffffff', align:'right'});
      this.addHotspot(0, H-22*S, W*0.5, 22*S, ()=>{ const it=items[this.menuSel]; if (it && it.action){ RB.audio.sfx('click'); it.action(); } });
      this.addHotspot(W*0.5, H-22*S, W*0.5, 22*S, ()=>{ RB.audio.sfx('click'); this.exitGame(); });
    }
    exitGame(){
      this.persist();
      try { window.close(); } catch(e){}
      setTimeout(()=>{
        if (!window.closed && this.screen === 'menu' && !this.dialog){
          this.showDialog(RB.x('exit_msg'), null, [{label:RB.x('ok')}]);
        }
      }, 60);
    }
    drawScores(ctx, V){
      const W=V.w,H=V.h,S=RB.uiScale(V);
      this.drawMenuBackground(ctx,V);
      ctx.fillStyle='rgba(8,20,40,0.35)'; ctx.fillRect(0,0,W,H);
      const pw=Math.min(W-32*S, 560*S), ph=H-70*S, px=(W-pw)/2, py=28*S;
      this.panel(ctx, px,py,pw,ph,{bg:'rgba(13,30,54,0.92)'});
      RB.font.draw(ctx, RB.t(151), px+pw/2, py+14*S, {size:1.4*S, color:'#ffe45c', align:'center'});
      const wide = W > H * 1.05;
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
          const easyTag = r.easy ? ' ['+RB.x('easy_short')+']' : '';
          RB.font.draw(ctx, (i+1)+'. '+(r.name||'-')+easyTag, x+14*S, yy, {size:0.78*S, color:'#fff', wrapW:w-112*S});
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
        RB.t(3,[RB.keyName()]), '', RB.t(2,[RB.keyName()])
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
      if (m.list.length > viewRows){
        const last = Math.min(m.list.length, m.scroll + viewRows);
        RB.font.draw(ctx, (m.scroll+1)+'–'+last+' / '+m.list.length, px+pw-14*S, py+15*S, {size:0.6*S, color:'#a9c3de', align:'right'});
      }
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
      const bw=110*S, bh=26*S, by=py+ph-bh-12*S;
      let bx=W/2-bw/2;
      // Кнопки листания списка (важно для тач-устройств: колеса мыши там нет).
      // Вся группа ▲ ▼ Закрыть центрируется в панели — без наложений на узких экранах.
      if (m.list.length > viewRows){
        const sbw=44*S, gapS=8*S;
        const totalW=sbw*2+gapS*2+bw;
        const sx=px+(pw-totalW)/2;
        const upX=sx, dnX=sx+sbw+gapS;
        bx=sx+2*(sbw+gapS);
        const page=dir=>{
          const mm=this.langMenu; if(!mm) return;
          mm.sel=RB.clamp(mm.sel+dir*viewRows,0,mm.list.length-1);
          this.ensureLangVisible();
          RB.audio.sfx('move');
        };
        const drawPage=(x,label,dir)=>{
          ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(x,by,sbw,bh);
          ctx.strokeStyle='#7fb6e6'; ctx.lineWidth=1.5*S; ctx.strokeRect(x+S/2,by+S/2,sbw-S,bh-S);
          RB.font.draw(ctx, label, x+sbw/2, by+4*S, {size:0.95*S, color:'#dff0ff', align:'center'});
          this.addModalHotspot(x,by,sbw,bh, ()=>page(dir));
        };
        drawPage(upX,'▲',-1);
        drawPage(dnX,'▼',1);
      }
      ctx.fillStyle='rgba(20,48,86,0.95)'; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle='#7fb6e6'; ctx.lineWidth=2*S; ctx.strokeRect(bx+S,by+S,bw-2*S,bh-2*S);
      RB.font.draw(ctx, RB.x('close'), bx+bw/2, by+6*S, {size:0.82*S, color:'#fff', align:'center'});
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
      const img = d.image;
      const imgW = img ? Math.min(90*S, img.width*S*1.4) : 0;
      const textWrapW = pw - 36*S - imgW;
      const size = 0.92*S;
      const m = RB.font.measure(d.text, size, textWrapW);
      const maxTextH = Math.max(80*S, H*0.56);
      const textH = Math.min(m.h, maxTextH);
      const imgH = img ? Math.min(H*0.34, img.height*(imgW/img.width)) : 0;
      const contentH = Math.max(textH, imgH);
      const single = d.buttons.length === 1;
      const footerH = single ? 42*S : 34*S + 20*S;
      const ph = Math.min(H-40*S, contentH + footerH + 26*S + 12*KS);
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
      d.maxScroll = maxScroll;
      d.pageH = textH * 0.8;
      d.scroll = RB.clamp(d.scroll||0, 0, maxScroll);
      ctx.save(); ctx.beginPath(); ctx.rect(tx, viewY, textWrapW, textH); ctx.clip();
      RB.font.draw(ctx, d.text, img ? tx : tx + textWrapW/2, viewY - d.scroll, {size, color:'#000000', wrapW:textWrapW, align: img ? 'left' : 'center'});
      ctx.restore();
      if (maxScroll > 12*S){
        d.scroll > 4*S && RB.font.draw(ctx, '▲', px+pw/2, pyS+8*S, {size:0.7*S, color:'#915555', align:'center'});
        RB.font.draw(ctx, '▼', px+pw/2, viewY+textH-4*S, {size:0.7*S, color:'#915555', align:'center'});
      }
      if (single){
        // Современная кнопка OK/Далее вместо классического бейджа-«5»: понятна с первого
        // взгляда, работает по клику/тапу и с клавиатуры (Enter/Space).
        const more = maxScroll > 4*S && (d.scroll||0) < maxScroll - 4*S;
        const label = more ? RB.x('next') : d.buttons[0].label || RB.x('ok');
        const bbw = Math.min(132*S, pw - 44*S), bbh = 30*S;
        const bx = px + (pw - bbw)/2, by = pyS + ph - bbh - 10*S;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, bbw, bbh);
        ctx.strokeStyle = '#140C0C'; ctx.lineWidth = 1.5*S;
        ctx.strokeRect(bx + 0.5*S, by + 0.5*S, bbw - S, bbh - S);
        RB.font.draw(ctx, label, bx + bbw/2, by + 8*S, {size:0.88*S, color:'#000000', align:'center', wrapW:bbw - 10*S});
        this.addModalHotspot(bx, by, bbw, bbh, ()=>{
          RB.audio.sfx('click');
          if (!this.dialogAdvance(d)) this.closeDialog(0);
        });
      } else {
        // кнопки выбора: белые с чёрным текстом, выбранная — оранжевая рамка #F83600
        const n=d.buttons.length;
        const btnH=34*S;
        const bw=Math.min(140*S, (pw-40*S - (n-1)*10*S)/n);
        const totalW = n*bw + (n-1)*10*S;
        const bx0 = px + (pw-totalW)/2;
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
        // Кнопка паузы: на широких экранах — справа, вплотную к блоку счётчиков сравнения
        // (иконка+два поля), ровно по центру их высоты; на узком портрете места в баре нет —
        // аккуратно в правом углу белой нижней строки.
        const K=Math.min((H/S)/320, W/(240*S)), KS=K*S, E0=W/KS;
        const countersLeft = (E0 - 60) * KS; // левый край группы compare-счётчиков (классические 60 ед.)
        const gap = countersLeft - 167 * KS;  // от конца цифр населения (классические 167 ед.)
        let inBar = gap > bw + 16*S;
        var bx, by;
        if (inBar){
          bx = countersLeft - bw - 8*S;
          by = Math.max(2*S, 20.5*KS - bh/2); // центр compare-боксов y=8..33 (центр 20.5)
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

  };
  for (const k of Object.getOwnPropertyNames(Screens.prototype)){
    if (k !== 'constructor') RB.App.prototype[k] = Screens.prototype[k];
  }
})();
