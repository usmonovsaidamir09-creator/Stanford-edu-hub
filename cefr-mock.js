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
.cm{--bg:#fff;--fg:#1c1c1e;--mut:#6b7280;--line:#e5e7eb;--card:#f8fafc;--acc:#2563eb;--ok:#16a34a;--warn:#d97706;--bad:#dc2626;color:var(--fg);font:16px/1.5 system-ui,Segoe UI,Roboto,sans-serif;max-width:860px;margin:0 auto;padding:16px}
@media(prefers-color-scheme:dark){.cm{--bg:#111827;--fg:#f3f4f6;--mut:#9ca3af;--line:#374151;--card:#1f2937;--acc:#60a5fa}}
.cm *{box-sizing:border-box}.cm h2{margin:0 0 4px;font-size:22px}.cm h3{margin:14px 0 6px;font-size:17px}.cm .mut{color:var(--mut);font-size:14px}
.cm .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin:12px 0}
.cm button{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:10px;padding:10px 14px;cursor:pointer}
.cm button:hover{border-color:var(--acc)}.cm button.pri{background:var(--acc);color:#fff;border-color:var(--acc);font-weight:600}
.cm button.sel{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc) inset}.cm button:disabled{opacity:.5;cursor:default}
.cm .row{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cm .box{border:1px solid var(--line);background:var(--card);border-radius:14px;padding:16px;margin:12px 0}
.cm .q{font-size:20px;font-weight:600;margin:6px 0}.cm .pics{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.cm .pics img{flex:1 1 260px;max-width:100%;border-radius:12px}
.cm .badge{display:inline-block;padding:3px 12px;border-radius:99px;font-size:13px;font-weight:700;color:#fff}.cm .b-prep{background:var(--warn)}.cm .b-speak{background:var(--bad)}.cm .b-info{background:var(--acc)}
.cm .timer{font-size:56px;font-weight:700;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0}.cm .bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.cm .bar>i{display:block;height:100%;background:var(--acc);width:0}
.cm table.pc{width:100%;border-collapse:collapse;table-layout:fixed}.cm table.pc th,.cm table.pc td{border:1px solid var(--line);padding:8px;vertical-align:top;text-align:left}.cm table.pc ul{margin:0;padding-left:18px}
.cm textarea{width:100%;min-height:90px;border:1px solid var(--line);border-radius:10px;padding:8px;background:var(--bg);color:var(--fg);font:inherit}
.cm .live{min-height:24px;color:var(--mut);font-size:14px;font-style:italic;margin-top:8px}
.cm .big{font-size:44px;font-weight:800}.cm .crit{display:grid;grid-template-columns:150px 1fr 40px;gap:8px;align-items:center;margin:6px 0}
.cm .notice{text-align:center;padding:28px 12px}.cm .notice .timer{color:var(--warn)}`;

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

  function gradingPrompt(mockId, items) {
    const body = items.map((it, i) => `[${i + 1}] ${it.part}\nQuestion: ${it.question}\nSpeaking time: ${it.seconds}s\nAnswer: ${it.answer || '(no answer)'}`).join('\n\n');
    return `You are a strict but fair CEFR / Multi-level speaking examiner. Below is the transcript of a candidate's speaking test (Mock ${mockId}). It was produced by automatic speech recognition, so ignore missing punctuation and small recognition errors. Pronunciation cannot be judged from text, so do not score it.
Timing: Part 1.1 = 30s per answer, Part 1.2 = 45s for pictures and 30s for questions, Parts 2 and 3 = 120s. A much shorter or empty answer must lower the score.
Part 3 asks the candidate to discuss arguments for and against and give their own opinion.

${body}

Return ONLY valid JSON, no markdown, in this exact shape:
{"overall":{"cefr":"A2|B1|B2|C1","score75":0-75,"summary":"2 sentences in Uzbek"},
"criteria":{"fluency":0-5,"vocabulary":0-5,"grammar":0-5,"task":0-5},
"criteria_notes":{"fluency":"short Uzbek note","vocabulary":"...","grammar":"...","task":"..."},
"parts":[{"part":"Part 1.1","cefr":"A2|B1|B2|C1","comment":"short Uzbek comment"}],
"mistakes":[{"said":"exact phrase","better":"corrected phrase"}],
"tips":["3 short tips in Uzbek"]}
Scoring guide for score75 (approximate Multi-level scale): below 38 = A2 or lower, 38-50 = B1, 51-64 = B2, 65-75 = C1. Include one entry in "parts" for every part that appears in the transcript. Give at most 5 mistakes. Say it is an estimate.`;
  }

  function parseJSON(t) {
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < 0) throw new Error('JSON topilmadi');
    return JSON.parse(t.slice(a, b + 1));
  }

  function mount(root, opts) {
    opts = opts || {};
    if (!document.getElementById('cm-css')) { const s = h('style'); s.id = 'cm-css'; s.textContent = CSS; document.head.appendChild(s); }
    const MOCKS = window.CEFR_MOCKS || [];
    const wrap = h('div', 'cm'); root.innerHTML = ''; root.appendChild(wrap);
    let selMock = 1, run = 0;

    function menu() {
      run++; wrap.innerHTML = '';
      wrap.append(h('h2', '', 'CEFR Speaking testlari'), h('div', 'mut', 'Testni tanlang, so\'ng qismni tanlang. Javoblar ko\'rsatilmaydi, test tugagach AI baholaydi.'));
      const grid = h('div', 'grid');
      MOCKS.forEach(m => { const b = h('button', m.id === selMock ? 'sel' : '', 'Test ' + m.id); b.onclick = () => { selMock = m.id; menu(); }; grid.appendChild(b); });
      wrap.appendChild(grid);
      const box = h('div', 'box'); box.appendChild(h('h3', '', 'Test ' + selMock));
      const full = h('button', 'pri', 'To\'liq test (Part 1.1 → 3)'); full.style.width = '100%';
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
      const row = h('div', 'row');
      const st = h('button', 'pri', 'Testni boshlash'); st.onclick = () => start(steps, parts);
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
      for (let i = 3; i > 0; i--) { nt.textContent = i; await sleep(1000); if (!alive()) return; }

      const items = [];
      for (let si = 0; si < steps.length; si++) {
        const st = steps[si];
        wrap.innerHTML = '';
        const head = h('div', 'mut', st.part + (st.n ? ` · savol ${st.n}/${st.total}` : '') + ` · umumiy ${si + 1}/${steps.length}`);
        const badge = h('span', 'badge b-prep', 'PREPARATION');
        const box = h('div', 'box');
        if (st.pics) { const p = h('div', 'pics'); st.pics.forEach(src => { const im = h('img'); im.src = src; im.alt = 'Speaking picture'; p.appendChild(im); }); box.appendChild(p); }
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
            if (left <= 0) return; await sleep(200); if (!alive()) throw 0;
          }
        }
        try {
          // 1) PREPARATION
          badge.className = 'badge b-prep'; badge.textContent = 'PREPARATION';
          await countdown(st.prep, null);
          beep(880, 0.3);
          // 2) GAPIRISH
          badge.className = 'badge b-speak'; badge.textContent = 'SPEAK NOW';
          let acc = '', fin = '', rec = null, on = true;
          if (SR) {
            try {
              rec = new SR(); rec.lang = 'en-US'; rec.continuous = true; rec.interimResults = true;
              rec.onresult = e => { let f = '', t = ''; for (let i = 0; i < e.results.length; i++) { (e.results[i].isFinal ? (f += e.results[i][0].transcript + ' ') : (t += e.results[i][0].transcript)); } fin = f; live.textContent = (acc + f + t).slice(-160); };
              rec.onend = () => { acc += fin; fin = ''; if (on) { try { rec.start(); } catch (e) { } } };
              rec.onerror = () => { };
              rec.start(); live.textContent = 'Yozib olinmoqda...';
            } catch (e) { rec = null; }
          }
          if (!rec) { ta.style.display = 'block'; ta.focus(); }
          const t0 = Date.now();
          await countdown(st.speak, null);
          on = false; if (rec) { try { rec.stop(); } catch (e) { } }
          beep(520, 0.4);
          await sleep(500); if (!alive()) return;
          const answer = (rec ? (acc + fin) : ta.value).replace(/\s+/g, ' ').trim();
          const q = st.card ? 'Discuss: ' + st.card.topic + ' | FOR: ' + st.card.for.join('; ') + ' | AGAINST: ' + st.card.against.join('; ') : st.prompt.join(' ');
          items.push({ part: st.part, question: q, seconds: Math.round((Date.now() - t0) / 1000), answer });
        } catch (e) { if (e === 0) return; throw e; }
      }
      if (!alive()) return;
      await grade(my, parts, items);
    }

    async function grade(my, parts, items) {
      wrap.innerHTML = '';
      const box = h('div', 'box notice'); box.append(h('h2', '', 'Test tugadi'), h('p', 'mut', 'Javoblaringiz CEFR bo\'yicha baholanmoqda, bir oz kuting...'));
      wrap.appendChild(box);
      let res = null, raw = '';
      try {
        if (!opts.grade) throw new Error('Baholash funksiyasi ulanmagan');
        raw = await opts.grade(gradingPrompt(selMock, items));
        res = parseJSON(raw);
      } catch (e) { if (my !== run) return; showResult(null, items, String(e && e.message || e), raw); return; }
      if (my !== run) return;
      if (opts.onFinish) { try { opts.onFinish({ mock: selMock, parts, items, result: res }); } catch (e) { } }
      showResult(res, items);
    }

    function showResult(r, items, err, raw) {
      wrap.innerHTML = '';
      wrap.appendChild(h('h2', '', 'Natija · Test ' + selMock));
      if (!r) {
        const b = h('div', 'box'); b.append(h('p', '', 'Baholab bo\'lmadi: ' + err), h('p', 'mut', 'AI band bo\'lishi mumkin. Javoblaringiz pastda saqlangan, bir ozdan keyin qayta urinib ko\'ring.'));
        if (raw) b.appendChild(h('pre', 'mut', raw.slice(0, 600)));
        wrap.appendChild(b);
      } else {
        const o = r.overall || {}; const b = h('div', 'box');
        b.append(h('div', 'big', (o.cefr || '?') + ' · ' + (o.score75 != null ? o.score75 + '/75' : '')), h('p', '', o.summary || ''));
        const names = { fluency: 'Fluency', vocabulary: 'Vocabulary', grammar: 'Grammar', task: 'Task achievement' };
        Object.keys(names).forEach(k => {
          const v = (r.criteria || {})[k]; if (v == null) return;
          const row = h('div', 'crit'); row.appendChild(h('div', '', names[k]));
          const bar = h('div', 'bar'), fl = h('i'); fl.style.width = (v / 5 * 100) + '%'; bar.appendChild(fl); row.append(bar, h('div', '', v + '/5'));
          b.appendChild(row); const nt = (r.criteria_notes || {})[k]; if (nt) b.appendChild(h('div', 'mut', nt));
        });
        wrap.appendChild(b);
        if ((r.parts || []).length) { const pb = h('div', 'box'); pb.appendChild(h('h3', '', 'Qismlar bo\'yicha')); r.parts.forEach(p => pb.appendChild(h('p', '', p.part + ' — ' + p.cefr + '. ' + (p.comment || '')))); wrap.appendChild(pb); }
        if ((r.mistakes || []).length) { const mb = h('div', 'box'); mb.appendChild(h('h3', '', 'Xatolar')); r.mistakes.forEach(m => mb.appendChild(h('p', '', '✗ ' + m.said + '  →  ✓ ' + m.better))); wrap.appendChild(mb); }
        if ((r.tips || []).length) { const tb = h('div', 'box'); tb.appendChild(h('h3', '', 'Maslahatlar')); r.tips.forEach(t => tb.appendChild(h('p', '', '• ' + t))); wrap.appendChild(tb); }
        wrap.appendChild(h('p', 'mut', 'Bu AI taxmini baho. Talaffuz matndan baholanmaydi va rasmiy imtihon natijasi emas.'));
      }
      const tr = h('div', 'box'); tr.appendChild(h('h3', '', 'Sizning javoblaringiz'));
      items.forEach(it => { tr.append(h('div', 'mut', it.part + ' · ' + it.question.slice(0, 140)), h('p', '', it.answer || '(javob yo\'q)')); });
      wrap.appendChild(tr);
      const row = h('div', 'row'); const again = h('button', 'pri', 'Boshqa test'); again.onclick = menu; row.appendChild(again); wrap.appendChild(row);
    }
    menu();
  }
  window.CEFRMock = { mount, _gradingPrompt: gradingPrompt, _buildSteps: buildSteps, _parse: parseJSON };
})();
