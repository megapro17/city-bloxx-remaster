// City Bloxx Remaster — данные, локализация, константы
(function(){
  const ID2IDX = {
    0:30, 2:1, 3:0, 4:43, 5:39, 6:37, 7:31, 8:32, 9:44, 10:38, 15:41, 17:40,
    19:36, 22:34, 34:23, 35:24, 36:4, 37:5, 38:7, 39:19, 40:18, 41:8, 42:9, 43:67,
    44:68, 45:69, 46:6, 47:14, 48:15, 49:16, 50:17, 51:20, 52:13, 53:66, 54:3,
    55:21, 56:70, 57:22, 58:10, 59:11, 60:12, 62:54, 63:55, 64:50, 65:51, 66:52,
    67:59, 68:60, 69:58, 70:56, 71:71, 72:72, 73:73, 74:74, 75:75, 76:76, 77:77,
    78:78, 79:79, 80:45, 81:28, 82:65, 83:91, 84:85, 85:87, 86:89, 87:92, 88:86,
    89:88, 90:90, 91:64, 92:63, 93:83, 94:81, 95:80, 96:82, 98:25, 99:53, 100:61,
    101:57, 102:62, 118:2, 146:84, 150:33, 151:35, 152:93, 153:42, 154:46, 155:47,
    156:48, 157:49, 158:27, 159:26, 160:29
  };
  const EXTRA = {
    ru: {
      settings:'Настройки', sound_on:'Звук: вкл', sound_off:'Звук: выкл', lang_ru:'Язык: RU', lang_en:'Язык: EN',
      fullscreen:'Во весь экран', newCity:'Новая игра (город)', newQuick:'Новая игра (быстрая)',
      resume:'Продолжить', toMenu:'В главное меню', pause:'Пауза', controls:'Управление',
      ctrl_move:'Стрелки / WASD — движение', ctrl_drop:'Пробел / Enter — сбросить блок',
      ctrl_place:'Пробел / Enter — поставить башню', ctrl_menu:'Esc / M — меню',
      ctrl_click:'Мышь и касание тоже работают', ctrl_touch:'На телефоне: касание по экрану и кнопки на экране',
      touch_drop_hint:'Тапните по свободному месту на экране, чтобы бросить этаж. Допустимо промахов: %U, после этого строительство будет прекращено. Чем лучше построите, тем больше жителей.',
      touch_select_hint:'Выберите тип башни на карточках сверху и нажмите кнопку «Строить».', touch_place_hint:'Нажмите «Поставить»', touch_demolish_hint:'Нажмите «Снести», чтобы убрать башню', touch_place_tutorial:'Выберите клетку и нажмите «Поставить». Старые башни можно заменить, а ненужную — снести.',
      city_title:'Постройка города', quick_title:'Быстрая стройка',
      build:'Строить', place:'Поставить', cannot_place:'Сюда нельзя ставить', demolish:'Снести',
      discard:'Убрать новую башню в зону сноса', back:'Назад', close:'Закрыть', next:'Далее', ok:'ОК',
      goal_pop:'Цель: %U жителей', next_milestone:'Следующая веха: %U', unlocked:'Открыто',
      locked:'Закрыто', requires:'Требуется соседство', select_tower:'Выберите тип башни',
      height:'Высота', pop:'Население', attempts:'Попытки', combo:'Комбо', target:'Цель',
      select:'Выбрать', exit:'Выход',
      score:'Счёт', new_record:'Новый рекорд!', enter_name:'Введите имя', save:'Сохранить',
      no_scores:'Рекордов пока нет', hof_city:'Лучшие города', hof_quick:'Быстрая стройка',
      city_full:'Все 25 секторов заняты!', milestone_done:'Достигнут финальный уровень!',
      continue_city:'Продолжить постройку города', continue_quick:'Продолжить быструю игру',
      restart:'Начать заново', confirm:'Подтвердить', cancel:'Отмена', yes:'Да', no:'Нет',
      loading:'Загрузка...', click_to_start:'Нажмите, чтобы начать', trophy_roof:'Призовая крыша',
      normal_roof:'Крыша', no_roof:'Без крыши', roof_bonus:'Бонус крыши', retries:'Попытки',
      dropped:'Блок сброшен', perfect:'Идеально!', combo_end:'Комбо завершено',
      language:'Язык', language_short:'Язык', sound:'Звук', sound_on_short:'Звук +', sound_off_short:'Звук −',
      fullscreen_short:'Экран', bank:'Банк', music:'Музыка', credits:'Ремастер на основе оригинальной логики City Bloxx (Nokia/DChoc, 2007)',
      easy:'Лёгкий режим', easy_short:'Лёгкий', easy_badge:'EASY', on:'вкл', off:'выкл',
      exit_title:'Выход', exit_msg:'Игра сохранена. Можно закрыть вкладку.',
      ost_test:'OST Test / Тест музыки', ost_sub:'Sound Test', ost_title:'SOUND TEST', ost_music:'MUSIC', ost_sfx:'SFX',
      ost_now:'Сейчас играет', ost_play:'PLAY', ost_stop:'STOP', ost_hint:'↑↓ выбор · ←→ колонка · Enter играть · Esc назад',
      ost_stopped:'— остановлено —',
      t80:'Титульный экран', t81:'Стройка башни', t82:'Город', t83:'Фанфара: провал', t84:'Фанфара: успех',
      t85:'Фанфара: приз', t86:'Nokia Feedback', t87:'Nokia Milestone', t88:'Nokia Explosion',
      s0:'Сброс блока', s1:'Приземление', s2:'Идеально!', s3:'Комбо', s4:'Ошибка', s5:'Постройка', s6:'Снос',
      controls_title:'Управление и советы', city_help:'Цель — построить Мегаполис. Стройте башни, ставьте их на карту 5×5 и повышайте население. Типы башен открываются по мере роста города. Красные башни ставятся рядом с синими, зелёные — рядом с синими и красными, жёлтые — рядом с синими, красными и зелёными.',
      quick_help:'Стройте как можно более высокую и устойчивую башню. За идеальное попадание заполняется шкала комбо. Каждый блок во время комбо добавляет бонусные очки. Даётся 3 промаха.'
    },
    en: {
      settings:'Settings', sound_on:'Sound: on', sound_off:'Sound: off', lang_ru:'Language: RU', lang_en:'Language: EN',
      fullscreen:'Fullscreen', newCity:'New game (city)', newQuick:'New game (quick)',
      resume:'Resume', toMenu:'Main menu', pause:'Paused', controls:'Controls',
      ctrl_move:'Arrows / WASD — move', ctrl_drop:'Space / Enter — drop block',
      ctrl_place:'Space / Enter — place tower', ctrl_menu:'Esc / M — menu',
      ctrl_click:'Mouse and touch also work', ctrl_touch:'On phone: tap the screen and use on-screen buttons',
      touch_drop_hint:'Tap an empty area of the screen to release the apartment block. You are allowed %U misses before the construction is canceled. The better you build, the more people will come.',
      touch_select_hint:'Pick a tower type from the cards above and press Build.', touch_place_hint:'Press Place', touch_demolish_hint:'Press Demolish to remove the tower', touch_place_tutorial:'Pick a tile and press Place. Old towers can be replaced; unwanted ones can be demolished.',
      city_title:'Build city', quick_title:'Quick game',
      build:'Build', place:'Place', cannot_place:'Cannot place here', demolish:'Demolish',
      discard:'Discard the new tower in the demolition lot', back:'Back', close:'Close', next:'Next', ok:'OK',
      goal_pop:'Goal: %U citizens', next_milestone:'Next milestone: %U', unlocked:'Unlocked',
      locked:'Locked', requires:'Required neighbors', select_tower:'Select tower type',
      height:'Height', pop:'Population', attempts:'Retries', combo:'Combo', target:'Target',
      select:'Select', exit:'Exit',
      score:'Score', new_record:'New record!', enter_name:'Enter name', save:'Save',
      no_scores:'No scores yet', hof_city:'Best cities', hof_quick:'Quick game',
      city_full:'All 25 sectors are occupied!', milestone_done:'Final level reached!',
      continue_city:'Continue Build city', continue_quick:'Continue Quick game',
      restart:'Restart', confirm:'Confirm', cancel:'Cancel', yes:'Yes', no:'No',
      loading:'Loading...', click_to_start:'Click to start', trophy_roof:'Trophy roof',
      normal_roof:'Roof', no_roof:'No roof', roof_bonus:'Roof bonus', retries:'Retries',
      dropped:'Block dropped', perfect:'Perfect!', combo_end:'Combo finished',
      language:'Language', language_short:'Lang', sound:'Sound', sound_on_short:'Sound +', sound_off_short:'Sound −',
      fullscreen_short:'Screen', bank:'Bank', music:'Music', credits:'Remaster based on original City Bloxx logic (Nokia/DChoc, 2007)',
      easy:'Easy mode', easy_short:'Easy', easy_badge:'EASY', on:'on', off:'off',
      exit_title:'Exit', exit_msg:'Game saved. You can close this tab.',
      ost_test:'Sound Test / OST', ost_sub:'Sound Test', ost_title:'SOUND TEST', ost_music:'MUSIC', ost_sfx:'SFX',
      ost_now:'NOW PLAYING', ost_play:'PLAY', ost_stop:'STOP', ost_hint:'↑↓ select · ←→ column · Enter play · Esc back',
      ost_stopped:'— stopped —',
      t80:'Title screen', t81:'Tower build', t82:'City', t83:'Fanfare: bad', t84:'Fanfare: mediocre',
      t85:'Fanfare: good', t86:'Nokia Feedback', t87:'Nokia Milestone', t88:'Nokia Explosion',
      s0:'Block drop', s1:'Landing', s2:'Perfect!', s3:'Combo', s4:'Error', s5:'Place tower', s6:'Demolish',
      controls_title:'Controls & tips', city_help:'Your goal is to create a Megalopolis. Build towers, place them on the 5×5 city map and grow the population. Tower types unlock as the city grows. Red towers need a blue neighbor; green need blue and red; yellow needs blue, red and green.',
      quick_help:'Build the highest and most stable tower possible. Perfect drops refill the combo meter. Every block placed during an active combo adds combo score. You have 3 misses.'
    }
  };
  const BUILD = [
    {id:1, color:'#4371d7', dark:'#0b2d8e', pop:'#3cc8ff', names:[83], plural:[87], req:99, target:10},
    {id:2, color:'#e11a08', dark:'#841111', pop:'#ff6946', names:[84], plural:[88], req:100, target:20},
    {id:3, color:'#11af0c', dark:'#045c00', pop:'#37ff37', names:[85], plural:[89], req:101, target:30},
    {id:4, color:'#da9f00', dark:'#503800', pop:'#f0ff00', names:[86], plural:[90], req:102, target:40}
  ];
  const THRESH = [0,75,150,250,400,600,800,1000,1400,1800,2200,3000,4000,5000,6500,8000,9500,11500,14000,17000,19000];
  const AI = [0,3,6,10];       // unlock building types
  const AJ = [8,12,14,16];     // unlock trophy roofs
  const AL = [0,1,4,7,9,11,13,15,18,20]; // city size levels
  const TARGETS = [10,20,30,40];
  const CHEAT = '626428826';

  const RB = window.RB = window.RB || {};
  RB.ID2IDX = ID2IDX; RB.EXTRA = EXTRA; RB.BUILD = BUILD; RB.THRESH = THRESH;
  RB.AI = AI; RB.AJ = AJ; RB.AL = AL; RB.TARGETS = TARGETS; RB.CHEAT = CHEAT;
  const LOCALE_NAMES = {
    'ru-RU':'Русский', 'en-US':'English (US)', 'ar':'العربية', 'af-ZA':'Afrikaans', 'am-ET':'አማርኛ',
    'as-IN':'অসমীয়া', 'az-AZ':'Azərbaycanca', 'be':'Беларуская', 'bg-BG':'Български', 'bn':'বাংলা',
    'bn-BD':'বাংলা (বাংলাদেশ)', 'bs-BA':'Bosanski', 'ca':'Català', 'cs-CZ':'Čeština', 'da-DK':'Dansk',
    'de':'Deutsch', 'el-GR':'Ελληνικά', 'es-ES':'Español (ES)', 'es-US':'Español (US)', 'et-EE':'Eesti',
    'eu':'Euskara', 'fa':'فارسی', 'fi-FI':'Suomi', 'fr':'Français', 'fr-CA':'Français (CA)',
    'gl':'Galego', 'gu-IN':'ગુજરાતી', 'ha':'Hausa', 'he-IL':'עברית', 'hi-IN':'हिन्दी', 'hr-HR':'Hrvatski',
    'hu-HU':'Magyar', 'hy':'Հայերեն', 'id-ID':'Bahasa Indonesia', 'ig-NG':'Igbo', 'is-IS':'Íslenska',
    'it':'Italiano', 'ka-GE':'ქართული', 'kk-KZ':'Қазақша', 'km-KH':'ភាសាខ្មែរ', 'kn-IN':'ಕನ್ನಡ',
    'ks-IN':'کٲشُر', 'ky-KG':'Кыргызча', 'ln':'Lingála', 'lt-LT':'Lietuvių', 'lv-LV':'Latviešu',
    'mk-MK':'Македонски', 'ml-IN':'മലയാളം', 'mn-MN':'Монгол', 'mr-IN':'मराठी', 'ms-MY':'Bahasa Melayu',
    'nl-NL':'Nederlands', 'no-NO':'Norsk', 'or-IN':'ଓଡ଼ିଆ', 'pa':'ਪੰਜਾਬੀ', 'pl-PL':'Polski',
    'ps':'پښتو', 'pt-BR':'Português (BR)', 'pt-PT':'Português (PT)', 'ro-RO':'Română', 'si-LK':'සිංහල',
    'sk-SK':'Slovenčina', 'sl-SI':'Slovenščina', 'sq':'Shqip', 'sr-YU':'Srpski', 'st':'Sesotho',
    'sv':'Svenska', 'sw':'Kiswahili', 'ta':'தமிழ்', 'te-IN':'తెలుగు', 'tg-TJ':'Тоҷикӣ', 'th-TH':'ไทย',
    'tk':'Türkmençe', 'tl-PH':'Filipino', 'tr-TR':'Türkçe', 'uk-UA':'Українська', 'ur':'اردو',
    'uz-UZ':'Oʻzbekcha', 'vi-VN':'Tiếng Việt', 'xh':'isiXhosa', 'xx':'Default', 'yo':'Yorùbá',
    'zh-CN':'简体中文', 'zh-HK':'繁體中文 (HK)', 'zh-TW':'繁體中文 (TW)', 'zu':'isiZulu'
  };
  RB.LOCALE_NAMES = LOCALE_NAMES;
  const RTL = {'ar':1,'he-IL':1,'fa':1,'ur':1,'ps':1,'ks-IN':1};
  let locale = 'ru-RU';
  let baseLang = 'ru';
  function normalizeLocale(l){
    if (!l) return 'ru-RU';
    if (l === 'ru') return 'ru-RU';
    if (l === 'en') return 'en-US';
    if (window.LANG && window.LANG[l]) return l;
    return 'ru-RU';
  }
  RB.setLang = function(l){
    locale = normalizeLocale(l);
    baseLang = locale.indexOf('ru') === 0 ? 'ru' : 'en';
  };
  RB.getLang = function(){ return baseLang; };
  RB.getLocale = function(){ return locale; };
  RB.isRTL = function(){ return !!RTL[locale]; };
  RB.locales = function(){
    const codes = Object.keys(window.LANG || {});
    const first = ['ru-RU','en-US'].filter(c=>codes.includes(c));
    const rest = codes.filter(c=>!first.includes(c)).sort((a,b)=>(LOCALE_NAMES[a]||a).localeCompare(LOCALE_NAMES[b]||b));
    return first.concat(rest).map(code=>({code, name:LOCALE_NAMES[code]||code}));
  };
  RB.keyName = function(){ return baseLang === 'en' ? 'SPACE' : 'ПРОБЕЛ'; };
  RB.isTouch = function(){ try { return (navigator.maxTouchPoints||0) > 0 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch(e){ return false; } };
  RB.t = function(id, args){
    const idx = ID2IDX[id];
    let s;
    const cur = window.LANG && window.LANG[locale];
    const fb = window.LANG && (window.LANG['en-US'] || window.LANG['ru-RU']);
    if (idx !== undefined && cur && cur[idx] !== undefined) s = cur[idx];
    else if (idx !== undefined && fb && fb[idx] !== undefined) s = fb[idx];
    else s = '?';
    if (args !== undefined && args !== null){
      const a = Array.isArray(args) ? args : [args];
      if (a.length === 1) s = s.split('%U').join(String(a[0]));
      else for (let i=0;i<a.length;i++) s = s.split('%'+i+'U').join(String(a[i]));
    }
    return s;
  };
  RB.x = function(key, args){
    let s = (EXTRA[baseLang] && EXTRA[baseLang][key]) || EXTRA.en[key] || EXTRA.ru[key] || key;
    if (args !== undefined){
      const a = Array.isArray(args) ? args : [args];
      for (let i=0;i<a.length;i++) s = s.split('%U').join(String(a[i])).split('%'+i+'U').join(String(a[i]));
    }
    return s;
  };
  RB.clamp = (v,a,b)=> v<a?a:(v>b?b:v);
  RB.uiScale = function(V){ return Math.max(0.4, Math.min(V.w, V.h) / 360); };
  RB.lerpHex = (h1,h2,t)=>{
    const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
    const a=p(h1),b=p(h2);
    return 'rgb('+Math.round(a[0]+(b[0]-a[0])*t)+','+Math.round(a[1]+(b[1]-a[1])*t)+','+Math.round(a[2]+(b[2]-a[2])*t)+')';
  };
  // ===== Классический HUD города — порт k.a(Graphics) (k.java:685-800) =====
  RB.JC = v => '#' + ((v & 0xFFFFFF) >>> 0).toString(16).padStart(6, '0');
  RB.BAR_B = [-8556946, -1318431, -3351282, -5399421, -11456464, -14475756, -14475756, -14475756, -14475756, -14475756, -14475756, -14475756, -14475756, -14475756, -11456464, -1318431, -8556946, -15463412];
  RB.CMP_C = [-12357161, -2024952, -15618292, -2449664, -16044658, -8122095, -16491520, -11520000];
  // Отрисовка строки спрайт-цифрами (k.java:1101): справа налево, глиф = charCode-48
  RB.drawClassicDigits = function(ctx, img, str, x, y, cw, step, minDigits, hide){
    if (!img) return;
    const h = img.height;
    const len = Math.max(str.length, minDigits || 0);
    let n7 = str.length - 1 - (hide || 0);
    for (let i = (hide || 0); i < len; i++){
      const d = n7 >= 0 ? (str.charCodeAt(n7) - 48) : 0;
      ctx.save();
      ctx.beginPath(); ctx.rect(x - i*step - cw, y, cw, h); ctx.clip();
      ctx.drawImage(img, x - i*step - cw - d*cw, y);
      ctx.restore();
      n7--;
    }
  };
  // Сколько старших разрядов изменилось (k.java:604-627): 5..1, 0 если равно
  RB.blinkT = function(g, aw){
    if (g === aw) return 0;
    if (Math.floor(g/10000) !== Math.floor(aw/10000)) return 5;
    if (Math.floor(g/1000) !== Math.floor(aw/1000)) return 4;
    if (Math.floor(g/100) !== Math.floor(aw/100)) return 3;
    if (Math.floor(g/10) !== Math.floor(aw/10)) return 2;
    return 1;
  };
  // st: {x0, h, pop, u, blink:{t,s,ap,red}|null, thresh, sprites, placing, W, X, oldLevel, oldPop, f}
  RB.drawClassicCityBar = function(ctx, W, S, st){
    const sp = st.sprites, V = st.thresh;
    const KS = (st.K || 1) * S;
    const E = Math.max(60, Math.floor((W - (st.x0||0)) / KS));
    ctx.save();
    ctx.translate(Math.round(st.x0 || 0), 0);
    ctx.scale(KS, KS);
    ctx.imageSmoothingEnabled = false;
    // 1) фон: бежевый бар y2..41 + тёмная зона y42..55 (18 строк палитры B)
    const B = RB.BAR_B;
    let n = 0;
    for (let j = 0; j < 18; j++){
      ctx.fillStyle = RB.JC(B[j]);
      if (j === 2) ctx.fillRect(3, n, 56, 40);
      else if (j === 3){ ctx.fillRect(59, n, E - 6 - 56, 40); n += 40; }
      else { ctx.fillRect(3, n, E - 6, 1); n++; }
    }
    // 2) прогресс следующего milestone: оранж+красный, ширина от g+u (u затухает 3с)
    const gU = st.pop + (st.u || 0);
    let wBar = E - 6;
    if (st.h < V.length - 1){
      let hh = st.h;
      while (hh < V.length - 2 && gU > V[hh + 1]) hh++;
      wBar = Math.floor((gU - V[hh]) * (E - 6) / Math.max(1, V[hh + 1] - V[hh]));
    }
    ctx.fillStyle = RB.JC(-89856);  ctx.fillRect(3, 43, Math.max(0, wBar), 6);
    ctx.fillStyle = RB.JC(-130816); ctx.fillRect(3, 49, Math.max(0, wBar), 3);
    // 3) края-«градусники» img_21 по 3px с краёв экрана
    const L = sp[21];
    if (L){
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 3, L.height); ctx.clip();
      ctx.drawImage(L, 0, 0); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(E - 3, 0, 3, L.height); ctx.clip();
      ctx.drawImage(L, E - 6, 0); ctx.restore();
    }
    // 4) левый блок: иконка башни (img_22 кадр 3 зелёная при h==0 / кадр 0 золотая)
    const M = sp[22];
    let n4 = 0, color = -15922164;
    if (st.h === 0){ n4 = -42; color = -4602071; }
    if (M){
      ctx.save(); ctx.beginPath(); ctx.rect(8, 12, 14, M.height); ctx.clip();
      ctx.drawImage(M, 8 + n4, 12); ctx.restore();
    }
    ctx.fillStyle = RB.JC(-5858534); ctx.fillRect(24, 16, 30, 1);
    ctx.fillStyle = RB.JC(color);    ctx.fillRect(24, 17, 30, 10);
    ctx.fillStyle = RB.JC(-1971082); ctx.fillRect(24, 27, 30, 1);
    if (st.h > 0) RB.drawClassicDigits(ctx, sp[15], st.h + '<20', 54, 18, 7, 6, 1, 0);
    // 5) окно человечков (img_22 кадр 1) + двоеточие
    if (M){
      ctx.save(); ctx.beginPath(); ctx.rect(76, 12, 14, M.height); ctx.clip();
      ctx.drawImage(M, 62, 12); ctx.restore();
    }
    const blink = st.blink;
    const t = blink ? blink.t : 0, s = blink ? blink.s : -1;
    if (s >= 0) RB.drawClassicDigits(ctx, blink.red ? sp[17] : sp[16], ':', 96, 16, 7, 0, 0, 0);
    // 6) барабаны img_23: 6 позиций по 14px, скрытые мигают кадрами ap=1↔2
    const N = sp[23];
    if (N) for (let k = 0; k < 6; k++){
      const n5 = (k === 5) ? 3 : ((5 - k <= t) ? blink.ap : 0);
      ctx.save(); ctx.beginPath(); ctx.rect(100 + k * 14, 10, 14, 25); ctx.clip();
      ctx.drawImage(N, 100 + (k - n5) * 14, 10); ctx.restore();
    }
    // 7) цифры населения img_16; при уменьшении после докатки (t==0) мигают белое↔красное (img_17)
    let dImg = sp[16];
    if (blink && blink.red && t === 0 && s >= 0 && (s % 400) < 200) dImg = sp[17] || sp[16];
    RB.drawClassicDigits(ctx, dImg, '' + Math.max(0, st.pop | 0), 167, 16, 7, 14, 5, t);
    // 8) боксы сравнения (справа): как k.java:799-837 — tan вне активного размещения
    // (f==0 || y>=0 || l), а также для пустой клетки под курсором.
    let n6 = -1907998, n7 = -15922164, n8 = -28;
    const overviewTan = !st.placing;
    if (overviewTan){ n6 = -3686478; n7 = -5399421; n8 -= 28; }
    let n10 = E - 60;
    if (M){
      ctx.save(); ctx.beginPath(); ctx.rect(n10, 12, 14, M.height); ctx.clip();
      ctx.drawImage(M, n10 + n8, 12); ctx.restore();
    }
    n10 += 20;
    ctx.fillStyle = RB.JC(n6); ctx.fillRect(n10, 8, 30, 12);
    ctx.fillStyle = RB.JC(n7); ctx.fillRect(n10 + 1, 9, 28, 10);
    let n6b = n6, n7b = n7;
    if (!st.oldLevel){ n6b = -3686478; n7b = -5399421; }
    ctx.fillStyle = RB.JC(n6b); ctx.fillRect(n10, 21, 30, 12);
    ctx.fillStyle = RB.JC(n7b); ctx.fillRect(n10 + 1, 22, 28, 10);
    if (st.f === 1 && st.placing){
      const C = RB.CMP_C, Wl = RB.clamp(st.W, 1, 4);
      ctx.fillStyle = RB.JC(C[4 + Wl - 1]); ctx.fillRect(n10 + 1, 9, 7, 10);
      ctx.fillStyle = RB.JC(C[Wl - 1]);     ctx.fillRect(n10 + 1, 9, 6, 9);
      RB.drawClassicDigits(ctx, sp[15], '' + st.X, n10 + 26, 9, 7, 6, 1, 0);
      if (st.oldLevel > 0){
        ctx.fillStyle = RB.JC(C[4 + st.oldLevel - 1]); ctx.fillRect(n10 + 1, 22, 7, 10);
        ctx.fillStyle = RB.JC(C[st.oldLevel - 1]);     ctx.fillRect(n10 + 1, 22, 6, 9);
        RB.drawClassicDigits(ctx, sp[15], '' + st.oldPop, n10 + 26, 22, 7, 6, 1, 0);
      }
    }
    ctx.restore();
  };
})();
