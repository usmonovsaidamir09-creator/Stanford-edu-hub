/* Four-person English conversation lobby with chat, CEFR/IELTS prompts and Jitsi audio/video. */
(function () {
  const ROOM_KEY = 'live_room';
  let pollTimer = null;
  let polling = false;
  let renderedMessages = '';

  const prompts = {
    'CEFR A1–A2': [
      'What do you usually do after school or work?',
      'Tell us about your favourite meal. How do you make it?',
      'Describe a place in your town that you like.',
      'What did you do last weekend?'
    ],
    'CEFR B1–B2': [
      'Do you think students learn better alone or in groups? Why?',
      'Describe a challenge you solved and what you learned from it.',
      'How has technology changed the way people communicate?',
      'What is one change you would make to your school or town?'
    ],
    'CEFR C1': [
      'Should social media platforms be responsible for the news people see?',
      'How can cities balance economic growth with protecting the environment?',
      'Does convenience usually improve people’s lives? Give an example.'
    ],
    'IELTS Part 1': [
      'Do you enjoy spending time with friends?',
      'What kind of music do you usually listen to?',
      'How often do you use public transport?'
    ],
    'IELTS Part 2': [
      'Describe a film or programme you enjoyed. Say what it was, who you watched it with, and why you liked it.',
      'Describe a person who taught you something useful. Say what they taught you and how it helped you.',
      'Describe a place you would like to visit. Say where it is, what you would do there, and why you chose it.'
    ],
    'IELTS Part 3': [
      'Why do some people prefer watching films at home while others go to a cinema?',
      'Should schools teach students how to use technology responsibly?',
      'How can communities encourage young people to read more?'
    ]
  };

  const stopPolling = () => {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  };

  const beforeShow = show;
  show = function (name) {
    stopPolling();
    polling = false;
    renderedMessages = '';
    beforeShow(name);
  };

  function entryPage(message = '') {
    stopPolling();
    if (!get('token', '')) {
      view.innerHTML = box(`<h3>Jonli inglizcha suhbat</h3><p>Xona yaratish yoki unga kirish uchun Google orqali kiring.</p>${message ? `<p class="mut">${esc(message)}</p>` : ''}<div class="row">${btn('gologin', 'Google orqali kirish', 'main')}${btn('liveLobby', 'Yopish')}</div>`);
      return;
    }
    const meta = me && me.user_metadata || {};
    const name = (meta.full_name || meta.name || '').slice(0, 24);
    const savedCode = get(ROOM_KEY, '');
    view.innerHTML = box(`<h3>Jonli inglizcha suhbat</h3><p>Bir xonada 4 kishigacha kuting, savol tanlab suhbatlashing va xona boshlangach ovoz/kamerani yoqing. Kutish paytida ham chat ishlaydi.</p>${message ? `<p class="mut">${esc(message)}</p>` : ''}<label>Ismingiz<input id="liveName" maxlength="24" value="${esc(name)}" placeholder="Ismingiz"></label><div class="row">${btn('liveCreate', 'Yangi xona yaratish', 'main')}</div><label>Xona kodi<input id="liveCode" maxlength="8" autocapitalize="characters" value="${esc(savedCode)}" placeholder="8 belgili kod"></label><div class="row">${btn('liveJoin', 'Xonaga qo‘shilish')}</div>${savedCode ? `<hr><p>Oldingi xonangiz: <b>${esc(savedCode)}</b></p><div class="row">${btn('liveResume', 'Xonaga qaytish', 'main')}${btn('liveForget', 'Kodni unutish')}</div>` : ''}<p class="mut">Suhbatni xona egasi kamida 2 kishi bo‘lganda boshlaydi. Eng ko‘pi bilan 4 kishi kiradi.</p>`);
  }

  pages['Jonli xona'] = () => { entryPage(); return null; };

  function makeRoomShell() {
    view.innerHTML = box(`<div id="liveRoomPanel">
      <div class="row">${btn('liveLobby', '← Jonli xonalar')}${btn('liveRefresh', 'Yangilash')}${btn('liveCopy', 'Kodni nusxalash')}</div>
      <h3>Jonli xona · <span id="liveStatus">Yuklanmoqda…</span></h3>
      <p>Xona kodi: <b id="liveRoomCode"></b> · Ishtirokchilar: <b id="liveCount">0/4</b></p>
      <ul id="livePlayers" class="live-player-list"></ul>
      <div id="liveHostControls"></div>
      <div id="liveMeetingWrap"></div>
    </div>`)
      + box(`<h3>Suhbat savollari</h3><p>Bo‘limni tanlang. Savol chatga yuboriladi va hamma ko‘radi.</p><div class="row"><select id="liveQuestionCategory" aria-label="Savollar bo‘limi">${Object.keys(prompts).map(x => `<option>${esc(x)}</option>`).join('')}</select>${btn('liveAsk', 'Savol tanlash')}</div>`)
      + box(`<h3>Umumiy chat</h3><div id="liveMessages" class="live-messages" aria-live="polite"></div><label>Xabar yozing<input id="liveMessageText" maxlength="500" placeholder="Inglizcha yoki o‘zbekcha yozing"></label><div class="row">${btn('liveSend', 'Yuborish', 'main')}${btn('liveLeave', 'Xonadan chiqish')}</div><p class="mut">Kamera va mikrofon Jitsi oynasida alohida ruxsat so‘rashi mumkin.</p>`);
    renderedMessages = '';
  }

  function renderMessages(messages) {
    const target = $('#liveMessages');
    if (!target) return;
    const snapshot = JSON.stringify(messages || []);
    if (snapshot === renderedMessages) return;
    const nearBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 40;
    target.innerHTML = (messages || []).map(message => {
      const time = message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      return `<div class="live-message"><b>${esc(message.name || 'Foydalanuvchi')}</b><span class="live-message-time">${esc(time)}</span><div>${esc(message.body || '')}</div></div>`;
    }).join('') || '<p class="mut">Hozircha xabar yo‘q. Birinchi savolni yuboring.</p>';
    renderedMessages = snapshot;
    if (nearBottom) target.scrollTop = target.scrollHeight;
  }

  function renderRoom(state, code) {
    if (tab !== 'Jonli xona') return;
    if (!$('#liveRoomPanel')) makeRoomShell();
    const players = Array.isArray(state.players) ? state.players : [];
    $('#liveRoomCode').textContent = state.code || code;
    $('#liveCount').textContent = `${players.length}/4`;
    $('#liveStatus').textContent = state.status === 'live' ? 'Suhbat boshlandi' : state.status === 'closed' ? 'Xona yopildi' : 'Kutish xonasi';
    $('#livePlayers').innerHTML = players.map(player => `<li>${esc(player.name)}${player.host ? ' · xona egasi' : ''}${player.id === state.you_id ? ' · siz' : ''}<span class="live-presence ${player.online ? 'online' : ''}">${player.online ? 'onlayn' : 'uzoqda'}</span></li>`).join('');
    const controls = $('#liveHostControls');
    if (state.status === 'lobby') {
      if (state.is_host) {
        controls.innerHTML = `<p>${players.length < 2 ? 'Suhbatni boshlash uchun yana kamida 1 kishi kerak.' : 'Tayyor bo‘lsangiz, suhbatni boshlang.'}</p>${btn('liveStart', 'Suhbatni boshlash', 'main')}`;
        const start = controls.querySelector('[data-a="liveStart"]');
        if (start) start.disabled = players.length < 2;
      } else {
        controls.innerHTML = '<p>Xona egasi suhbatni boshlashini kuting. Kutish paytida chat va savollar bo‘limidan foydalanishingiz mumkin.</p>';
      }
    } else {
      controls.innerHTML = '<p>Ovozli/video suhbat uchun oynadagi mikrofon va kamera tugmalaridan foydalaning.</p>';
    }

    const meeting = $('#liveMeetingWrap');
    if (state.status === 'live' && !$('#liveMeetingFrame')) {
      const meetingName = 'StanfordEDUHubLive' + String(state.code || code).replace(/[^A-Z0-9]/gi, '');
      const meetingUrl = 'https://meet.jit.si/' + encodeURIComponent(meetingName);
      meeting.innerHTML = `<div class="live-meeting"><iframe id="liveMeetingFrame" title="Jonli suhbat" src="${esc(meetingUrl)}" allow="camera; microphone; fullscreen; display-capture; autoplay" referrerpolicy="no-referrer"></iframe></div><p><a class="btn" href="${esc(meetingUrl)}" target="_blank" rel="noopener">Jitsi’ni alohida oynada ochish</a></p>`;
    } else if (state.status !== 'live' && $('#liveMeetingFrame')) {
      meeting.innerHTML = '';
    }
    renderMessages(state.messages);
  }

  async function refreshRoom(showErrors = false) {
    const code = get(ROOM_KEY, '');
    if (!code) return entryPage('Xona kodi topilmadi. Yangi xona yarating yoki kodni kiriting.');
    if (polling) return;
    polling = true;
    try {
      const result = await api('rpc/hub_live_state', 'POST', { p_code: code });
      const state = result && result.hub_live_state ? result.hub_live_state : result;
      if (state.status === 'closed') {
        stopPolling();
        set(ROOM_KEY, '');
        return entryPage('Bu xona yopilgan. Yangi xona yarating.');
      }
      renderRoom(state, code);
    } catch (error) {
      if (showErrors) entryPage(error.message || 'Xonani ochib bo‘lmadi. live-room.sql o‘rnatilganini tekshiring.');
    } finally {
      polling = false;
    }
  }

  function beginPolling() {
    stopPolling();
    refreshRoom(true);
    pollTimer = setInterval(() => refreshRoom(false), 4500);
  }

  async function rpc(path, body) {
    const result = await api('rpc/' + path, 'POST', body);
    return result && result[path] ? result[path] : result;
  }

  act.liveLobby = () => entryPage();
  act.liveForget = () => { set(ROOM_KEY, ''); entryPage(); };
  act.liveResume = () => beginPolling();
  act.liveRefresh = () => refreshRoom(true);
  act.liveCopy = async () => {
    const code = $('#liveRoomCode')?.textContent || get(ROOM_KEY, '');
    if (!code) return;
    try { await navigator.clipboard.writeText(code); alert('Xona kodi nusxalandi.'); }
    catch { prompt('Xona kodini nusxalang:', code); }
  };

  act.liveCreate = async button => {
    const name = ($('#liveName')?.value || '').trim();
    if (!name) return alert('Ismingizni yozing.');
    button.disabled = true;
    try {
      const data = await rpc('hub_live_create_room', { p_name: name });
      if (!data || !data.code) throw Error('Xona kodi qaytmadi. live-room.sql o‘rnatilganini tekshiring.');
      set(ROOM_KEY, data.code);
      beginPolling();
    } catch (error) {
      alert(error.message || 'Xona yaratilmadi.');
      button.disabled = false;
    }
  };

  act.liveJoin = async button => {
    const name = ($('#liveName')?.value || '').trim();
    const code = ($('#liveCode')?.value || '').trim().toUpperCase();
    if (!name || !code) return alert('Ismingiz va xona kodini kiriting.');
    button.disabled = true;
    try {
      await rpc('hub_live_join_room', { p_code: code, p_name: name });
      set(ROOM_KEY, code);
      beginPolling();
    } catch (error) {
      alert(error.message || 'Xonaga qo‘shilmadi.');
      button.disabled = false;
    }
  };

  act.liveStart = async button => {
    button.disabled = true;
    try {
      await rpc('hub_live_start', { p_code: get(ROOM_KEY, '') });
      await refreshRoom(true);
    } catch (error) {
      alert(error.message || 'Suhbat boshlanmadi.');
      button.disabled = false;
    }
  };

  act.liveSend = async button => {
    const input = $('#liveMessageText');
    const body = (input?.value || '').trim();
    if (!body) return;
    button.disabled = true;
    try {
      await rpc('hub_live_send', { p_code: get(ROOM_KEY, ''), p_message: body });
      if (input && input.value.trim() === body) input.value = '';
      await refreshRoom(false);
    } catch (error) {
      alert(error.message || 'Xabar yuborilmadi.');
    } finally {
      button.disabled = false;
    }
  };

  act.liveAsk = async button => {
    const category = $('#liveQuestionCategory')?.value;
    const list = prompts[category] || [];
    if (!list.length) return;
    const question = list[Math.random() * list.length | 0];
    button.disabled = true;
    try {
      await rpc('hub_live_send', { p_code: get(ROOM_KEY, ''), p_message: `📚 ${category}: ${question}` });
      await refreshRoom(false);
    } catch (error) {
      alert(error.message || 'Savol yuborilmadi.');
    } finally {
      button.disabled = false;
    }
  };

  act.liveLeave = async () => {
    const code = get(ROOM_KEY, '');
    stopPolling();
    if (code) {
      try { await rpc('hub_live_leave', { p_code: code }); }
      catch (error) { console.warn('Jonli xonadan chiqish:', error.message); }
    }
    set(ROOM_KEY, '');
    entryPage();
  };
})();
