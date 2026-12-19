/* Load this after the existing inline script in index.html. */
(function () {
  // Premium opens the provided Telegram chat. Do not send a user's email in the draft.
  act.buy = function (button) {
    const plan = button && button.dataset ? button.dataset.m || '' : '';
    const text = 'Salom! Stanford EDU Hub Premium olmoqchiman.' + (plan ? ' Tarif: ' + plan + '.' : '');
    window.open('https://t.me/usmonov_1510?text=' + encodeURIComponent(text), '_blank', 'noopener');
  };

  // Bound the network wait so a mobile connection cannot leave grading spinning forever.
  cefrGrade = async function (prompt) {
    const token = get('token', '');
    if (!token) {
      const error = Error('Baholash uchun avval Google orqali kiring');
      error.fatal = true;
      throw error;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(SB + '/functions/v1/speaking-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: KEY,
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify({ mode: 'grade', messages: [{ role: 'user', text: prompt }] }),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 404) {
        const error = Error(response.status === 401 ? 'Qayta kiring (Google orqali)' : 'AI server hali ulanmagan');
        error.fatal = true;
        throw error;
      }
      if (!response.ok || !data.reply) throw Error(data.error || ('Xato ' + response.status));
      return data.reply;
    } catch (error) {
      if (controller.signal.aborted) throw Error('AI 18 soniyada javob bermadi. Internetni tekshirib, qayta baholang.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  };

  // Cache the app shell for offline return visits. Cloud features still need internet.
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  document.addEventListener('click', event => {
    const item = event.target.closest('#nav button');
    if (item) item.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
})();
