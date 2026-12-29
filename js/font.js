// Читаемый моноширинный шрифт для UI (рендерится браузером в полном разрешении),
// с сохранением пиксельной стилистики остальных элементов.
(function(){
  const RB = window.RB = window.RB || {};
  // Системные шрифты S60 из прошивки N95 (handoff_s60.md): Regular + SemiBold (weight 700),
  // метрики: upem 2048, ascent 1886, descent 348, lineExtent 1.09082 em
  const FONT_STACK = '"Nokia Hindi S60","NokiaHindiS60-Regular","DejaVu Sans Mono","Liberation Mono","Courier New",monospace';
  const FONT_STACK_BOLD = '"Nokia Hindi S60 SemiBold","NokiaHindiS60-SemiBold","Nokia Hindi S60","DejaVu Sans Mono","Courier New",monospace';
  // предзагрузка шрифтов до первого рендера
  try {
    ['assets/fonts/nohindisnr60.ttf','assets/fonts/nohindissb60.ttf'].forEach((u,i)=>{
      const f = new FontFace(i===0 ? 'Nokia Hindi S60' : 'Nokia Hindi S60 SemiBold', 'url('+u+')');
      document.fonts.add(f); f.load().catch(()=>{});
    });
  } catch(e){}
  const measCtx = document.createElement('canvas').getContext('2d');
  const cache = new Map();
  function pxFor(size, minPx){
    return Math.max(minPx || 8, (size || 1) * 10);
  }
  function fontStr(px, weight){
    // OS/2 weightClass: Regular 400, SemiBold 700 — bold-запрос уходит в SemiBold
    const bold = (weight === 'bold' || weight === '700' || weight === 700);
    return '400 ' + px + 'px ' + (bold ? FONT_STACK_BOLD : FONT_STACK);
  }
  function wrapLines(text, px, wrapW, weight){
    // Измеряем тем же начертанием, которым потом рисуем: иначе SemiBold
    // вылезает за расчётную ширину и текст обрезается по краям.
    const bold = weight !== 'regular';
    const key = String(text) + '|' + px + '|' + (wrapW ? Math.floor(wrapW) : 0) + '|' + (bold ? 'b' : 'r');
    let hit = cache.get(key);
    if (hit) return hit;
    measCtx.font = fontStr(px, bold ? 'bold' : 'regular');
    const lines = [];
    for (const para of String(text).split('\n')){
      if (!wrapW || measCtx.measureText(para).width <= wrapW){
        lines.push(para); continue;
      }
      const words = para.split(' ');
      let cur = '';
      const pushWord = (w)=>{
        const test = cur ? cur + ' ' + w : w;
        if (measCtx.measureText(test).width <= wrapW){ cur = test; return; }
        if (cur){ lines.push(cur); cur = ''; }
        // Длинное «слово» без пробелов (CJK-абзацы, длинные токены) режем по символам,
        // как это делает оригинальный Ui.wrapPages (hard-cut ветка tooLong).
        let part = '';
        for (const ch of Array.from(w)){
          if (part && measCtx.measureText(part + ch).width > wrapW){ lines.push(part); part = ch; }
          else part += ch;
        }
        cur = part;
      };
      for (let wi=0; wi<words.length; wi++) pushWord(words[wi]);
      if (cur) lines.push(cur);
    }
    // измерим максимальную ширину
    let maxW = 0;
    for (const ln of lines) maxW = Math.max(maxW, measCtx.measureText(ln).width);
    hit = { lines, w: maxW };
    cache.set(key, hit);
    if (cache.size > 900){ const first = cache.keys().next().value; cache.delete(first); }
    return hit;
  }
  const FONT = {
    pxFor,
    wrapText(text, size, wrapW, weight){
      return wrapLines(text, pxFor(size), wrapW, weight).lines;
    },
    measure(text, size, wrapW, weight){
      const px = pxFor(size);
      const info = wrapLines(text, px, wrapW, weight);
      const lineH = Math.max(1, Math.round(px * 1.28));
      return { w: Math.ceil(info.w), h: info.lines.length * lineH, lines: info.lines.length, lineH };
    },
    draw(ctx, text, x, y, opts){
      opts = opts || {};
      const size = opts.size || 1;
      const px = pxFor(size);
      const color = opts.color || '#ffffff';
      const align = opts.align || 'left';
      const wrapW = opts.wrapW || 0;
      const weight = opts.weight || 'bold';
      const info = wrapLines(text, px, wrapW, weight);
      const lineH = Math.max(1, Math.round(px * 1.28));
      const h = info.lines.length * lineH;
      let top = y;
      if (opts.valign === 'middle') top = y - h / 2;
      else if (opts.valign === 'bottom') top = y - h;
      const prevSmooth = ctx.imageSmoothingEnabled;
      const prevFont = ctx.font;
      const prevBaseline = ctx.textBaseline;
      const prevAlign = ctx.textAlign;
      const prevDir = ctx.direction;
      ctx.save();
      if (RB.isRTL) { try { ctx.direction = RB.isRTL() ? 'rtl' : 'ltr'; } catch(e){} }
      ctx.font = fontStr(px, weight);
      ctx.textBaseline = 'top';
      ctx.textAlign = align === 'center' ? 'center' : (align === 'right' ? 'right' : 'left');
      const ix = Math.round(x);
      for (let i=0;i<info.lines.length;i++){
        const ly = Math.round(top + i * lineH);
        if (opts.shadow){
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillText(info.lines[i], ix + Math.max(1, Math.round(px*0.08)), ly + Math.max(1, Math.round(px*0.08)));
        }
        if (opts.outline){
          ctx.strokeStyle = opts.outline === true ? 'rgba(0,0,0,0.85)' : opts.outline;
          ctx.lineWidth = Math.max(2, px * 0.16);
          ctx.lineJoin = 'round';
          ctx.strokeText(info.lines[i], ix, ly);
        }
        ctx.fillStyle = color;
        ctx.fillText(info.lines[i], ix, ly);
      }
      ctx.restore();
      ctx.imageSmoothingEnabled = prevSmooth;
      return { w: Math.ceil(info.w), h };
    }
  };
  RB.font = FONT;
})();
