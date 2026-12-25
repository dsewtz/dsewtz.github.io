const META_KEY = `flashcards5_meta_${location.pathname}`;
const CHAPTER_PREFIX = `flashcards5_chapter_${location.pathname}_`;

const store = {
  getMeta: () => JSON.parse(localStorage.getItem(META_KEY) || '{"activeChapter":"default","readMode":false}'),
  setMeta: (m) => localStorage.setItem(META_KEY, JSON.stringify({ ...store.getMeta(), ...m })),
  getChapterId: () => store.getMeta().activeChapter || 'default',
  getChapter: (id = store.getChapterId()) =>
    JSON.parse(localStorage.getItem(CHAPTER_PREFIX + id) || '{"deck":null,"cards":{},"shuffle":false}'),
  setChapter: (data, id = store.getChapterId()) =>
    localStorage.setItem(CHAPTER_PREFIX + id, JSON.stringify(data))
};

/* ==========================================================================
   1. Zweizeilige Top-Bar: Zeile 1 (Modus, Shuffle, Reset) & Zeile 2 (Stats)
   ========================================================================== */
class QuizStats extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="controls-row">
        <label class="mode-switch" title="Zwischen Quiz-Modus und Lese-Modus wechseln">
          <input type="checkbox" id="mode-cb">
          <span class="mode-option opt-quiz">Quiz-Modus</span>
          <span class="mode-option opt-read">Lese-Modus</span>
        </label>

        <span class="offline-badge" id="offline-badge" title="Alle Kapitel und Bilder sind für die Offline-Nutzung gespeichert">✓ Offline</span>

        <label class="shuffle-toggle" title="Zufällige ungesehene Karte">
          <input type="checkbox" id="shuffle-cb">
          <span>Shuffle</span>
        </label>

        <button type="button" class="reset-btn" id="reset-btn">↺ Fortschritt zurücksetzen</button>
      </div>


      <div class="stats-row">
        <div class="scores" role="group" aria-label="Karten filtern">
          <button type="button" class="filter-btn stat-correct" data-filter="correct" title="Richtige Karten"><span class="dot"></span><span id="c-correct">0</span></button>
          <button type="button" class="filter-btn stat-unknown" data-filter="unknown" title="Unbekannte Karten"><span class="dot"></span><span id="c-unknown">0</span></button>
          <button type="button" class="filter-btn stat-false" data-filter="false" title="Falsche Karten"><span class="dot"></span><span id="c-false">0</span></button>
          <button type="button" class="total-btn" id="clear-filter" title="Alle anzeigen">/ <span id="c-total">0</span></button>
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-segment seg-correct" id="b-correct"></div>
          <div class="progress-segment seg-unknown" id="b-unknown"></div>
          <div class="progress-segment seg-false" id="b-false"></div>
        </div>
      </div>`;

    this.modeCb = this.querySelector('#mode-cb');
    this.shuffleCb = this.querySelector('#shuffle-cb');

    // Gespeicherten Modus & Shuffle-Zustand wiederherstellen
    const isRead = Boolean(store.getMeta().readMode);
    this.modeCb.checked = isRead;
    if (isRead) document.body.dataset.mode = 'read';

    this.shuffleCb.checked = Boolean(store.getChapter().shuffle);

    this.modeCb.addEventListener('change', () => {
      const read = this.modeCb.checked;
      read ? (document.body.dataset.mode = 'read') : delete document.body.dataset.mode;
      store.setMeta({ readMode: read });
    });

    this.querySelectorAll('.filter-btn').forEach((btn) =>
      btn.addEventListener('click', () => {
        const f = btn.dataset.filter;
        document.body.dataset.filter === f
          ? delete document.body.dataset.filter
          : (document.body.dataset.filter = f);
      })
    );

    this.querySelector('#clear-filter').addEventListener('click', () => delete document.body.dataset.filter);

    this.shuffleCb.addEventListener('change', () => {
      const s = store.getChapter();
      s.shuffle = this.shuffleCb.checked;
      store.setChapter(s);
    });

    this.querySelector('#reset-btn').addEventListener('click', () => {
      if (!confirm('Möchtest du den gespeicherten Fortschritt für dieses Kapitel wirklich zurücksetzen?')) {
        return;
      }
      const s = store.getChapter();
      s.cards = {};
      store.setChapter(s);
      delete document.body.dataset.filter;
      document.querySelectorAll('flash-card').forEach((c) => c.reset());
      this.update();
    });

    document.addEventListener('card-status-change', () => this.update());
    document.addEventListener('chapter-changed', () => {
      delete document.body.dataset.filter;
      this.shuffleCb.checked = Boolean(store.getChapter().shuffle);
      this.update();
    });

    this.update();
  }

  get isShuffle() {
    return this.shuffleCb?.checked || false;
  }

  update() {
    const cards = [...document.querySelectorAll('flash-card')];
    const total = cards.length;
    const count = (st) => cards.filter((c) => c.getAttribute('status') === st).length;
    const [ok, unk, err] = [count('correct'), count('unknown'), count('false')];

    this.querySelector('#c-correct').textContent = ok;
    this.querySelector('#c-unknown').textContent = unk;
    this.querySelector('#c-false').textContent = err;
    this.querySelector('#c-total').textContent = total;

    this.querySelector('#b-correct').style.width = total ? `${(ok / total) * 100}%` : '0%';
    this.querySelector('#b-unknown').style.width = total ? `${(unk / total) * 100}%` : '0%';
    this.querySelector('#b-false').style.width = total ? `${(err / total) * 100}%` : '0%';
  }
}
customElements.define('quiz-stats', QuizStats);

/* ==========================================================================
   2. Lernkarte (<flash-card>)
   ========================================================================== */
class FlashCard extends HTMLElement {
  connectedCallback() {
    if (this.dataset.init) return;
    this.dataset.init = '1';

    const qEl = this.querySelector('card-question');
    const aEl = this.querySelector('card-answer');
    const allCards = [...document.querySelectorAll('flash-card')];
    const rawNum = this.getAttribute('number') || String(allCards.indexOf(this) + 1);
    this.cardKey = this.getAttribute('id') || `card-${rawNum}`;

    const recognition = new SpeechRecognition();
    recognition.lang = "de-DE";
    recognition.interimResults = true;
    recognition.continuous = false;

    this.innerHTML = `
      <div class="question-row">
        <span class="question-number">${rawNum.padStart(2, '0')})</span>
      </div>
      <div class="input-row">
        <textarea class="user-input" rows="1" placeholder="Deine Antwort... (Enter wenn leer oder Strg+Enter zum Aufdecken)" aria-label="Deine Antwort"></textarea>
        
        <button type="button" class="reveal-btn" title="Antwort aufdecken" aria-label="Antwort aufdecken">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 10 4 15 9 20"></polyline><path d="M20 4v7a4 4 0 0 1-4 4H4"></path></svg>
        </button>

        <button type="button" class="speech-btn" title="Antwort einsprechen" aria-label="Antwort einsprechen">
          <svg width="16" height="16" viewBox="0 0 490.9 490.9" fill="none" stroke="currentColor" stroke-width="20.2" stroke-linecap="round" stroke-linejoin="round">
          <g>
		      <path d="M245.5,322.9c53,0,96.2-43.2,96.2-96.2V96.2c0-53-43.2-96.2-96.2-96.2s-96.2,43.2-96.2,96.2v130.5    C149.3,279.8,192.5,322.9,245.5,322.9z M173.8,96.2c0-39.5,32.2-71.7,71.7-71.7s71.7,32.2,71.7,71.7v130.5    c0,39.5-32.2,71.7-71.7,71.7s-71.7-32.2-71.7-71.7V96.2z"/>
		      <path d="M94.4,214.5c-6.8,0-12.3,5.5-12.3,12.3c0,85.9,66.7,156.6,151.1,162.8v76.7h-63.9c-6.8,0-12.3,5.5-12.3,12.3    s5.5,12.3,12.3,12.3h152.3c6.8,0,12.3-5.5,12.3-12.3s-5.5-12.3-12.3-12.3h-63.9v-76.7c84.4-6.3,151.1-76.9,151.1-162.8    c0-6.8-5.5-12.3-12.3-12.3s-12.3,5.5-12.3,12.3c0,76.6-62.3,138.9-138.9,138.9s-138.9-62.3-138.9-138.9    C106.6,220,101.2,214.5,94.4,214.5z"/>
	        </g>
          </svg>
        </button>
      </div>
      <div class="reveal-wrapper">
        <div class="reveal-inner">
          <div class="answer-box"><span class="answer-label">Richtige Antwort</span></div>
          <div class="actions" role="group" aria-label="Antwort bewerten">
            <button type="button" class="action-btn btn-false" data-status="false">✕ Falsch</button>
            <button type="button" class="action-btn btn-unknown" data-status="unknown">? Weiß nicht</button>
            <button type="button" class="action-btn btn-correct" data-status="correct">✓ Richtig</button>
          </div>
        </div>
      </div>`;

    if (qEl) this.querySelector('.question-row').appendChild(qEl);
    if (aEl) this.querySelector('.answer-box').appendChild(aEl);

    this.input = this.querySelector('.user-input');
    this.btns = [...this.querySelectorAll('.action-btn')];
    this.unknownBtn = this.querySelector('.btn-unknown');
    this.speech = this.querySelector('.speech-btn');

    const saved = store.getChapter().cards[this.cardKey];
    if (saved) {
      this.input.value = saved.text || '';
      if (saved.status) this.setAttribute('status', saved.status);
      if (saved.status || saved.open) this.setAttribute('open', '');
    }

    this.input.addEventListener('input', () => this.save());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && (!this.input.value.trim() || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.reveal();
      }
    });

    this.querySelector('.reveal-btn').addEventListener('click', () => this.reveal());

    this.speech.addEventListener('click', () => {      
        recognition.start();
        console.log("Speech recognition started.");
    });    	
    //recognition.stop();
    recognition.addEventListener('result', (event) => {
      //recognition.stop();
      console.log("Speech recognition ended and transcripted.");
      const transcript = event.results[0][0].transcript;
      this.input.value = transcript;
    });

    this.btns.forEach((btn, i) => {
      btn.addEventListener('click', () => {
        this.toggleStatus(btn.dataset.status);
        this.advance();
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          this.btns[(i + dir + this.btns.length) % this.btns.length].focus({ preventScroll: true });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.setStatus(btn.dataset.status);
          this.advance();
        }
      });
    });
  }

  save() {
    const s = store.getChapter();
    s.cards[this.cardKey] = {
      text: this.input.value,
      status: this.getAttribute('status') || null,
      open: this.hasAttribute('open')
    };
    store.setChapter(s);
  }

  reveal() {
    this.setAttribute('open', '');
    this.save();
    this.unknownBtn?.focus({ preventScroll: true });
  }

  setStatus(st) {
    this.setAttribute('status', st);
    this.setAttribute('open', '');
    this.save();
    this.dispatchEvent(new CustomEvent('card-status-change', { bubbles: true }));
  }

  toggleStatus(st) {
    if (this.getAttribute('status') === st) {
      this.removeAttribute('status');
      this.save();
      this.dispatchEvent(new CustomEvent('card-status-change', { bubbles: true }));
    } else {
      this.setStatus(st);
    }
  }

  reset() {
    this.input.value = '';
    this.removeAttribute('status');
    this.removeAttribute('open');
  }

  advance() {
    const visible = [...document.querySelectorAll('flash-card')].filter((c) => c.offsetParent !== null);
    const shuffle = document.querySelector('quiz-stats')?.isShuffle;
    let target = null;

    if (shuffle) {
      const unseen = visible.filter((c) => c !== this && !c.hasAttribute('status'));
      if (unseen.length) target = unseen[Math.floor(Math.random() * unseen.length)];
    } else {
      const idx = visible.indexOf(this);
      if (idx >= 0 && idx < visible.length - 1) target = visible[idx + 1];
    }

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.input?.focus({ preventScroll: true });
    }
  }
}
customElements.define('flash-card', FlashCard);

/* ==========================================================================
   3. Globale Enter-Steuerung (im Quiz-Modus)
   ========================================================================== */
document.addEventListener('keydown', (e) => {
  if (document.body.dataset.mode === 'read') return;
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (e.target.matches('textarea, button, input')) return;

  const visible = [...document.querySelectorAll('flash-card')].filter((c) => c.offsetParent !== null);
  if (!visible.length) return;

  e.preventDefault();
  const active = document.activeElement?.closest('flash-card');

  if (!active || active.offsetParent === null) {
    const shuffle = document.querySelector('quiz-stats')?.isShuffle;
    const unseen = visible.filter((c) => !c.hasAttribute('status'));
    const first = shuffle && unseen.length ? unseen[Math.floor(Math.random() * unseen.length)] : visible[0];
    first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    first.input?.focus({ preventScroll: true });
    return;
  }

  if (!active.hasAttribute('open')) return active.reveal();
  if (!active.hasAttribute('status')) active.setStatus('unknown');
  active.advance();
});

/* ==========================================================================
   4. ELWIS HTML-Parser & Kapitel-Verwaltung
   ========================================================================== */
function renderCards(cards) {
  const deck = document.querySelector('.deck');
  if (!deck) return;
  deck.innerHTML = '';
  cards.forEach(({ number, question, answer }) => {
    const card = document.createElement('flash-card');
    card.setAttribute('number', number);
    card.innerHTML = `<card-question>${question}</card-question><card-answer>${answer}</card-answer>`;
    deck.appendChild(card);
  });
  document.dispatchEvent(new CustomEvent('chapter-changed'));
}

function parseElwisHtml(rawHtml, baseUrl = null, imgMap = null) {
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');

  doc.body.querySelectorAll('img[src]').forEach((img) => {
    const src = img.getAttribute('src');
    if (!src || src.startsWith('data:') || src.startsWith('http')) return;
    const fileName = decodeURIComponent(src).split('/').pop().toLowerCase();
    if (imgMap?.has(fileName)) img.setAttribute('src', imgMap.get(fileName));
    else if (baseUrl) img.setAttribute('src', new URL(src, new URL(baseUrl, location.href)).href);
  });

  const firstMarker = doc.querySelector('p.line') || doc.querySelector('p');
  const nodes = Array.from((firstMarker ? firstMarker.parentElement : doc.body).children);
  const cards = [];
  let cur = null;

  const flush = () => {
    if (cur?.question) cards.push({ number: cur.number, question: cur.question, answer: cur.ans.join('') });
    cur = null;
  };

  for (const el of nodes) {
    if (el.matches('p.line')) { flush(); continue; }

    const numMatch = el.tagName === 'P' && el.textContent.trim().match(/^Nummer\s+(\d+)\s*:?$/i);
    if (numMatch) { flush(); cur = { number: numMatch[1], question: '', ans: [] }; continue; }

    if (!cur) continue;
    const hasImg = el.tagName === 'IMG' || Boolean(el.querySelector('img'));
    const text = el.textContent.trim();

    if (!cur.question) {
      if (!text && !hasImg) continue;
      cur.question = (el.querySelector('strong') || el).innerHTML.trim();
    } else if (!cur.ans.length && hasImg && !text) {
      cur.question += el.outerHTML;
    } else if (text || hasImg || el.querySelector('svg, table, ul, ol')) {
      cur.ans.push(el.outerHTML);
    }
  }
  flush();
  return cards;
}

async function switchChapter(url) {
  store.setMeta({ activeChapter: url });
  document.querySelectorAll('.chapter-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.url === url)));

  const state = store.getChapter(url);
  if (state.deck?.length) return renderCards(state.deck);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const cards = parseElwisHtml(await res.text(), url);
    if (cards.length) {
      state.deck = cards;
      store.setChapter(state, url);
      renderCards(cards);
    }
  } catch {
    alert(`Konnte "${decodeURIComponent(url)}" nicht laden. Bitte per Webserver / GitHub Pages ausführen oder "Import HTML" nutzen.`);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const active = store.getChapterId();
  document.querySelectorAll('.chapter-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.url === active)));
  const savedDeck = store.getChapter(active).deck;
  if (savedDeck?.length) renderCards(savedDeck);

  document.querySelectorAll('.chapter-tab[data-url]').forEach((tab) =>
    tab.addEventListener('click', () => switchChapter(tab.dataset.url))
  );

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
      console.log("Speech recognition is not supported in this browser.");
      return;
  }

  const importer = document.getElementById('html-importer');
  document.getElementById('import-trigger')?.addEventListener('click', () => importer.click());

  importer?.addEventListener('change', async (e) => {
    const files = [...e.target.files];
    const htmlFile = files.find((f) => /\.html?$/i.test(f.name));
    if (!htmlFile) return;

    const imgMap = new Map();
    await Promise.all(
      files.filter((f) => f.type.startsWith('image/')).map(
        (img) => new Promise((res) => {
          const r = new FileReader();
          r.onload = () => { imgMap.set(img.name.toLowerCase(), r.result); res(); };
          r.readAsDataURL(img);
        })
      )
    );

    const cards = parseElwisHtml(await htmlFile.text(), null, imgMap);
    if (cards.length) {
      const id = `import:${htmlFile.name}`;
      store.setMeta({ activeChapter: id });
      document.querySelectorAll('.chapter-tab').forEach((t) => t.setAttribute('aria-selected', 'false'));
      const s = store.getChapter(id);
      s.deck = cards;
      store.setChapter(s, id);
      renderCards(cards);
    }
    importer.value = '';
  });
});

/* ==========================================================================
   5. PWA Service Worker Registrierung & Offline-Status-Häkchen
   ========================================================================== */
if ('serviceWorker' in navigator) {
  const showOfflineReady = () => {
    document.getElementById('offline-badge')?.classList.add('ready');
  };

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'CACHE_READY') showOfflineReady();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      // Wenn bereits ein aktiver Service Worker die Seite steuert, sofort anzeigen
      if (navigator.serviceWorker.controller || reg.active) {
        showOfflineReady();
      }
    } catch {
      // Offline/Dateisystem ohne Webserver
    }
  });
}

