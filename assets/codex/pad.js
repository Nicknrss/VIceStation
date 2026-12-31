/**
 * O VIce Codex pelo controle: todas as páginas, os guias, os campos de texto e o mapa.
 * Na aba, o VIceStation manda o estado do controle a cada quadro; na janela própria, ele é lido aqui.
 *
 *   direcional / analógico esquerdo   anda pelos itens (e rola quando não há item perto)
 *   A  abre, marca ou escreve         B  volta por onde veio; no Início, sai para o VIceStation
 *   LB / RB  página do Codex          LT / RT  aba dentro da página
 *   Y  buscar                         analógico direito  rola
 * No mapa: analógico move, LT / RT zoom, A abre o ponto da mira, X marca como feito, direcional vai aos filtros e botões.
 * Nada aqui depende do código do Codex, só do que está na tela: uma versão nova dele continua funcionando.
 */
(() => {
  const view = new URLSearchParams(location.search).get('view') || 'tab';
  if (view === 'mini') return; // por cima do jogo, o controle é do jogo
  const root = document.documentElement;
  // Os textos da barra e do teclado, no idioma do VIceStation. A ordem é a de KEYS.
  const KEYS = 'select|back|pages|tabs|search|stick|move|zoom|open|dpad|tools|done|enter|close|type|erase|space|ok|change|clear|keyboard'.split('|');
  const TEXTS = {
    "pt-BR": "Selecionar|Voltar|Páginas|Abas|Buscar|Analógico|Mover|Zoom|Abrir ponto|Direcional|Filtros e botões|Marcar como feito|Entrar na ficha|Fechar|Digitar|Apagar|Espaço|Pronto|Mudar|Limpar|Teclado",
    "en": "Select|Back|Pages|Tabs|Search|Stick|Move|Zoom|Open point|D-pad|Filters and buttons|Mark as done|Open details|Close|Type|Delete|Space|Done|Change|Clear|Keyboard",
    "es": "Seleccionar|Volver|Páginas|Pestañas|Buscar|Joystick|Mover|Zoom|Abrir punto|Cruceta|Filtros y botones|Marcar como hecho|Ver detalles|Cerrar|Escribir|Borrar|Espacio|Listo|Cambiar|Limpiar|Teclado",
    "fr": "Sélectionner|Retour|Pages|Onglets|Rechercher|Stick|Déplacer|Zoom|Ouvrir le point|Croix|Filtres et boutons|Marquer comme fait|Voir la fiche|Fermer|Écrire|Effacer|Espace|Terminé|Changer|Vider|Clavier",
    "de": "Auswählen|Zurück|Seiten|Tabs|Suchen|Stick|Bewegen|Zoom|Punkt öffnen|Steuerkreuz|Filter und Tasten|Als erledigt markieren|Details öffnen|Schließen|Tippen|Löschen|Leerzeichen|Fertig|Ändern|Leeren|Tastatur",
    "it": "Seleziona|Indietro|Pagine|Schede|Cerca|Levetta|Sposta|Zoom|Apri punto|Croce direzionale|Filtri e pulsanti|Segna come fatto|Apri dettagli|Chiudi|Scrivi|Cancella|Spazio|Fatto|Cambia|Svuota|Tastiera",
    "ja": "決定|戻る|ページ|タブ|検索|スティック|移動|ズーム|地点を開く|方向キー|フィルターとボタン|完了にする|詳細を開く|閉じる|入力|削除|スペース|完了|変更|消去|キーボード",
    "zh-CN": "选择|返回|页面|标签|搜索|摇杆|移动|缩放|打开地点|方向键|筛选和按钮|标记为完成|查看详情|关闭|输入|删除|空格|完成|更改|清空|键盘",
    "ko": "선택|뒤로|페이지|탭|검색|스틱|이동|확대/축소|지점 열기|방향 패드|필터와 버튼|완료로 표시|상세 보기|닫기|입력|지우기|띄어쓰기|완료|변경|모두 지우기|키보드",
    "ru": "Выбрать|Назад|Страницы|Вкладки|Поиск|Стик|Двигать|Масштаб|Открыть точку|Крестовина|Фильтры и кнопки|Отметить выполненным|Открыть карточку|Закрыть|Ввести|Стереть|Пробел|Готово|Изменить|Очистить|Клавиатура",
    "pl": "Wybierz|Wstecz|Strony|Karty|Szukaj|Gałka|Przesuń|Zoom|Otwórz punkt|Krzyżak|Filtry i przyciski|Oznacz jako zrobione|Otwórz szczegóły|Zamknij|Wpisz|Usuń|Spacja|Gotowe|Zmień|Wyczyść|Klawiatura",
    "tr": "Seç|Geri|Sayfalar|Sekmeler|Ara|Çubuk|Taşı|Yakınlaştır|Noktayı aç|Yön tuşları|Filtreler ve düğmeler|Yapıldı işaretle|Ayrıntıları aç|Kapat|Yaz|Sil|Boşluk|Tamam|Değiştir|Temizle|Klavye",
    "nl": "Selecteren|Terug|Pagina's|Tabbladen|Zoeken|Stick|Bewegen|Zoom|Punt openen|D-pad|Filters en knoppen|Als gedaan markeren|Details openen|Sluiten|Typen|Wissen|Spatie|Klaar|Wijzigen|Leegmaken|Toetsenbord",
    "ar": "تحديد|رجوع|الصفحات|علامات التبويب|بحث|العصا|تحريك|تكبير|فتح النقطة|أزرار الاتجاه|الفلاتر والأزرار|وضع علامة تم|فتح التفاصيل|إغلاق|كتابة|حذف|مسافة|تم|تغيير|مسح الكل|لوحة المفاتيح",
  };
  const L = Object.fromEntries((TEXTS[new URLSearchParams(location.search).get('ui')] || TEXTS['pt-BR']).split('|').map((v, i) => [KEYS[i], v]));
  const up = m => view === 'tab' && parent.postMessage({ codex: m }, '*');
  const sound = s => up({ sound: s });
  const $ = (s, from = document) => from.querySelector(s);
  const $$ = (s, from = document) => [...from.querySelectorAll(s)];
  const route = () => location.hash.replace(/^#\/?/, '') || 'inicio';

  // ---------- O que dá para alcançar ----------
  const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert]'); };
  const dialog = () => $$('dialog[open], [role="dialog"], [role="alertdialog"], .lightbox, .look-pop').filter(seen).pop();
  const mapBox = () => { const el = $('[role="application"]'); return el && seen(el) ? el : null; };
  const atTop = () => document.scrollingElement.scrollTop <= 1;
  const list = () => {
    const d = dialog();
    if (d?.matches('.lightbox')) return [d];
    // O menu do alto acompanha a rolagem: só entra no caminho no começo da página.
    return $$(FOCUSABLE, d || document).filter(el => seen(el) && el.getAttribute('role') !== 'application' && !el.closest('.vs-hints') && (d || atTop() || mapBox() || !el.closest('.top')));
  };
  const next = (from, dir, items = list()) => {
    const a = from.getBoundingClientRect();
    let best = null, score = Infinity;
    for (const el of items) {
      if (el === from || el.contains(from) || from.contains(el)) continue;
      const b = el.getBoundingClientRect();
      const dx = (b.left + b.right - a.left - a.right) / 2, dy = (b.top + b.bottom - a.top - a.bottom) / 2;
      const along = { up: -dy, down: dy, left: -dx, right: dx }[dir];
      const main = { up: a.top - b.bottom, down: b.top - a.bottom, left: a.left - b.right, right: b.left - a.right }[dir];
      const flat = dir === 'left' || dir === 'right';
      if (along <= 4 || main < -8) continue;
      const off = flat ? Math.max(0, a.top - b.bottom, b.top - a.bottom) : Math.max(0, a.left - b.right, b.left - a.right);
      // Para os lados, só o que está na mesma faixa: senão o foco pularia para outra parte da página.
      if (flat && off > 24) continue;
      const s = Math.max(main, 0) + off * 2 + Math.abs(flat ? dy : dx) * 0.1;
      if (s < score) { score = s; best = el; }
    }
    return best;
  };
  const focus = el => { el.focus({ preventScroll: true }); if (!el.matches('[role="application"]')) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); };
  const current = () => { const el = document.activeElement; return el && el !== document.body && seen(el) ? el : null; };
  const scroller = () => {
    for (let el = document.activeElement; el && el !== document.body; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    const d = dialog();
    return d && d.scrollHeight > d.clientHeight + 1 ? d : document.scrollingElement;
  };
  const first = () => {
    const map = !dialog() && mapBox();
    if (map) return map;
    const items = list();
    const d = dialog();
    const main = d && $$('.btn.main:not([disabled])', d).filter(seen).pop();
    if (main) return main;
    const inside = items.filter(el => el.closest('main, dialog, [role="dialog"]') && !el.closest('.area-tabs'));
    return inside.find(el => el.getBoundingClientRect().bottom > 80) || inside[0] || items[0];
  };

  // ---------- Página nova: foco no começo dela; ao voltar, onde estava ----------
  const places = new Map();
  let trail = [], here = route(), silent = false, token = 0;
  const remember = () => { const el = current(); if (el) places.set(here, { i: list().indexOf(el), y: document.scrollingElement.scrollTop }); };
  const settle = back => {
    const mine = ++token, start = performance.now();
    const want = back ? places.get(here) : null;
    // A página velha ainda está na tela: espera a nova (se o Codex só trocar o miolo, não espera mais que um instante).
    const old = $('main');
    (function wait() {
      if (mine !== token || !root.hasAttribute('data-pad')) return;
      const ready = $('main') && ($('main') !== old || performance.now() - start > 350) && (mapBox() || $$(FOCUSABLE, $('main')).some(seen));
      if (!ready && performance.now() - start < 1500) return void setTimeout(wait, 60);
      if (want) document.scrollingElement.scrollTop = want.y;
      const el = (want && !mapBox() && list()[want.i]) || first();
      if (el && !$('.vs-keys')) focus(el);
    })();
  };
  const go = (to, { back = false, reset = false } = {}) => { remember(); if (reset) trail = []; silent = route() !== to; location.hash = `/${to}`; here = route(); settle(back); };
  addEventListener('hashchange', () => {
    const now = route();
    if (view === 'tab') tell();
    if (silent) { silent = false; return; }
    if (now === here) return;
    trail.push(here);
    here = now;
    settle(false);
  });
  // Antes de abrir um item, guarda onde ele estava.
  addEventListener('click', () => root.hasAttribute('data-pad') && remember(), true);

  // ---------- Teclado na tela ----------
  const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea';
  let field = null;
  const write = text => {
    if (field.maxLength > 0) text = text.slice(0, field.maxLength);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    const shown = $('.vs-keys output');
    if (shown) shown.textContent = field.value || field.placeholder || '';
    shown?.toggleAttribute('data-empty', !field.value);
  };
  const type = k => write(k === 'back' ? field.value.slice(0, -1) : k === 'clear' ? '' : field.value + k);
  const closeKeys = () => { $('.vs-keys')?.remove(); const f = field; field = null; if (f?.isConnected) focus(f); };
  function openKeys(el) {
    $('.vs-keys')?.remove();
    field = el;
    const number = el.type === 'number';
    const rows = number ? ['123', '456', '789', '0'] : ['1234567890', 'qwertyuiop', 'asdfghjklç', 'zxcvbnm,.-', 'áàâãéêíóôõú'];
    const box = document.createElement('div');
    box.className = 'vs-keys';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', L.keyboard);
    box.append(document.createElement('output'));
    const key = (label, k, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = cls; b.onclick = () => (k === 'done' ? closeKeys() : type(k)); return b; };
    for (const r of rows) { const line = document.createElement('div'); line.append(...[...r].map(c => key(c, c))); box.append(line); }
    const last = document.createElement('div');
    last.append(...(number ? [] : [key(L.space, ' ', 'wide')]), key(L.erase, 'back'), key(L.clear, 'clear'), key(L.ok, 'done', 'main'));
    box.append(last);
    (el.closest('dialog[open]') || document.body).append(box);
    write(el.value);
    box.querySelectorAll('button')[number ? 0 : 10].focus({ preventScroll: true });
  }

  // ---------- Mapa ----------
  const FINGER = 9731;
  const capture = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = function (id) { if (id !== FINGER) capture.call(this, id); };
  const aim = el => {
    const r = el.getBoundingClientRect();
    const side = $('.mapv > :not(.mapv-stage):not(.mapv-near):not(.mapv-shade)')?.getBoundingClientRect();
    const left = side && side.width && side.right < r.right - 200 ? Math.max(r.left, side.right + 16) : r.left;
    // O menu do Codex cobre os primeiros 72 px do mapa grande: o centro que ele usa desconta isso.
    const top = $('.mapv.compact, .mapv.near') ? r.top : r.top + 72;
    return { x: (left + r.right) / 2, y: (top + r.bottom) / 2 };
  };
  const pointer = (el, kind, x, y, pointerType = 'touch') => el.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: FINGER, pointerType, isPrimary: true, button: 0, clientX: x, clientY: y }));
  let drag = null, zoomed = 0;
  const endDrag = el => { if (!drag) return; pointer(el, 'pointercancel', drag.x, drag.y); drag = null; const c = aim(el); pointer(el, 'pointermove', c.x, c.y, 'mouse'); };
  const card = () => $$('.mapv-card').find(seen);
  const inMap = () => { const el = mapBox(); return el && document.activeElement === el && !dialog() ? el : null; };
  function mapStick(el, x, y, dt) {
    const power = Math.hypot(x, y);
    if (power < 0.22) return endDrag(el);
    const c = aim(el);
    if (!drag) { drag = { ...c }; pointer(el, 'pointerdown', c.x, c.y); }
    const step = 1.1 * dt * Math.min(1, power);
    drag.x -= x * step;
    drag.y -= y * step;
    pointer(el, 'pointermove', drag.x, drag.y);
  }
  function mapZoom(el, way, now) {
    if (now - zoomed < 110) return;
    zoomed = now;
    const c = aim(el);
    el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: way * -140, clientX: c.x, clientY: c.y }));
  }
  function mapOpen(el) {
    const before = card()?.textContent;
    const c = aim(el);
    pointer(el, 'pointerdown', c.x, c.y);
    pointer(el, 'pointerup', c.x, c.y);
    // Já estava aberto: entra na ficha.
    setTimeout(() => { const k = card(); if (k && k.textContent === before) { const b = $$('button:not([disabled])', k).find(b => !b.matches('.icon-btn, .photo')); if (b) focus(b); } }, 80);
  }
  const ZONES = '.mapv-card, .mapv-tools, .mapv-near, .mapv-tabs-top, .top';
  const zone = el => el.closest(ZONES) || el.closest('.mapv > *');
  const enter = (el, dir) => {
    const at = { left: [card(), $('.mapv > :not(.mapv-stage):not(.mapv-near):not(.mapv-shade)')], right: [$('.mapv-tools')], up: [$('.mapv-tabs-top'), $('.top .tools')], down: [$('.mapv-near'), card()] }[dir];
    for (const z of at) { const b = z && $$(FOCUSABLE, z).find(seen); if (b) { endDrag(el); return focus(b); } }
    if (dir === 'up') up({ leave: 'up' });
  };

  // ---------- Botões ----------
  const editing = () => { const el = $('[data-pad-editing]'); if (el && el !== document.activeElement) { el.removeAttribute('data-pad-editing'); return null; } return el; };
  function move(dir) {
    const now = current();
    const map = inMap();
    if (map) return enter(map, dir), sound('move');
    const edit = editing();
    if (edit) {
      const i = edit.selectedIndex + (dir === 'right' || dir === 'down' ? 1 : -1);
      if (i < 0 || i >= edit.options.length) return sound('edge');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex').set.call(edit, i);
      edit.dispatchEvent(new Event('change', { bubbles: true }));
      return sound('move');
    }
    const items = list();
    if (!now || !items.includes(now)) { const f = first(); return f && (focus(f), sound('move')); }
    const box = !dialog() && mapBox();
    const to = next(now, dir, box ? items.filter(el => zone(el) === zone(now)) : items);
    if (box && !to) return dir === 'up' && now.closest('.top') ? up({ leave: 'up' }) : (focus(box), sound('move'));
    const sc = scroller();
    const room = (dir === 'up' && sc.scrollTop > 1) || (dir === 'down' && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1);
    const r = to?.getBoundingClientRect();
    // O próximo está longe: rola um pedaço, para dar para ler o texto no caminho.
    if (room && (!r || r.top > innerHeight * 1.05 || r.bottom < -innerHeight * 0.05)) { sc.scrollBy({ top: (dir === 'up' ? -0.45 : 0.45) * innerHeight, behavior: 'smooth' }); return sound('move'); }
    if (to) { focus(to); return sound('move'); }
    if (!dialog() && (dir === 'left' || dir === 'up')) return up({ leave: dir });
    sound('edge');
  }
  function select() {
    const map = inMap();
    sound('select');
    if (map) return mapOpen(map);
    const photo = dialog();
    if (photo?.matches('.lightbox')) return photo.click();
    const el = current();
    if (!el) { const f = first(); return f && focus(f); }
    if (el.matches('select')) return void el.toggleAttribute('data-pad-editing');
    if (el.matches(TEXT)) return openKeys(el);
    el.click();
    // O que foi clicado saiu da tela (um aviso fechado, uma lista que mudou): o foco não se perde.
    setTimeout(() => { if (!current() && !mapBox()) { const f = first(); if (f) focus(f); } }, 150);
  }
  function back() {
    sound('back');
    if (field) return closeKeys();
    const edit = editing();
    if (edit) return edit.removeAttribute('data-pad-editing');
    const d = dialog();
    if (d) {
      if (d.matches('.lightbox')) return d.click();
      if (d.matches('dialog')) return void (d.requestClose ? d.requestClose() : d.dispatchEvent(new Event('cancel', { cancelable: true })));
      const close = $$('button', d).find(b => /fechar|pular|close|skip/i.test(`${b.getAttribute('aria-label') || ''} ${b.textContent}`));
      return close ? close.click() : void d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
    const box = mapBox();
    if (box && !inMap()) return focus(box);
    if (box && card()) return void ($('.mapv-card .icon-btn') || $('.mapv-card [type="button"]'))?.click();
    if (trail.length) return go(trail.pop(), { back: true });
    const at = route();
    if (at === 'inicio') return up({ leave: 'back' });
    go(at.includes('/') ? at.split('/')[0] : 'inicio', { back: true });
  }
  function section(step) {
    if (dialog()) return;
    const all = $$('.top nav button');
    const i = all.findIndex(b => b.hasAttribute('aria-current')) + step;
    sound('page');
    if (!all[i]) return up({ leave: step > 0 ? 'next' : 'prev' });
    remember();
    silent = true;
    trail = [];
    const old = route();
    all[i].click();
    here = route();
    if (here === old) silent = false;
    settle(false);
  }
  function tab(step) {
    const from = dialog() || $('main');
    const row = from && [$('.area-tabs', from), $$('[role="tablist"]', from).find(seen), $$('.chips', from).find(seen)].find(Boolean);
    if (!row) return sound('edge');
    const all = $$('button:not([disabled])', row);
    const i = all.findIndex(b => b.matches('[aria-current="page"], [aria-selected="true"], [aria-pressed="true"]'));
    sound('page');
    all[(i + step + all.length) % all.length]?.click();
  }
  function search() {
    if (field) return type(' ');
    if (dialog()) return;
    sound('select');
    const box = () => $$('main input[type="search"]').find(seen);
    if (box()) return openKeys(box());
    go('busca');
    const start = performance.now();
    (function wait() { if (box()) { token++; openKeys(box()); } else if (performance.now() - start < 1500) setTimeout(wait, 60); })();
  }
  function extra() {
    if (field) return type('back');
    const done = card() && $('[data-testid="map-toggle-done"]:not([disabled])');
    if (done) { sound('select'); done.click(); }
  }

  // ---------- Um quadro do controle ----------
  let prev = null, held = null, since = 0, fired = 0, last = 0, tried = 0;
  function tick(b, a, kind, on) {
    const now = performance.now();
    const dt = Math.min(50, now - last);
    // Acabou de chegar aqui (ou voltou): o botão que trouxe não vale de novo.
    if (!prev || now - last > 250) { prev = b.map(() => true); held = 'x'; }
    last = now;
    const [x, y, , ry] = [a[0] || 0, a[1] || 0, 0, a[3] || 0];
    const map = inMap();
    const pushed = b[12] ? 'up' : b[13] ? 'down' : b[14] ? 'left' : b[15] ? 'right' : null;
    const dir = pushed || (map ? null : y < -0.5 ? 'up' : y > 0.5 ? 'down' : x < -0.5 ? 'left' : x > 0.5 ? 'right' : null);
    if (on || b.some(Boolean) || dir || Math.abs(ry) > 0.2 || Math.hypot(x, y) > 0.22) {
      const woke = !root.hasAttribute('data-pad');
      pad(true);
      // O controle assumiu e nada estava em foco: o primeiro toque só mostra onde se está.
      // Sem foco porque a página acabou de aparecer: vai para o começo dela.
      const f = (woke || now - tried > 200) && !current() && first();
      if (f || now - tried > 200) tried = now;
      if (f) { focus(f); if (woke) { prev = prev.map((was, i) => was || i < 4); held = 'x'; } }
    }
    root.dataset.padKind = kind;
    // Abriu uma janela (o passeio, uma ficha, as novidades): o foco entra nela.
    const d = root.hasAttribute('data-pad') && dialog();
    if (d && !d.matches('.lightbox') && (document.activeElement === d || !d.contains(document.activeElement))) { const f = first(); if (f) focus(f); }
    if (dir !== held) {
      const start = held !== 'x';
      held = dir;
      since = fired = now;
      if (dir && start) move(dir);
    } else if (dir && now - since > 380 && now - fired > 120) { fired = now; move(dir); }
    const down = i => b[i] && !prev[i];
    if (down(0)) select();
    if (down(1)) back();
    if (down(2)) extra();
    if (down(3)) search();
    if (down(4)) section(-1);
    if (down(5)) section(1);
    if (map) {
      mapStick(map, x, y, dt);
      if (b[6] !== b[7]) mapZoom(map, b[7] ? 1 : -1, now);
    } else {
      drag = null;
      if (down(6)) tab(-1);
      if (down(7)) tab(1);
    }
    if (Math.abs(ry) > 0.2 && !map) scroller().scrollBy({ top: ry * 1.3 * dt });
    prev = b;
    hints();
  }

  // ---------- A barra com os botões que valem agora ----------
  const GLYPHS = { xbox: ['A', 'B', 'X', 'Y', 'LB RB', 'LT RT'], playstation: ['✕', '○', '□', '△', 'L1 R1', 'L2 R2'], nintendo: ['B', 'A', 'Y', 'X', 'L R', 'ZL ZR'] };
  let bar = null, shown = '';
  function hints() {
    const mode = field ? 'keys' : dialog() ? 'dialog' : inMap() ? (card() ? 'card' : 'map') : editing() ? 'edit' : 'page';
    root.dataset.padMode = mode;
    const kind = GLYPHS[root.dataset.padKind] ? root.dataset.padKind : 'xbox';
    const tabs = mode === 'page' && !!$('main .area-tabs, main [role="tablist"], main .chips');
    if (shown === `${mode}|${kind}|${tabs}` && bar?.isConnected) return;
    shown = `${mode}|${kind}|${tabs}`;
    const [A, B, X, Y, LR, T] = GLYPHS[kind];
    const items = {
      page: [[A, L.select], [B, L.back], [LR, L.pages], ...(tabs ? [[T, L.tabs]] : []), [Y, L.search]],
      map: [[L.stick, L.move], [T, L.zoom], [A, L.open], [L.dpad, L.tools], [B, L.back], [LR, L.pages]],
      card: [[X, L.done], [A, L.enter], [B, L.close], [L.stick, L.move], [T, L.zoom]],
      keys: [[A, L.type], [X, L.erase], [Y, L.space], [B, L.ok]],
      edit: [[L.dpad, L.change], [A, L.ok]],
      dialog: [[A, L.select], [B, L.close]],
    }[mode];
    bar ??= Object.assign(document.createElement('div'), { className: 'vs-hints' });
    bar.dataset.mode = mode;
    bar.replaceChildren(...items.map(([k, label]) => { const s = document.createElement('span'); const g = document.createElement('b'); g.textContent = k; g.toggleAttribute('data-shape', '✕○□△'.includes(k)); s.append(g, label); return s; }));
    // Um <dialog> aberto fica por cima de tudo: a barra vai junto.
    const home = $$('dialog[open]').pop() || document.body;
    if (bar.parentElement !== home) home.append(bar);
  }
  const pad = on => {
    if (on === root.hasAttribute('data-pad')) return;
    root.toggleAttribute('data-pad', on);
    if (!on) bar?.remove();
  };

  const css = document.createElement('style');
  css.textContent = `
[data-pad] :focus{outline:3px solid var(--accent,#ff6b9d)!important;outline-offset:3px!important}
[data-pad] label:has(>:is([type=checkbox],[type=radio]):focus){outline:3px solid var(--accent,#ff6b9d);outline-offset:3px;border-radius:6px}
[data-pad] [data-pad-editing]{outline-style:dashed!important}
[data-pad] [role=application]:focus{outline:none!important}
[data-pad] :is(button,a,input,select,textarea,summary){scroll-margin:104px 12px 92px}
[data-pad]:is([data-pad-mode=map],[data-pad-mode=card]) .mapv-stage::after{content:'';position:absolute;z-index:4;pointer-events:none;left:var(--vs-x,50%);top:var(--vs-y,50%);width:34px;height:34px;margin:-17px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(20,8,26,.7),inset 0 0 0 2px rgba(20,8,26,.7)}
.vs-hints{position:fixed;z-index:2147483000;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;width:max-content;max-width:calc(100vw - 24px);padding:9px 18px;border:1px solid var(--line,#4c3560);border-radius:22px;background:var(--panel,#261731);color:var(--text,#fff2ea);font:600 14px/1.2 Barlow,sans-serif;white-space:nowrap;pointer-events:none}
.vs-hints span{display:flex;align-items:center;gap:7px}
.vs-hints b{min-width:24px;padding:4px 7px;border-radius:99px;background:var(--text,#fff2ea);color:var(--bg,#190f22);font-size:12px;text-align:center}
.vs-hints b[data-shape]{padding:2px 4px;font-size:18px;line-height:1.1}
.vs-keys{position:fixed;z-index:2147482000;left:50%;bottom:70px;transform:translateX(-50%);display:grid;gap:6px;width:min(720px,calc(100vw - 32px));padding:16px;border:1px solid var(--line,#4c3560);border-radius:16px;background:var(--panel,#261731);box-shadow:0 18px 50px rgba(0,0,0,.5)}
.vs-keys output{overflow:hidden;min-height:44px;padding:9px 14px;border-radius:9px;background:var(--bg,#190f22);color:var(--text,#fff2ea);font-size:18px;white-space:nowrap}
.vs-keys output[data-empty]{color:var(--soft,#d2bdd3)}
.vs-keys div{display:flex;gap:6px}
.vs-keys button{flex:1 1 0;display:grid;place-items:center;text-align:center;min-width:0;height:42px;border-radius:8px;background:var(--panel-2,#352243);color:var(--text,#fff2ea);font-size:17px}
.vs-keys button.wide{flex-grow:3}
.vs-keys button.main{background:var(--accent,#ff6b9d);color:var(--accent-ink,#2a0716)}`;
  document.head.append(css);
  setInterval(() => { const el = inMap(); if (!el) return; const c = aim(el), r = $('.mapv-stage').getBoundingClientRect(); root.style.setProperty('--vs-x', `${c.x - r.left}px`); root.style.setProperty('--vs-y', `${c.y - r.top}px`); }, 200);

  // ---------- Na aba: a capa e a barra do VIceStation fazem o papel do menu do Codex ----------
  let tell = () => {};
  if (view === 'tab') {
    root.toggleAttribute('data-vs-tab', true);
    const tab = document.createElement('style');
    tab.textContent = `
[data-vs-tab]:not([data-touring]) .top{display:none}
[data-vs-tab]:not([data-touring]) main{padding-top:26px}
[data-vs-tab]:not([data-touring]) main:has(>.map-page){padding-top:0}
[data-vs-tab]:not([data-touring]) .map-page{margin-top:0}
[data-vs-tab]:not([data-touring]) .areas-nav{top:8px}
[data-vs-tab]:not([data-touring]) .plan{top:16px;max-height:calc(100dvh - 32px)}
[data-vs-tab]:not([data-touring]) .mapv:not(.compact) :is(.mapv-side,.mapv-tools,.mapv-card-wrap){top:16px}
[data-vs-tab]:not([data-touring]) .mapv:not(.compact) .mapv-card-wrap{max-height:calc(100% - 32px)}
[data-vs-tab]:not([data-touring]) .mapv:not(.compact) :is(.mapv-pick,.mapv-only){top:20px}
[data-vs-tab]:not([data-touring]) .mapv-near{padding-top:20px}`;
    document.head.append(tab);
    // O passeio mostra o menu do Codex: na aba, ele só abre quando a pessoa pede, em Ajustes.
    // Quem chega agora também não precisa das novidades de uma versão que nunca usou.
    let newcomer = !localStorage.getItem('vice-codex-tour');
    localStorage.setItem('vice-codex-tour', '1');
    let said = '', touring = false, timer = 0;
    const numbers = s => (s?.match(/\d+/g) || []).slice(0, 2).map(Number);
    const report = () => {
      timer = 0;
      if (newcomer && $('main') && $('.top')) { newcomer = false; $('dialog.sheet .sheet-x')?.click(); }
      if (root.hasAttribute('data-touring') !== touring) { touring = !touring; tell(); }
      const title = route() === 'inicio' && $('.hero h1')?.textContent;
      if (!title) return;
      const goals = numbers($('.score small')?.textContent);
      const save = !!$('.score') && !!$('.save-tag:not(.off)');
      const cover = {
        save, place: /^(?:Você parou em|You stopped at) (.+)$/.exec(title)?.[1] ?? null, percent: $('.score strong')?.textContent ?? null, goals: goals.length === 2 ? goals : null,
      };
      const text = JSON.stringify(cover);
      if (text !== said) { said = text; up({ cover }); }
    };
    tell = () => up({ route: touring && route() === 'inicio' ? 'passeio' : route() });
    new MutationObserver(() => { timer ||= setTimeout(report, 120); }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-touring', 'src', 'class'] });
  }
  // A cor do tema do VIceStation, enquanto a pessoa não escolher outra cor nas Preferências do Codex.
  let tint = null;
  const paint = () => {
    const on = tint && root.dataset.palette === 'sunset' && root.dataset.theme === tint.theme && [tint.accent, tint.ink].every(c => /^#[\da-f]{3,8}$/i.test(c));
    for (const [k, v] of [['--accent', tint?.accent], ['--accent-ink', tint?.ink]]) if (on) root.style.setProperty(k, v); else root.style.removeProperty(k);
  };
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-palette', 'data-theme'] });

  // ---------- De onde vem ----------
  let mx = 0, my = 0;
  addEventListener('mousemove', e => {
    if (e.isTrusted && Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) > 2 && root.hasAttribute('data-pad')) { pad(false); up({ mouse: true }); }
    mx = e.clientX; my = e.clientY;
  });
  if (view === 'tab') {
    addEventListener('message', e => {
      if (e.source !== parent || !e.data) return;
      const { go: to, pad: p, look, act } = e.data;
      if (look) { tint = look; paint(); }
      if (act === 'overlay') $('.top .tools > .icon-btn:not(.bell)')?.click();
      if (act === 'next') { trail = []; const lead = $('.next .lead'); if (lead) lead.click(); else go('guia', { reset: true }); }
      if (typeof to === 'string') go(to, { reset: true });
      if (p) tick(p.b, p.a, p.kind, p.on);
    });
    addEventListener('DOMContentLoaded', () => up({ ready: true }));
  } else {
    (function loop() {
      requestAnimationFrame(loop);
      const p = document.hasFocus() && [...navigator.getGamepads()].find(g => g?.connected);
      if (p) tick(p.buttons.map(b => b.pressed || b.value > 0.5), p.axes, /054c|dualse|dualshock|wireless controller|playstation/i.test(p.id) && !/045e|xbox|xinput/i.test(p.id) ? 'playstation' : /057e|nintendo|switch|joy-?con|^pro controller/i.test(p.id) ? 'nintendo' : 'xbox');
    })();
  }
  // Para os testes: o que se alcança a partir de cada item.
  window.__vsPad = { list, next };
})();
