/* Online room UI. Private roles and votes are returned only by the secured SQL RPCs. */
(function () {
  let pollTimer = null;
  let cardDeck = [];

  const mafiaStyle = document.createElement('style');
  mafiaStyle.textContent = `
    .mafia-noir { color:#dfe2ec; background-color:#0f141a; background-image:radial-gradient(circle at 20% 20%,#1d4ed814,transparent 45%),radial-gradient(circle at 80% 80%,#94a3b80f,transparent 45%),linear-gradient(#43465520 1px,transparent 1px),linear-gradient(90deg,#43465520 1px,transparent 1px);background-size:auto,auto,36px 36px,36px 36px;border:1px solid #434655;border-radius:22px;padding:18px;margin:12px 0}
    .mafia-noir h2,.mafia-noir h3,.mafia-print-title {font-family:Georgia,serif;letter-spacing:.04em}
    .mafia-role-preview,.mafia-card-grid {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    .mafia-preview-card,.mafia-role-card {background:#181c23;border:1px solid #434655;border-radius:13px;padding:10px;min-width:0;overflow:hidden}
    .mafia-preview-card {min-height:116px}
    .mafia-preview-card b,.mafia-role-card h4 {display:block;margin:6px 0;font-family:Georgia,serif;letter-spacing:.04em}
    .mafia-card-mafia {--role:#ef4444;--rolebg:#450a0a;--roletext:#fecaca}
    .mafia-card-doctor {--role:#10b981;--rolebg:#064e3b;--roletext:#a7f3d0}
    .mafia-card-detective {--role:#f59e0b;--rolebg:#451a03;--roletext:#fde68a}
    .mafia-card-citizen {--role:#60a5fa;--rolebg:#1e3a8a;--roletext:#bfdbfe}
    .mafia-role-chip {display:inline-block;padding:3px 8px;border-radius:999px;background:var(--rolebg);color:var(--roletext);border:1px solid color-mix(in srgb,var(--role) 50%,transparent);font-size:11px;font-weight:800;letter-spacing:.08em}
    .mafia-card-icon {display:grid;place-items:center;height:64px;margin:8px 0;border:1px solid #434655;border-radius:8px;background:linear-gradient(145deg,#262a32,#0a0e15);font-size:34px}
    .mafia-card-frame {height:100%;padding:8px;border:1px solid #434655;border-radius:9px;display:flex;flex-direction:column}
    .mafia-card-frame p {font-size:12px;line-height:1.35;color:#c4c5d7;margin:0}
    .mafia-card-back {display:none!important}
    .mafia-print-page {margin:16px 0}
    .mafia-print-page h4 {color:#94a3b8;font:700 11px/1.3 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;margin:0 0 8px}
    .mafia-chat {height:230px;overflow-y:auto;overscroll-behavior:contain;background:#0a0e15;border:1px solid #434655;border-radius:14px;padding:8px}
    .mafia-chat-message {padding:7px 9px;margin:5px 0;background:#1c2027;border-radius:10px;overflow-wrap:anywhere}
    .mafia-chat-message b {color:#b7c4ff}
    .mafia-chat-message time {float:right;color:#8e90a0;font-size:11px;margin-left:10px}
    @media(max-width:650px){.mafia-role-preview,.mafia-card-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.mafia-chat{height:210px}}
    @media print {
      @page {size:A4 portrait;margin:10mm}
      body * {visibility:hidden!important}
      #mafiaPrintableCards,#mafiaPrintableCards * {visibility:visible!important}
      #mafiaPrintableCards {position:absolute!important;left:0!important;top:0!important;width:100%!important;margin:0!important;padding:0!important;background:#0f141a!important;color:#dfe2ec!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
      .mafia-print-page {display:block!important;width:100%;min-height:277mm;margin:0!important;padding:0!important;break-after:page;page-break-after:always}
      .mafia-print-page h4 {height:6mm;margin:0!important}
      .mafia-print-page > .mafia-card-grid {display:grid!important;grid-template-columns:repeat(4,41mm);grid-auto-rows:55mm;gap:4mm;align-content:start}
      .mafia-role-card {box-sizing:border-box;width:41mm;height:55mm;padding:2mm;border-radius:3mm;break-inside:avoid}
      .mafia-card-frame {padding:2mm;border-radius:2mm}
      .mafia-role-chip {font-size:7pt;padding:1mm 2mm}
      .mafia-card-icon {height:19mm;margin:2mm 0;font-size:22pt}
      .mafia-role-card h4 {font-size:11pt;margin:1mm 0}
      .mafia-role-card p {font-size:7.5pt;line-height:1.25}
      .mafia-card-back {display:flex!important;align-items:center;justify-content:center;text-align:center;background:radial-gradient(circle at 50% 30%,#1d4ed833,#0a0e15 68%)!important;border:2px solid #64748b!important}
      .mafia-card-back .mafia-card-frame {width:100%;height:100%;align-items:center;justify-content:center}
      .mafia-back-mark {font:700 10pt Georgia,serif;letter-spacing:.12em}
      .mafia-back-logo {display:grid;place-items:center;width:18mm;height:18mm;border:1px solid #64748b;border-radius:50%;font:700 25pt Georgia,serif;color:#ef4444;margin:4mm}
    }
  `;
  document.head.appendChild(mafiaStyle);

  function stopRoomPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  const previousShow = show;
  show = function (name) {
    stopRoomPolling();
    previousShow(name);
  };

  const roleData = {
    Mafia: { title: 'Mafiya', badge: 'QORA', color: 'mafia', icon: '♠', detail: 'Tunda bir o‘yinchini tanlang. Kunduzi kimligingizni bildirmang.' },
    Shifokor: { title: 'Shifokor', badge: 'TINCH', color: 'doctor', icon: '✚', detail: 'Har kecha bir o‘yinchini hujumdan saqlang.' },
    Fuqaro: { title: 'Fuqaro', badge: 'TINCH', color: 'citizen', icon: '✦', detail: 'Kunduzi muhokama va ovoz berishda qatnashing.' },
    Detektiv: { title: 'Detektiv', badge: 'TINCH', color: 'detective', icon: '⌕', detail: 'Har kecha bir o‘yinchining kimligini tekshiring.' }
  };
  const mafiaBox = content => `<div class="box mafia-noir">${content}</div>`;

  const previousScreen = screen;
  screen = function (title, text, options) {
    previousScreen(title, text, options);
    if (tab === 'Mafia' && view.firstElementChild) view.firstElementChild.classList.add('mafia-noir');
  };

  function makeRoleDeck(count) {
    const n = Math.min(20, Math.max(4, Math.floor(Number(count) || 4)));
    const mafias = Math.max(1, Math.floor(n / 4));
    const roles = [...Array(mafias).fill('Mafia'), 'Shifokor', 'Detektiv', ...Array(Math.max(0, n - mafias - 2)).fill('Fuqaro')];
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    return roles;
  }

  function roleCard(role, index) {
    const data = roleData[role];
    return `<article class="mafia-role-card mafia-card-${data.color}"><div class="mafia-card-frame">
      <div class="row" style="justify-content:space-between;align-items:center;margin:0"><span class="mafia-role-chip">${data.badge}</span><small>${String(index + 1).padStart(2, '0')}</small></div>
      <div class="mafia-card-icon" aria-hidden="true">${data.icon}</div><h4>${data.title}</h4><p>${data.detail}</p>
    </div></article>`;
  }

  function backCard() {
    return `<article class="mafia-role-card mafia-card-back"><div class="mafia-card-frame"><span class="mafia-back-mark">MAXFIY ROL</span><span class="mafia-back-logo">M</span><b class="mafia-back-mark">MAFIYA NOIR</b></div></article>`;
  }

  function renderCardPages(roles) {
    const pages = [];
    for (let i = 0; i < roles.length; i += 12) pages.push(roles.slice(i, i + 12));
    return pages.map((batch, pageIndex) => `<section class="mafia-print-page"><h4>Old tomoni · varaq ${pageIndex + 1}</h4><div class="mafia-card-grid">${batch.map((role, i) => roleCard(role, pageIndex * 12 + i)).join('')}</div></section><section class="mafia-print-page"><h4>Orqa tomoni · varaq ${pageIndex + 1}</h4><div class="mafia-card-grid">${batch.map(() => backCard()).join('')}</div></section>`).join('');
  }

  function offlineGamesPage() {
    return mafiaBox(`<h3>Mafia · bitta telefonda</h3>
      <details><summary>Qanday o‘ynaladi?</summary><ol>
        <li>Har bir o‘yinchi uchun alohida ism yozing; kamida 4 kishi kerak.</li>
        <li>Telefonni navbat bilan oling. Har kim faqat o‘z rolini ko‘rib, keyin yashiradi.</li>
        <li>Tunda Mafia nishon tanlaydi; Doktor bir kishini saqlaydi; Detektiv gumondorni tekshiradi.</li>
        <li>Kunduzi hamma muhokama qilib ovoz beradi. Shahar barcha Mafia a’zolarini topsa yutadi.</li>
      </ol><p>Rollar telefonda navbat bilan ko‘rsatiladi. Boshqalar ekranga qaramasin.</p></details>
      <label>O‘yinchilar ismi · har qatorda bittadan<textarea id="names" rows="5">Ali\nVali\nMadina\nAziza\nSardor\nLola</textarea></label>
      <div class="row">${btn('mstart','Mafia o‘yinini boshlash','main')}${btn('mafiaCards','Kartalarni ko‘rish va chop etish')}</div>`);
  }

  pages.Mafia = () => box(`<section class="mafia-noir"><span style="color:#94a3b8;font:700 11px ui-monospace,monospace;letter-spacing:.1em">MAFIYA NOIR · TAFAKKUR VA MUHOKAMA</span><h2>MAFIA</h2><p>Yashirin rollarni bilib oling, chatda muhokama qiling va ovoz bilan Mafia’ni toping.</p><div class="row">${btn('mafiaOffline','Offline · bitta telefon','main')}${btn('mafiaOnline','Online · xona yaratish')}${btn('mafiaCards','Kartalar · old va orqa')}</div><div class="mafia-role-preview">${Object.entries(roleData).map(([role, data]) => `<article class="mafia-preview-card mafia-card-${data.color}"><span class="mafia-role-chip">${data.badge}</span><b>${data.icon} ${data.title}</b><small>${data.detail}</small></article>`).join('')}</div></section>`);

  pages['O‘yinlar'] = () =>
    box(`<h3>Alias / Taboo · ikki jamoa</h3><p>Inglizcha ta’riflab, jamoangizga so‘zni topdiring. Ikki jamoa, bir daqiqalik navbatlar.</p><details><summary>Qanday o‘ynaladi?</summary><ol><li>O‘yinchilarni 2 jamoaga bo‘ling.</li><li>So‘zni inglizcha izohlang; kartadagi taqiqlangan so‘zlarni aytmang.</li><li>To‘g‘ri javobga +1, o‘tkazishga −1 ball.</li><li>Har navbat 1 daqiqa; 20 ballga birinchi yetgan jamoa yutadi.</li></ol></details>${btn('astart','Alias o‘yinini boshlash','main')}`) +
    box(`<h3>Role-play</h3><p>Inglizcha vaziyatni tanlab, suhbatni mashq qiling.</p>${btn('role','Vaziyat tanlash','main')}<p class="q" id="scene"></p>`);

  function mafiaCardsPage() {
    cardDeck = makeRoleDeck(cardDeck.length || 6);
    return mafiaBox(`<div class="row">${btn('mafiaMenu','← Mafia')}</div><span style="color:#94a3b8;font:700 11px ui-monospace,monospace;letter-spacing:.1em">MAFIYA NOIR • TO‘PLAM</span><h2>Rol kartalari va orqa fon</h2><p>O‘yinchilar sonini tanlang. Har bir rol kartasi uchun bir xil maxfiy orqa tomon chop etiladi.</p><label>O‘yinchilar soni<input id="mafiaCardCount" type="number" min="4" max="20" value="${cardDeck.length}"></label><div class="row">${btn('mafiaBuildCards','Kartalarni tayyorlash','main')}${btn('mafiaPrintCards','Chop etish')}</div><p class="mut">Ikki tomonlama chop etishda uzun qirraga ag‘daring. Avval bitta sinov varag‘ini chiqaring.</p><div id="mafiaPrintableCards">${renderCardPages(cardDeck)}</div>`);
  }

  function entryPage(message = '') {
    stopRoomPolling();
    if (!get('token', '')) {
      view.innerHTML = mafiaBox(`<h3>Online Mafia</h3><p>Online xona uchun avval Google orqali kiring.</p><div class="row">${btn('gologin','Google orqali kirish','main')}${btn('mafiaMenu','← Mafia')}</div>`);
      return;
    }
    const meta = me && me.user_metadata || {};
    const defaultName = (meta.full_name || meta.name || '').slice(0, 24);
    const savedCode = get('mafia_room', '');
    view.innerHTML = mafiaBox(`<div class="row">${btn('mafiaMenu','← Mafia')}</div><h3>Online Mafia</h3><p>Hamma o‘yinchi Google hisobiga kirib, xona kodini kiritadi. Rollar maxfiy; kunduzi chat va ovoz berish ishlaydi.</p>${message ? `<p class="mut">${esc(message)}</p>` : ''}<label>O‘yinchi ismi<input id="mOnlineName" maxlength="24" value="${esc(defaultName)}" placeholder="Ismingiz"></label><div class="row">${btn('mafiaCreate','Xona yaratish','main')}</div><label>Xona kodi<input id="mOnlineCode" maxlength="10" autocapitalize="characters" value="${esc(savedCode)}" placeholder="10 belgili kod"></label><div class="row">${btn('mafiaJoin','Xonaga qo‘shilish')}</div>`);
  }

  const phaseText = phase => ({
    lobby: 'Kutish xonasi', night: 'Tun · maxfiy rollar', day: 'Kun · Ovoz berish',
    ended_city: 'Shahar g‘alaba qildi', ended_mafia: 'Mafia g‘alaba qildi'
  }[phase] || 'Xona');

  function renderRoom(state, code) {
    if (tab !== 'Mafia') return;
    const oldInput = $('#mafiaMessage');
    const draft = oldInput?.value || '';
    const focused = oldInput === document.activeElement;
    const caret = oldInput?.selectionStart || 0;
    const oldChat = $('#mafiaChat');
    const oldScroll = oldChat?.scrollTop || 0;
    const wasAtBottom = !oldChat || oldChat.scrollHeight - oldChat.scrollTop - oldChat.clientHeight < 24;
    const players = Array.isArray(state.players) ? state.players : [];
    const messages = Array.isArray(state.messages) ? state.messages : [];
    const ended = state.phase === 'ended_city' || state.phase === 'ended_mafia';
    const roleText = state.your_role ? `<p><b>Sizning rolingiz:</b> ${esc(state.your_role)}</p>` : '';
    const list = players.map(p => `<li>${esc(p.name)}${p.alive ? '' : ' · o‘yindan chiqdi'}${ended && p.role ? ' · ' + esc(p.role) : ''}${p.id === state.you_id ? ' · siz' : ''}</li>`).join('');
    let controls = '';

    if (state.phase === 'lobby') {
      controls = state.is_host
        ? `<p>${players.length < 4 ? 'Boshlash uchun kamida 4 o‘yinchi kerak.' : 'Barcha tayyor bo‘lsa, o‘yinni boshlang.'}</p>${btn('mafiaStart','O‘yinni boshlash','main')}`
        : '<p>Xona egasi o‘yinni boshlashini kuting.</p>';
    } else if (!ended && !state.you_alive) {
      controls = '<p>Siz o‘yindan chiqdingiz. Qolgan raundni kuzating.</p>';
    } else if (state.phase === 'night' && (!['Mafia', 'Shifokor', 'Detektiv'].includes(state.your_role) || state.you_voted)) {
      controls = state.you_voted ? '<p>Tanlovingiz saqlandi. Boshqa maxsus rollarni kuting.</p>' : '<p>Tun davom etyapti. Sizning navbatingiz emas.</p>';
    } else if (state.phase === 'day' && state.you_voted) {
      controls = '<p>Ovozingiz saqlandi. Boshqa o‘yinchilarni kuting.</p>';
    } else if (state.phase === 'night' || state.phase === 'day') {
      const mafiaIds = Array.isArray(state.mafia_ids) ? state.mafia_ids : [];
      const canSaveSelf = state.phase === 'night' && state.your_role === 'Shifokor';
      const targets = players.filter(p => p.alive && (canSaveSelf || p.id !== state.you_id) && !(state.phase === 'night' && state.your_role === 'Mafia' && mafiaIds.includes(p.id)));
      const prompt = state.phase === 'day' ? 'Kimni Mafia deb gumon qilasiz?' : state.your_role === 'Mafia' ? 'Tunda kimni nishonga olasiz?' : state.your_role === 'Shifokor' ? 'Kimni hujumdan saqlaysiz?' : 'Kimning rolini tekshirasiz?';
      controls = `<p>${prompt}</p><div class="row">${targets.map(p => `<button data-a="mafiaAction" data-target="${esc(p.id)}">${state.phase === 'day' ? 'Ovoz: ' : ''}${esc(p.name)}</button>`).join('') || '<span class="mut">O‘yinchi qolmadi.</span>'}</div>`;
    } else {
      controls = btn('mafiaMenu','Yangi o‘yin','main');
    }

    const detectiveResult = state.detective_result ? `<p><b>Detektiv tekshiruvi:</b> ${esc(state.detective_result.name)} — ${state.detective_result.is_mafia ? 'Mafia' : 'Mafia emas'}.</p>` : '';
    const chat = ['lobby', 'day'].includes(state.phase)
      ? `<h4>O‘yinchilar chati</h4><div id="mafiaChat" class="mafia-chat" aria-live="polite">${messages.length ? messages.map(m => `<div class="mafia-chat-message"><time>${esc(new Date(m.created_at).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }))}</time><b>${esc(m.name)}</b><br>${esc(m.text)}</div>`).join('') : '<p class="mut">Hali xabar yo‘q. Kunduzi muloyim muhokama qiling.</p>'}</div>${state.you_alive ? `<label>Xabar<input id="mafiaMessage" maxlength="300" placeholder="Fikringizni yozing"></label>${btn('mafiaSend','Yuborish','main')}` : '<p class="mut">O‘yindan chiqqanlar chatga xabar yoza olmaydi.</p>'}`
      : '<p class="mut">Chat kunduzi ochiladi. Tunda maxfiy rollar navbatini bajaring.</p>';
    view.innerHTML = mafiaBox(`<div class="row">${btn('mafiaMenu','← Mafia')}${btn('mafiaRefresh','Yangilash')}</div><h3>Online Mafia · ${phaseText(state.phase)}</h3><p>Xona kodi: <b>${esc(state.code || code)}</b> · Raund ${+state.round || 0}</p>${roleText}${detectiveResult}<p>${state.phase === 'night' ? 'Mafia, Shifokor va Detektivning tungi tanlovi maxfiy.' : state.phase === 'day' ? 'Chatda muhokama qiling, so‘ng shubhali o‘yinchiga ovoz bering.' : ''}</p>${controls}<h4>O‘yinchilar (${players.length})</h4><ul>${list}</ul>${chat}`);
    const newChat = $('#mafiaChat');
    if (newChat) newChat.scrollTop = wasAtBottom ? newChat.scrollHeight : Math.min(oldScroll, newChat.scrollHeight);
    const newInput = $('#mafiaMessage');
    if (newInput) {
      newInput.value = draft;
      if (focused) { newInput.focus(); newInput.setSelectionRange(caret, caret); }
    }
  }

  async function refreshRoom(showErrors = false) {
    const code = get('mafia_room', '');
    if (!code) return entryPage('Xona kodi yo‘q. Yangi xona yarating yoki kodni kiriting.');
    try {
      const result = await api('rpc/hub_mafia_state', 'POST', { p_code: code });
      const state = result && result.hub_mafia_state ? result.hub_mafia_state : result;
      renderRoom(state, code);
      if (state.phase === 'ended_city' || state.phase === 'ended_mafia') stopRoomPolling();
    } catch (error) {
      if (showErrors) entryPage(error.message || 'Xonani ochib bo‘lmadi.');
    }
  }

  function beginPolling() {
    stopRoomPolling();
    refreshRoom(true);
    pollTimer = setInterval(() => refreshRoom(false), 3000);
  }

  act.mafiaOnline = () => entryPage();
  act.mafiaMenu = () => show('Mafia');
  act.mafiaOffline = () => {
    stopRoomPolling();
    view.innerHTML = box(`<div class="row">${btn('mafiaMenu','← Mafia')}</div>`) + offlineGamesPage();
  };
  act.mafiaCards = () => { stopRoomPolling(); view.innerHTML = mafiaCardsPage(); };
  act.mafiaBuildCards = () => {
    cardDeck = makeRoleDeck($('#mafiaCardCount')?.value);
    const output = $('#mafiaPrintableCards');
    if (output) output.innerHTML = renderCardPages(cardDeck);
  };
  act.mafiaPrintCards = () => window.print();

  act.mafiaCreate = async button => {
    const name = ($('#mOnlineName')?.value || '').trim();
    if (!name) return alert('Ismingizni kiriting.');
    button.disabled = true;
    try {
      const result = await api('rpc/hub_mafia_create_room', 'POST', { p_name: name });
      const data = result && result.hub_mafia_create_room ? result.hub_mafia_create_room : result;
      if (!data || !data.code) throw Error('Xona kodi qaytmadi. mafia-online.sql o‘rnatilganini tekshiring.');
      set('mafia_room', data.code);
      beginPolling();
    } catch (error) {
      alert(error.message || 'Xona yaratilmadi.');
      button.disabled = false;
    }
  };

  act.mafiaJoin = async button => {
    const name = ($('#mOnlineName')?.value || '').trim();
    const code = ($('#mOnlineCode')?.value || '').trim().toUpperCase();
    if (!name || !code) return alert('Ismingiz va xona kodini kiriting.');
    button.disabled = true;
    try {
      await api('rpc/hub_mafia_join_room', 'POST', { p_code: code, p_name: name });
      set('mafia_room', code);
      beginPolling();
    } catch (error) {
      alert(error.message || 'Xonaga qo‘shilmadi.');
      button.disabled = false;
    }
  };

  act.mafiaStart = async button => {
    button.disabled = true;
    try {
      await api('rpc/hub_mafia_start', 'POST', { p_code: get('mafia_room', '') });
      await refreshRoom(true);
    } catch (error) {
      alert(error.message || 'O‘yin boshlanmadi.');
      button.disabled = false;
    }
  };

  act.mafiaAction = async button => {
    button.disabled = true;
    try {
      await api('rpc/hub_mafia_action', 'POST', {
        p_code: get('mafia_room', ''),
        p_target: button.dataset.target
      });
      await refreshRoom(true);
    } catch (error) {
      alert(error.message || 'Ovoz saqlanmadi.');
      button.disabled = false;
    }
  };

  act.mafiaRefresh = () => refreshRoom(true);
  act.mafiaSend = async button => {
    const input = $('#mafiaMessage');
    const message = (input?.value || '').trim();
    if (!message) return alert('Avval xabar yozing.');
    button.disabled = true;
    try {
      await api('rpc/hub_mafia_send', 'POST', { p_code: get('mafia_room', ''), p_message: message });
      if (input) input.value = '';
      await refreshRoom(true);
    } catch (error) {
      alert(error.message || 'Xabar yuborilmadi.');
      button.disabled = false;
    }
  };

  if (typeof tab === 'string') show(tab);
})();
