/* CEFR Speaking Mock — mustaqil modul.
   Ishlatish: CEFRMock.mount(document.getElementById('cefr-mock'), { grade: async (prompt) => matn });
   Kerak: cefr-mock-data.js (window.CEFR_MOCKS) oldin yuklangan bo'lsin. */
(function () {
  const TIMES = { prep11: 5, speak11: 30, prep12: 5, speakPic: 45, speak12: 30, prep2: 60, speak2: 120 };
  const PARTS = [
    { key: 'p11', label: 'Part 1.1', info: '3 ta savol · tayyorgarlik 5 s · javob 30 s' },
    { key: 'p12', label: 'Part 1.2', info: 'rasm 45 s, 2 ta savol 30 s · tayyorgarlik 5 s' },
    { key: 'p2', label: 'Part 2', info: 'tayyorgarlik 1 daqiqa · javob 2 daqiqa' },
    { key: 'p3', label: 'Part 3', info: 'tayyorgarlik 1 daqiqa · javob 2 daqiqa' }
  ];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const CSS = `
.cm{--mut:#7a6a6c;color:inherit;max-width:860px;margin:0 auto}
@media(prefers-color-scheme:dark){.cm{--mut:#b8a8aa}}
.cm h2{margin:0 0 4px;font-size:1.5rem;font-weight:900;color:var(--red)}.cm h3{margin:14px 0 6px;font-size:1.1rem}.cm .mut{color:var(--mut);font-size:.9rem}
.cm .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin:12px 0}.cm .grid button{width:100%}
.cm .row{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cm .full{width:100%}
.cm .q{font-size:1.3rem;font-weight:800;margin:6px 0}.cm .pics{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.cm .pics img{flex:1 1 260px;max-width:100%;border-radius:18px}
.cm .badge{display:inline-block;padding:3px 14px;border-radius:99px;font-size:.8rem;font-weight:900;letter-spacing:.06em;color:#fff}.cm .b-prep{background:#d97706}.cm .b-speak{background:var(--red)}.cm .b-info{background:var(--green)}
.cm .timer{font-size:3.5rem;font-weight:900;text-align:center;font-variant-numeric:tabular-nums;color:var(--green);margin:6px 0}
.cm .bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.cm .bar>i{display:block;height:100%;background:linear-gradient(var(--red),#8c0b13);width:0}
.cm table.pc{width:100%;border-collapse:collapse;table-layout:fixed}.cm table.pc th,.cm table.pc td{border:1px solid var(--line);padding:8px;vertical-align:top;text-align:left}.cm table.pc ul{margin:0;padding-left:18px}
.cm textarea{min-height:90px}.cm .live{min-height:24px;color:var(--mut);font-size:.9rem;font-style:italic;margin-top:8px}
.cm .big{font-size:2.6rem;font-weight:900;color:var(--green)}.cm .crit{display:grid;grid-template-columns:140px 1fr 44px;gap:8px;align-items:center;margin:6px 0}
.cm mark{background:rgba(217,31,43,.28);color:inherit;border-radius:4px;padding:0 2px}.cm .chip{display:inline-block;font-size:.75rem;font-weight:800;padding:1px 8px;border-radius:99px;background:var(--line);margin-right:6px}
.cm .err{border-left:3px solid var(--red);padding:4px 10px;margin:8px 0}.cm .up{border-left:3px solid var(--green);padding:4px 10px;margin:8px 0}
.cm .stat{display:flex;gap:16px;flex-wrap:wrap}.cm .stat div{flex:1 1 110px;text-align:center}.cm .stat b{display:block;font-size:1.4rem}
.cm .notice{text-align:center;padding:28px 12px}.cm .notice .timer{color:#d97706}`;

  function h(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  let actx;
  function beep(freq, dur) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = freq; g.gain.value = 0.08; o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* ovoz ishlamasa, davom etamiz */ }
  }

  function buildSteps(mock, parts) {
    const s = [];
    if (parts.includes('p11')) mock.p11.forEach((q, i) => s.push({ part: 'Part 1.1', n: i + 1, total: 3, prompt: [q], prep: TIMES.prep11, speak: TIMES.speak11 }));
    if (parts.includes('p12')) mock.p12.qs.forEach((q, i) => s.push({ part: 'Part 1.2', n: i + 1, total: 3, prompt: [q], pics: i === 0 ? mock.p12.pics : null, prep: TIMES.prep12, speak: i === 0 ? TIMES.speakPic : TIMES.speak12 }));
    if (parts.includes('p2')) s.push({ part: 'Part 2', prompt: mock.p2.qs, list: true, pics: [mock.p2.pic], prep: TIMES.prep2, speak: TIMES.speak2 });
    if (parts.includes('p3')) s.push({ part: 'Part 3', card: mock.p3, prep: TIMES.prep2, speak: TIMES.speak2 });
    return s;
  }

  const WEIGHT = { 'Part 1.1': 1, 'Part 1.2': 1.5, 'Part 2': 2, 'Part 3': 2 };
  const countWords = s => (String(s).match(/[A-Za-z'’-]+/g) || []).length;
  const norm = s => String(s).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const expectedWords = it => Math.round(it.limit * 1.5); // ~90 so'z/daq: B1-B2 uchun minimal me'yor
  const coverage = it => Math.min(1.5, countWords(it.answer) / expectedWords(it));
  const levelOf = sc => sc >= 65 ? 'C1' : sc >= 51 ? 'B2' : sc >= 38 ? 'B1' : sc >= 20 ? 'A2' : 'A1 yoki javob yo\'q';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

  function gradingPrompt(partName, items) {
    const body = items.map((it, i) => `[${i + 1}] Question: ${it.question}
Allowed time: ${it.limit}s | Words spoken: ${countWords(it.answer)} | Expected at B1-B2 level: about ${expectedWords(it)} words
Answer: ${it.answer || '(no answer)'}`).join('\n\n');
    return `You are a strict, experienced CEFR / Multi-level speaking examiner in Uzbekistan. Grade ${partName} of a candidate's test. The answers are automatic speech-recognition transcripts: ignore missing punctuation, capital letters and obvious recognition glitches (homophones). Pronunciation cannot be judged from text, so do not score it.

${body}

CALIBRATION (do not inflate): 0 = no answer, 1 = A1, 2 = A2, 3 = B1, 4 = B2, 5 = C1 or higher. Half points are allowed. Most real candidates are between 2 and 4. Give 4 or more only for sustained, accurate, well-developed answers with a range of complex structures and precise vocabulary. Short, repetitive or off-topic answers must score low. ${partName === 'Part 3' ? 'Part 3 requires arguments for AND against plus a personal opinion; missing parts lower "task".' : ''}

ERRORS: list EVERY clear error you can find, up to 8 per answer. "said" must be copied EXACTLY from the candidate's answer (same words, same order). Never invent an error; if an answer has none, return an empty list. Types: tense, agreement, article, preposition, word order, plural, word choice, collocation, repetition, cohesion, missing words. "why" must be in Uzbek, max 14 words. Also give up to 3 "upgrades": basic phrases the candidate used and a more advanced alternative.

Return ONLY valid JSON, no markdown, in exactly this shape:
{"criteria":{"fluency":0,"vocabulary":0,"grammar":0,"task":0},
"notes":{"fluency":"Uzbek, 1 sentence with evidence","vocabulary":"...","grammar":"...","task":"..."},
"answers":[{"n":1,"errors":[{"type":"tense","said":"exact quote","better":"corrected","why":"Uzbek"}],"upgrades":[{"said":"basic phrase","better":"stronger phrase"}],"strength":"Uzbek, 1 short sentence"}],
"comment":"Uzbek, 2 sentences about this part",
"tips":["2 short practical tips in Uzbek"]}`;
  }

  function parseJSON(t) {
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < 0) throw new Error('JSON topilmadi');
    return JSON.parse(t.slice(a, b + 1));
  }

  let activeStop = null;
  function mount(root, opts) {
    if (activeStop) activeStop();
    opts = opts || {};
    if (!document.getElementById('cm-css')) { const s = h('style'); s.id = 'cm-css'; s.textContent = CSS; document.head.appendChild(s); }
    const MOCKS = window.CEFR_MOCKS || [];
    const wrap = h('div', 'cm'); root.innerHTML = ''; root.appendChild(wrap);
    function pic(src) {
      const im = h('img'); im.alt = 'Speaking picture';
      const tries = [src, 'cefr-img/' + src]; if (opts.imgBase) tries.push(opts.imgBase + src);
      const v = opts.v ? '?v=' + opts.v : ''; let i = 0;
      const go = () => { im.src = tries[i] + (/^https?:/.test(tries[i]) ? '' : v); };
      im.onerror = () => { if (++i < tries.length) go(); };
      go(); return im;
    }
    let selMock = 1, run = 0, curRec = null, curOn = false;
    const stopRec = () => { curOn = false; try { curRec && curRec.stop(); } catch (e) { } curRec = null; };
    activeStop = () => { run++; stopRec(); };

    function menu() {
      run++; wrap.innerHTML = '';
      wrap.append(h('h2', '', 'CEFR Speaking testlari'), h('div', 'mut', 'Testni tanlang, so\'ng qismni tanlang. Javoblar ko\'rsatilmaydi, test tugagach AI baholaydi.'));
      const grid = h('div', 'grid');
      MOCKS.forEach(m => { const b = h('button', m.id === selMock ? 'on' : '', 'Test ' + m.id); b.onclick = () => { selMock = m.id; menu(); }; grid.appendChild(b); });
      wrap.appendChild(grid);
      const box = h('div', 'box'); box.appendChild(h('h3', '', 'Test ' + selMock));
      const full = h('button', 'main full', 'To\'liq test (Part 1.1 → 3)');
      full.onclick = () => intro(['p11', 'p12', 'p2', 'p3']); box.appendChild(full);
      const row = h('div', 'row');
      PARTS.forEach(p => { const b = h('button', '', p.label); b.title = p.info; b.onclick = () => intro([p.key]); row.appendChild(b); });
      box.append(row, h('div', 'mut', PARTS.map(p => p.label + ': ' + p.info).join('\n')));
      box.lastChild.style.whiteSpace = 'pre-line'; wrap.appendChild(box);
      if (!SR) wrap.appendChild(h('div', 'mut', 'Brauzeringiz ovozni matnga o\'girmaydi (Chrome yoki Edge tavsiya etiladi). Javobni yozib kiritasiz.'));
    }

    function intro(parts) {
      const steps = buildSteps(MOCKS.find(m => m.id === selMock), parts);
      wrap.innerHTML = '';
      wrap.append(h('h2', '', 'Test ' + selMock + ' · ' + parts.map(k => PARTS.find(p => p.key === k).label).join(', ')));
      const box = h('div', 'box');
      [
        'Testni boshlash tugmasini bossangiz, avval PREPARATION (tayyorgarlik) vaqti boshlanadi, undan keyin test boshlanadi.',
        'Har bir savolda belgilangan vaqt davomida gapirasiz. Vaqt tugamaguncha keyingi savolga o\'tib bo\'lmaydi.',
        'Mikrofonga ruxsat bering va tinch joyda o\'tiring. Test tugagach javoblaringiz CEFR bo\'yicha baholanadi.'
      ].forEach(t => box.appendChild(h('p', '', '• ' + t)));
      wrap.appendChild(box);
      if (opts.canGrade && !opts.canGrade()) wrap.appendChild(h('div', 'box', '⚠ Baholash uchun avval tepadagi "Google orqali kirish" tugmasi bilan kiring. Kirmasangiz ham testni topshirish mumkin, lekin baho chiqmaydi.'));
      const row = h('div', 'row');
      const st = h('button', 'main', 'Testni boshlash'); st.onclick = () => start(steps, parts);
      const back = h('button', '', 'Orqaga'); back.onclick = menu; row.append(st, back); wrap.appendChild(row);
    }

    async function start(steps, parts) {
      const my = ++run; const alive = () => my === run;
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      // Ogohlantirish: avval tayyorgarlik, keyin test
      wrap.innerHTML = '';
      const nb = h('div', 'box notice');
      nb.append(h('span', 'badge b-info', 'DIQQAT'), h('h2', '', 'Avval tayyorgarlik vaqti beriladi, keyin test boshlanadi'));
      const nt = h('div', 'timer', '3'); nb.appendChild(nt); wrap.appendChild(nb);
      beep(660, 0.15);
      for (let i = 3; i > 0; i--) { nt.textContent = i; await sleep(1000); if (!alive() || !wrap.isConnected) return; }

      const items = [];
      for (let si = 0; si < steps.length; si++) {
        const st = steps[si];
        wrap.innerHTML = '';
        const head = h('div', 'mut', st.part + (st.n ? ` · savol ${st.n}/${st.total}` : '') + ` · umumiy ${si + 1}/${steps.length}`);
        const badge = h('span', 'badge b-prep', 'PREPARATION');
        const box = h('div', 'box');
        if (st.pics) { const p = h('div', 'pics'); st.pics.forEach(src => p.appendChild(pic(src))); box.appendChild(p); }
        if (st.card) {
          box.appendChild(h('div', 'q', st.card.topic));
          const tb = h('table', 'pc'); const trh = h('tr'); trh.append(h('th', '', 'FOR'), h('th', '', 'AGAINST')); tb.appendChild(trh);
          const tr = h('tr'); [st.card.for, st.card.against].forEach(arr => { const td = h('td'), ul = h('ul'); arr.forEach(x => ul.appendChild(h('li', '', x))); td.appendChild(ul); tr.appendChild(td); });
          tb.appendChild(tr); box.appendChild(tb);
          box.appendChild(h('p', 'mut', 'Mavzu bo\'yicha dalillarni ayting va o\'z fikringizni bildiring.'));
        } else if (st.list) { st.prompt.forEach((q, i) => box.appendChild(h('div', 'q', (i + 1) + '. ' + q))); }
        else box.appendChild(h('div', 'q', st.prompt[0]));
        const timer = h('div', 'timer', ''); const bar = h('div', 'bar'); const fill = h('i'); bar.appendChild(fill);
        const live = h('div', 'live', ''); const ta = h('textarea'); ta.placeholder = 'Javobingizni shu yerga yozing...'; ta.style.display = 'none';
        const stop = h('button', '', 'Testni to\'xtatish'); stop.onclick = () => menu();
        wrap.append(head, badge, box, timer, bar, live, ta, h('div', 'row'));
        wrap.lastChild.appendChild(stop);

        async function countdown(sec, onTick) {
          const end = Date.now() + sec * 1000;
          while (true) {
            const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
            timer.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
            fill.style.width = (100 - 100 * (end - Date.now()) / (sec * 1000)) + '%';
            if (onTick) onTick(left);
            if (left <= 0) return; await sleep(200); if (!alive() || !wrap.isConnected) throw 0;
          }
        }
        try {
          // 1) PREPARATION
          badge.className = 'badge b-prep'; badge.textContent = 'PREPARATION';
          await countdown(st.prep, null);
          beep(880, 0.3);
          // 2) GAPIRISH
          badge.className = 'badge b-speak'; badge.textContent = 'SPEAK NOW';
          let acc = '', fin = '', rec = null, denied = false;
          curOn = true;
          if (SR) {
            try {
              rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true; curRec = rec;
              rec.onresult = e => { let f = '', t = ''; for (let i = 0; i < e.results.length; i++) { (e.results[i].isFinal ? (f += e.results[i][0].transcript + ' ') : (t += e.results[i][0].transcript)); } fin = f; live.textContent = (acc + f + t).slice(-160); };
              rec.onend = () => { acc += fin; fin = ''; if (curOn && rec === curRec) { try { rec.start(); } catch (e) { } } };
              rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { denied = true; curOn = false; live.textContent = 'Mikrofonga ruxsat berilmadi. Javobni yozib kiriting.'; ta.style.display = 'block'; } };
              rec.start(); live.textContent = 'Yozib olinmoqda...';
            } catch (e) { rec = null; }
          }
          if (!rec) { ta.style.display = 'block'; ta.focus(); }
          const t0 = Date.now();
          await countdown(st.speak, null);
          stopRec();
          beep(520, 0.4);
          await sleep(500); if (!alive()) return;
          const answer = ((rec && !denied) ? (acc + fin) : ta.value).replace(/\s+/g, ' ').trim();
          const q = st.card ? 'Discuss: ' + st.card.topic + ' | FOR: ' + st.card.for.join('; ') + ' | AGAINST: ' + st.card.against.join('; ') : st.prompt.join(' ');
          items.push({ part: st.part, question: q, seconds: Math.round((Date.now() - t0) / 1000), limit: st.speak, answer });
        } catch (e) { stopRec(); if (e === 0) return; throw e; }
      }
      if (!alive()) return;
      await grade(my, parts, items);
    }

    const sleepMs = ms => new Promise(r => setTimeout(r, ms));
    async function callGrade(prompt) {
      let last;
      for (let t = 0; t < 2; t++) {
        try { return parseJSON(await opts.grade(prompt)); }
        catch (e) { last = e; if (e && e.fatal) throw e; if (t === 0) await sleepMs(2000); }
      }
      throw last;
    }

    // AI javobini tekshirish: to'qilgan xatolarni olib tashlash, bahoni qisqa javobga qarab cheklash
    function cleanPart(r, its) {
      const cov = its.reduce((a, it) => a + coverage(it), 0) / its.length;
      const c = {}; ['fluency', 'vocabulary', 'grammar', 'task'].forEach(k => { c[k] = clamp((r.criteria || {})[k], 0, 5); });
      let cap = null;
      if (cov < 0.35) { cap = 'Javoblar juda qisqa (kutilganning 35% dan kam), shuning uchun baho cheklandi.'; c.fluency = Math.min(c.fluency, 2); c.task = Math.min(c.task, 2); c.vocabulary = Math.min(c.vocabulary, 2.5); }
      else if (cov < 0.6) { cap = 'Javoblar kutilganidan qisqa, shuning uchun baho cheklandi.'; c.fluency = Math.min(c.fluency, 3); c.task = Math.min(c.task, 3.5); }
      let dropped = 0;
      const answers = its.map((it, i) => {
        const a = ((r.answers || []).find(x => Number(x.n) === i + 1)) || {};
        const na = norm(it.answer);
        const errors = (a.errors || []).filter(e => {
          const ok = e && e.said && e.better && na.includes(norm(e.said)) && norm(e.said) !== norm(e.better);
          if (!ok) dropped++; return ok;
        });
        const upgrades = (a.upgrades || []).filter(u => u && u.said && u.better && na.includes(norm(u.said)));
        return { item: it, errors, upgrades, strength: a.strength || '' };
      });
      const score = Math.round((c.fluency + c.vocabulary + c.grammar + c.task) / 20 * 75);
      return { crit: c, notes: r.notes || {}, answers, comment: r.comment || '', tips: r.tips || [], cov, cap, score, dropped };
    }
    function emptyPart(its) {
      return { crit: { fluency: 0, vocabulary: 0, grammar: 0, task: 0 }, notes: {}, answers: its.map(it => ({ item: it, errors: [], upgrades: [], strength: '' })), comment: 'Bu qismda javob yozib olinmadi.', tips: [], cov: 0, cap: null, score: 0, dropped: 0 };
    }

    async function grade(my, parts, items) {
      wrap.innerHTML = '';
      const box = h('div', 'box notice'); const prog = h('p', 'mut', '');
      box.append(h('h2', '', 'Test tugadi'), h('p', 'mut', 'Javoblaringiz CEFR bo\'yicha baholanmoqda. Har bir qism alohida tekshiriladi, bir daqiqacha kuting...'), prog);
      wrap.appendChild(box);
      const groups = {}; items.forEach(it => (groups[it.part] = groups[it.part] || []).push(it));
      const names = Object.keys(groups), results = [];
      if (!opts.grade) { showFail(items, 'Baholash funksiyasi ulanmagan'); return; }
      for (let k = 0; k < names.length; k++) {
        const nm = names[k], its = groups[nm];
        prog.textContent = nm + ' baholanmoqda (' + (k + 1) + '/' + names.length + ')...';
        try {
          const part = its.every(i => !i.answer) ? emptyPart(its) : cleanPart(await callGrade(gradingPrompt(nm, its)), its);
          part.name = nm; results.push(part);
        } catch (e) {
          if (my !== run) return;
          showFail(items, String(e && e.message || e), () => grade(my, parts, items));
          return;
        }
        if (my !== run) return;
      }
      let wsum = 0, ssum = 0; const crit = { fluency: 0, vocabulary: 0, grammar: 0, task: 0 };
      results.forEach(p => { const w = WEIGHT[p.name] || 1; wsum += w; ssum += w * p.score; Object.keys(crit).forEach(k => crit[k] += w * p.crit[k]); });
      Object.keys(crit).forEach(k => crit[k] = Math.round(crit[k] / wsum * 10) / 10);
      const overall = { score75: Math.round(ssum / wsum), crit };
      overall.cefr = levelOf(overall.score75);
      if (opts.onFinish) { try { opts.onFinish({ mock: selMock, parts, items, overall, results }); } catch (e) { } }
      showResult(overall, results);
    }

    function showFail(items, err, retry) {
      wrap.innerHTML = '';
      wrap.appendChild(h('h2', '', 'Natija · Test ' + selMock));
      const b = h('div', 'box'); b.append(h('p', '', 'Baholab bo\'lmadi: ' + err), h('p', 'mut', 'Javoblaringiz saqlandi. Internet yoki AI xizmatini tekshirib, qayta urinib ko\'ring.'));
      wrap.appendChild(b);
      const tr = h('div', 'box'); tr.appendChild(h('h3', '', 'Sizning javoblaringiz'));
      items.forEach(it => tr.append(h('div', 'mut', it.part + ' · ' + it.question.slice(0, 140)), h('p', '', it.answer || '(javob yo\'q)')));
      wrap.appendChild(tr);
      const row = h('div', 'row');
      if (retry) { const again = h('button', 'main', 'Qayta baholash'); again.onclick = retry; row.appendChild(again); }
      const menuButton = h('button', '', 'Boshqa test'); menuButton.onclick = menu; row.appendChild(menuButton); wrap.appendChild(row);
    }

    function marked(text, errors) {
      const p = h('p'); const low = text.toLowerCase(); const spans = [];
      errors.forEach(e => { const i = low.indexOf(String(e.said).toLowerCase()); if (i >= 0) spans.push([i, i + e.said.length]); });
      spans.sort((a, b) => a[0] - b[0]);
      let pos = 0;
      spans.forEach(([a, b]) => { if (a < pos) return; if (a > pos) p.appendChild(document.createTextNode(text.slice(pos, a))); p.appendChild(h('mark', '', text.slice(a, b))); pos = b; });
      p.appendChild(document.createTextNode(text.slice(pos)));
      return p;
    }

    function showResult(o, results) {
      wrap.innerHTML = '';
      wrap.appendChild(h('h2', '', 'Natija · Test ' + selMock));
      const top = h('div', 'box');
      top.append(h('div', 'big', o.cefr + ' · ' + o.score75 + '/75'),
        h('div', 'mut', 'Taxminiy Multi-level ball: B1 38–50, B2 51–64, C1 65–75'));
      const names = { fluency: 'Fluency', vocabulary: 'Vocabulary', grammar: 'Grammar', task: 'Task achievement' };
      Object.keys(names).forEach(k => {
        const row = h('div', 'crit'); row.appendChild(h('div', '', names[k]));
        const bar = h('div', 'bar'), fl = h('i'); fl.style.width = (o.crit[k] / 5 * 100) + '%'; bar.appendChild(fl);
        row.append(bar, h('div', '', o.crit[k] + '/5')); top.appendChild(row);
      });
      const all = results.flatMap(p => p.answers.flatMap(a => a.errors));
      const words = results.reduce((a, p) => a + p.answers.reduce((x, y) => x + countWords(y.item.answer), 0), 0);
      const types = {}; all.forEach(e => { const t = String(e.type || 'other').toLowerCase(); types[t] = (types[t] || 0) + 1; });
      const stat = h('div', 'stat'); [['Jami so\'z', words], ['Topilgan xato', all.length], ['100 so\'zga xato', words ? Math.round(all.length / words * 1000) / 10 : 0]].forEach(([l, v]) => { const d = h('div'); d.append(h('b', '', String(v)), h('span', 'mut', l)); stat.appendChild(d); });
      top.appendChild(stat);
      const tl = Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + ' ×' + n).join(' · ');
      if (tl) top.appendChild(h('p', 'mut', 'Xato turlari: ' + tl));
      wrap.appendChild(top);

      results.forEach(p => {
        const b = h('div', 'box');
        b.append(h('h3', '', p.name + ' — ' + levelOf(p.score) + ' (' + p.score + '/75)'));
        if (p.comment) b.appendChild(h('p', '', p.comment));
        if (p.cap) b.appendChild(h('p', 'mut', '⚠ ' + p.cap));
        Object.keys(names).forEach(k => { if (p.notes[k]) b.appendChild(h('div', 'mut', names[k] + ' ' + p.crit[k] + '/5: ' + p.notes[k])); });
        p.answers.forEach((a, i) => {
          const it = a.item;
          b.appendChild(h('h3', '', 'Savol ' + (i + 1)));
          b.appendChild(h('div', 'mut', it.question.slice(0, 200)));
          b.appendChild(h('div', 'mut', 'So\'z: ' + countWords(it.answer) + ' (kutilgan ≈ ' + expectedWords(it) + ') · vaqt: ' + it.limit + ' s'));
          if (!it.answer) { b.appendChild(h('p', '', '(javob yo\'q)')); return; }
          b.appendChild(marked(it.answer, a.errors));
          if (a.strength) b.appendChild(h('div', 'up', '✓ ' + a.strength));
          a.errors.forEach(e => { const d = h('div', 'err'); d.append(h('span', 'chip', e.type || 'xato'), document.createTextNode('✗ ' + e.said + '  →  ✓ ' + e.better)); if (e.why) d.appendChild(h('div', 'mut', e.why)); b.appendChild(d); });
          if (!a.errors.length) b.appendChild(h('div', 'mut', 'Aniq grammatik xato topilmadi.'));
          a.upgrades.forEach(u => b.appendChild(h('div', 'up', '↑ ' + u.said + '  →  ' + u.better)));
        });
        wrap.appendChild(b);
      });
      const tips = []; results.forEach(p => (p.tips || []).forEach(t => { if (tips.length < 6 && !tips.includes(t)) tips.push(t); }));
      if (tips.length) { const tb = h('div', 'box'); tb.appendChild(h('h3', '', 'Maslahatlar')); tips.forEach(t => tb.appendChild(h('p', '', '• ' + t))); wrap.appendChild(tb); }
      wrap.appendChild(h('p', 'mut', 'Bu AI taxmini baho. Talaffuz matndan baholanmaydi, ovozni matnga o\'girish ham xato qilishi mumkin. Rasmiy imtihon natijasi emas.'));
      const row = h('div', 'row'); const again = h('button', 'main', 'Boshqa test'); again.onclick = menu; row.appendChild(again); wrap.appendChild(row);
    }
    menu();
  }
  window.CEFRMock = { mount, stop: () => { if (activeStop) activeStop(); }, _gradingPrompt: gradingPrompt, _buildSteps: buildSteps, _parse: parseJSON };
})();
