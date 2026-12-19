/* Online room UI. Private roles and votes are returned only by the secured SQL RPCs. */
(function () {
  const originalGamesPage = pages['O‘yinlar'];
  let pollTimer = null;

  function stopRoomPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  const previousShow = show;
  show = function (name) {
    stopRoomPolling();
    previousShow(name);
  };

  function offlineGamesPage() {
    return box(`<h3>Mafia · bitta telefonda</h3>
      <details><summary>Qanday o‘ynaladi?</summary><ol>
        <li>Har bir o‘yinchi uchun alohida ism yozing; kamida 4 kishi kerak.</li>
        <li>Telefonni navbat bilan oling. Har kim faqat o‘z rolini ko‘rib, keyin yashiradi.</li>
        <li>Tunda Mafia nishon tanlaydi; Doktor bir kishini saqlaydi; Detektiv gumondorni tekshiradi.</li>
        <li>Kunduzi hamma muhokama qilib ovoz beradi. Shahar barcha Mafia a’zolarini topsa yutadi.</li>
      </ol><p>Rollar telefonda navbat bilan ko‘rsatiladi. Boshqalar ekranga qaramasin.</p></details>
      <label>O‘yinchilar ismi · har qatorda bittadan<textarea id="names" rows="5">Ali\nVali\nMadina\nAziza\nSardor\nLola</textarea></label>
      ${btn('mstart','Mafia o‘yinini boshlash','main')}`) +
      box(`<h3>Alias / Taboo · ikki jamoa</h3>
      <details><summary>Qanday o‘ynaladi?</summary><ol>
        <li>O‘yinchilarni 2 jamoaga bo‘ling. Bir jamoa navbat bilan tushuntiradi.</li>
        <li>So‘zni inglizcha izohlang; kartadagi taqiqlangan so‘zlarni va uning tarjimasini aytmang.</li>
        <li>Jamoangiz topsa “Topildi +1”ni bosing; bilmasangiz “O‘tkazish −1”.</li>
        <li>Har navbat 1 daqiqa. Jamoalar almashadi; 20 ballga birinchi yetgan jamoa yutadi.</li>
      </ol><p>Yangi so‘zlarni yozib boring va keyin gaplarda ishlatib ko‘ring.</p></details>
      ${btn('astart','Alias o‘yinini boshlash','main')}`);
  }

  pages['O‘yinlar'] = () =>
    box(`<h3>Mafia</h3><p>Yashirin rollar bilan muhokama va ovoz berish o‘yini.</p><details><summary>Qisqa qoida</summary><p>Kamida 4 kishi. Mafia tunda nishon tanlaydi, kunduzi hamma gumonini aytib ovoz beradi. Shaharning maqsadi Mafia’ni topish.</p></details><div class="row">${btn('mafiaOffline','Offline · bitta telefon','main')}${btn('mafiaOnline','Online · alohida telefonlar')}</div>`) +
    box(`<h3>Alias / Taboo</h3><p>Inglizcha ta’riflab, jamoangizga so‘zni topdiring. Ikki jamoa, bir daqiqalik navbatlar.</p><details><summary>Qisqa qoida</summary><p>So‘zning o‘zini va taqiqlangan so‘zlarni aytmang. To‘g‘ri javob uchun +1, o‘tkazib yuborish uchun −1. Birinchi bo‘lib 20 ball yig‘gan jamoa yutadi.</p></details>${btn('mafiaOffline','Offline o‘yinlarni ochish','main')}`);

  function entryPage(message = '') {
    stopRoomPolling();
    if (!get('token', '')) {
      view.innerHTML = box(`<h3>Online Mafia</h3><p>Online xona uchun avval Google orqali kiring.</p><div class="row">${btn('gologin','Google orqali kirish','main')}${btn('mafiaMenu','Orqaga')}</div>`);
      return;
    }
    const meta = me && me.user_metadata || {};
    const defaultName = (meta.full_name || meta.name || '').slice(0, 24);
    const savedCode = get('mafia_room', '');
    view.innerHTML = box(`<div class="row">${btn('mafiaMenu','← O‘yinlar')}</div><h3>Online Mafia</h3><p>Hamma o‘yinchi Google hisobiga kirib, xona kodini kiritadi. Rollar va ovozlar serverda yashirin saqlanadi.</p>${message ? `<p class="mut">${esc(message)}</p>` : ''}<label>O‘yinchi ismi<input id="mOnlineName" maxlength="24" value="${esc(defaultName)}" placeholder="Ismingiz"></label><div class="row">${btn('mafiaCreate','Xona yaratish','main')}</div><label>Xona kodi<input id="mOnlineCode" maxlength="10" autocapitalize="characters" value="${esc(savedCode)}" placeholder="10 belgili kod"></label><div class="row">${btn('mafiaJoin','Xonaga qo‘shilish')}</div>`);
  }

  const phaseText = phase => ({
    lobby: 'Kutish xonasi', night: 'Tun · Mafia ovozi', day: 'Kun · Ovoz berish',
    ended_city: 'Shahar g‘alaba qildi', ended_mafia: 'Mafia g‘alaba qildi'
  }[phase] || 'Xona');

  function renderRoom(state, code) {
    if (tab !== 'O‘yinlar') return;
    const players = Array.isArray(state.players) ? state.players : [];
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
    } else if ((state.phase === 'night' && state.your_role !== 'Mafia') || (state.phase === 'night' && state.you_voted)) {
      controls = state.you_voted ? '<p>Ovozingiz saqlandi. Boshqa Mafia o‘yinchilarini kuting.</p>' : '<p>Tun davom etyapti. Sizning navbatingiz emas.</p>';
    } else if (state.phase === 'day' && state.you_voted) {
      controls = '<p>Ovozingiz saqlandi. Boshqa o‘yinchilarni kuting.</p>';
    } else if (state.phase === 'night' || state.phase === 'day') {
      const mafiaIds = Array.isArray(state.mafia_ids) ? state.mafia_ids : [];
      const targets = players.filter(p => p.alive && p.id !== state.you_id && (state.phase !== 'night' || !mafiaIds.includes(p.id)));
      controls = `<p>${state.phase === 'night' ? 'Kimni nishonga olasiz?' : 'Kimga ovoz berasiz?'}</p><div class="row">${targets.map(p => `<button data-a="mafiaAction" data-target="${esc(p.id)}">${esc(p.name)}</button>`).join('') || '<span class="mut">Nishon qolmadi.</span>'}</div>`;
    } else {
      controls = btn('mafiaMenu','Yangi o‘yin','main');
    }

    view.innerHTML = box(`<div class="row">${btn('mafiaMenu','← O‘yinlar')}${btn('mafiaRefresh','Yangilash')}</div><h3>Online Mafia · ${phaseText(state.phase)}</h3><p>Xona kodi: <b>${esc(state.code || code)}</b> · Raund ${+state.round || 0}</p>${roleText}<p>${state.phase === 'night' ? 'Mafia tanlovi boshqalarga ko‘rsatilmaydi.' : state.phase === 'day' ? 'Barcha tirik o‘yinchilar ovoz beradi.' : ''}</p>${controls}<h4>O‘yinchilar (${players.length})</h4><ul>${list}</ul>`);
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
  act.mafiaMenu = () => show('O‘yinlar');
  act.mafiaOffline = () => {
    stopRoomPolling();
    view.innerHTML = box(`<div class="row">${btn('mafiaMenu','← O‘yinlar')}</div>`) + offlineGamesPage();
  };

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
})();
