/* Media library: category search, safe embeds, levels, descriptions and learning prompts. */
(function () {
  let items = [];
  const featuredPodcasts = [
    {
      title: 'Social media and language learning — British Council English Podcast',
      type: 'Podcast',
      cefr_level: 'B1–B2',
      description: 'Rasmiy British Council podkasti. B1–B2 uchun tavsiya (rasmiy CEFR belgisi emas). Tinglab, 3 ta yangi so‘z va qisqa xulosa yozing.',
      url: 'https://www.youtube.com/watch?v=--NqGw9rfNA'
    },
    {
      title: 'How do you learn to speak a language? — BBC 6 Minute English',
      type: 'Podcast',
      cefr_level: 'B1–B2',
      description: 'BBC Learning English’ning qisqa tinglash mashqi. B1–B2 uchun tavsiya (rasmiy CEFR belgisi emas); transkript va so‘zlarni qayta aytib mashq qiling.',
      url: 'https://www.youtube.com/watch?v=wkjSBC-_bDA'
    }
  ];

  function youtubeId(raw) {
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      let id = '';
      if (host === 'youtu.be') id = u.pathname.slice(1);
      else if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
        if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
        else if (/^\/(embed|shorts)\//.test(u.pathname)) id = u.pathname.split('/')[2] || '';
      }
      return /^[\w-]{11}$/.test(id) ? id : '';
    } catch { return ''; }
  }

  function renderItem(item) {
    const url = web(item.url || item.media_url || item.link || item.video_url);
    const path = url.split('?')[0].toLowerCase();
    const videoId = youtubeId(url);
    let player = '';
    if (videoId) {
      player = `<iframe class="media-player" src="https://www.youtube-nocookie.com/embed/${esc(videoId)}?cc_load_policy=1&rel=0" title="${esc(item.title || 'Video')}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe><p><a class="btn" href="https://www.youtube.com/watch?v=${esc(videoId)}" target="_blank" rel="noopener">YouTube’da alohida ochish</a></p>`;
    } else if (/\.(mp4|webm|mov)$/.test(path)) {
      player = `<video class="media-player" controls preload="metadata" src="${esc(url)}"></video>`;
    } else if (/\.(mp3|m4a|wav|ogg|aac)$/.test(path)) {
      player = `<audio class="media-audio" controls preload="metadata" src="${esc(url)}"></audio>`;
    } else if (url) {
      player = `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Rasmiy sahifada ochish</a>`;
    }
    const level = item.cefr_level ? ` · ${esc(item.cefr_level)}` : '';
    const captionUrl = web(item.caption_url);
    return box(`<span class="media-tag">${esc(item.type || item.category || 'Media')}${level}</span>
      <h3>${esc(item.title || item.name || 'Nomsiz')}</h3>
      ${item.description ? `<p>${esc(item.description)}</p>` : ''}
      ${player}
      ${captionUrl ? `<p><a href="${esc(captionUrl)}" target="_blank" rel="noopener">Subtitr / transkriptni ochish</a></p>` : ''}
      <details><summary>Ko‘rish yoki tinglash mashqi</summary><ol>
        <li>Yangi 3 ta inglizcha so‘zni yozib oling.</li>
        <li>Mazmunini inglizcha 2–3 gap bilan aytib bering.</li>
        <li>Suhbatdoshingizga bitta savol bering.</li>
      </ol></details>`);
  }

  function filterItems() {
    const category = $('#mediaFilter')?.value || '';
    const level = $('#mediaLevelFilter')?.value || '';
    const query = ($('#mediaSearch')?.value || '').trim().toLowerCase();
    document.querySelectorAll('[data-media-card]').forEach(card => {
      const cardCategory = card.dataset.category || '';
      const cardLevel = card.dataset.level || '';
      const searchable = `${card.dataset.title || ''} ${card.dataset.description || ''}`;
      card.hidden = !!((category && category !== cardCategory) ||
        (level && level !== cardLevel) ||
        (query && !searchable.includes(query)));
    });
  }

  pages.Media = async () => {
    view.innerHTML = box('Media yuklanmoqda…');
    try { items = [...await db('hub_media'), ...await db('media_items')]; }
    catch { items = []; }
    if (tab !== 'Media') return;
    const existingVideoIds = new Set(items.map(item => youtubeId(web(item.url || item.media_url || item.link || item.video_url))).filter(Boolean));
    items.push(...featuredPodcasts.filter(item => !existingVideoIds.has(youtubeId(item.url))));
    if (!items.length) {
      view.innerHTML = box('Katalog hozircha bo‘sh. Admin Movie, Cartoon, Anime yoki Podcast qo‘shishi mumkin.');
      return;
    }
    const categories = [...new Set(items.map(item => String(item.type || item.category || 'Media')))].sort();
    const levels = ['A1–A2', 'B1–B2', 'C1'];
    view.innerHTML = box(`<h3>Movie · Cartoon · Anime · Podcast</h3>
      <input id="mediaSearch" type="search" placeholder="Nomi bo‘yicha izlash">
      <select id="mediaFilter" aria-label="Media turi"><option value="">Barcha turlar</option>${categories.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('')}</select>
      <select id="mediaLevelFilter" aria-label="CEFR darajasi"><option value="">Barcha darajalar</option>${levels.map(level => `<option value="${esc(level)}">${esc(level)}</option>`).join('')}<option value="unrated">Darajasi belgilanmagan</option></select>
      <p class="mut">Tur va CEFR darajasi bo‘yicha saralang. Admin qo‘shgan har bir materialga daraja belgilanadi; subtitr bo‘lsa, uni yoqib ko‘ring.</p>`) +
      items.map(item => `<article class="media-filter-card" data-media-card data-category="${esc(String(item.type || item.category || 'Media'))}" data-level="${esc(String(item.cefr_level || 'unrated'))}" data-title="${esc(String(item.title || item.name || '').toLowerCase())}" data-description="${esc(String(item.description || '').toLowerCase())}">${renderItem(item)}</article>`).join('');
    filterItems();
  };

  document.addEventListener('input', event => {
    if (event.target.id === 'mediaSearch') filterItems();
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'mediaFilter' || event.target.id === 'mediaLevelFilter') filterItems();
  });

  act.media = async button => {
    const title = $('#title')?.value.trim();
    const file = $('#file')?.files[0];
    let url = web($('#url')?.value.trim());
    if (!title || (!url && !file)) return alert('Nom yozing va fayl tanlang yoki ruxsatli havola kiriting.');
    if (file && file.size > 50 * 1048576) return alert('Fayl 50 MB dan katta. Ruxsatli havola kiriting.');
    button.disabled = true;
    button.textContent = 'Yuklanmoqda…';
    try {
      if (file) {
        const extension = file.name.split('.').pop().replace(/\W/g, '').toLowerCase();
        const objectName = Date.now() + '.' + extension;
        const response = await fetch(SB + '/storage/v1/object/hub-media/' + objectName, {
          method: 'POST',
          headers: { apikey: KEY, Authorization: 'Bearer ' + get('token', ''), 'Content-Type': file.type || 'application/octet-stream' },
          body: file
        });
        if (!response.ok) throw Error((await response.json().catch(() => ({}))).message || response.status);
        url = SB + '/storage/v1/object/public/hub-media/' + objectName;
      }
      await api('hub_media', 'POST', {
        title,
        url,
        type: $('#kind').value,
        cefr_level: $('#mediaLevel')?.value || null,
        description: $('#mediaDescription')?.value.trim() || null,
        caption_url: web($('#captionUrl')?.value.trim() || '') || null
      });
      admin();
    } catch (error) {
      alert(error.message || 'Media qo‘shilmadi. media-library.sql ishga tushirilganini tekshiring.');
      button.disabled = false;
      button.textContent = 'Qo‘shish';
    }
  };
})();
