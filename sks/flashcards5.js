const META_KEY = `flashcards5_meta_${location.pathname}`;
const CHAPTER_PREFIX = `flashcards5_chapter_${location.pathname}_`;

const store = {
  getMeta: () => JSON.parse(localStorage.getItem(META_KEY) || '{"activeChapter":"Navigation.htm","readMode":false}'),
  setMeta: (m) => localStorage.setItem(META_KEY, JSON.stringify({ ...store.getMeta(), ...m })),
  getChapterId: () => store.getMeta().activeChapter || 'Navigation.htm',
  getChapter: (id = store.getChapterId()) =>
    JSON.parse(localStorage.getItem(CHAPTER_PREFIX + id) || '{"cards":{},"shuffle":false}'),
  setChapter: (data, id = store.getChapterId()) =>
    localStorage.setItem(CHAPTER_PREFIX + id, JSON.stringify(data))
};

/* ==========================================================================
   0. Cross-Browser Speech Recognition Manager (WebKit, Firefox, Android)
   ========================================================================== */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

const MIC_ICON_SVG = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
    <line x1="12" y1="19" x2="12" y2="22"></line>
  </svg>`;

const STOP_ICON_SVG = `
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="5" y="5" width="14" height="14" rx="2.5"></rect>
  </svg>`;

const speechManager = {
  activeCard: null,
  recognition: null,
  keepRunning: false,
  baseText: '',
  committedText: '',
  unavailableReason: '',

  init() {
    this.detectAvailability();
    document.addEventListener('speech-availability-change', () => this.syncAllButtons());
  },

  async detectAvailability() {
    if (!window.isSecureContext) {
      this.setUnavailable('Spracherkennung erfordert eine sichere Verbindung (HTTPS oder localhost).');
      return;
    }
    if (!SpeechRec) {
      this.setUnavailable('Dieser Browser unterstützt die Web Speech API nicht (z. B. Firefox für Android).');
      return;
    }
    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasAudioInput = devices.some((d) => d.kind === 'audioinput');
        if (devices.length > 0 && !hasAudioInput) {
          this.setUnavailable('Es wurde kein Mikrofon an diesem Gerät erkannt.');
          return;
        }
      } catch {}
    }
    if (navigator.permissions?.query) {
      try {
        const perm = await navigator.permissions.query({ name: 'microphone' });
        if (perm.state === 'denied') {
          this.setUnavailable('Der Mikrofonzugriff wurde im Browser blockiert. Bitte in den Website-Einstellungen erlauben.');
        }
        perm.onchange = () => {
          if (perm.state === 'denied') {
            this.setUnavailable('Der Mikrofonzugriff wurde im Browser blockiert. Bitte in den Website-Einstellungen erlauben.');
          } else {
            this.setUnavailable('');
          }
        };
      } catch {}
    }
  },

  setUnavailable(reason) {
    this.unavailableReason = reason;
    document.dispatchEvent(new CustomEvent('speech-availability-change'));
  },

  syncAllButtons() {
    document.querySelectorAll('flash-card').forEach((card) => card.syncMicButton?.());
  },

  getBanner() {
    let el = document.getElementById('dictation-flyout');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dictation-flyout';
      el.className = 'dictation-flyout';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.textContent = 'Bereit zum Diktat...';
      document.body.appendChild(el);
    }
    return el;
  },

  showBanner(show) {
    this.getBanner().classList.toggle('is-visible', show);
  },

  showPopup(message) {
    let dialog = document.getElementById('dictation-info-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'dictation-info-dialog';
      dialog.className = 'dictation-dialog';
      dialog.innerHTML = `
        <div class="dictation-dialog-body">
          <h3>Diktat nicht verfügbar</h3>
          <p id="dictation-dialog-text"></p>
          <button type="button" class="dictation-dialog-close">OK</button>
        </div>`;
      dialog.querySelector('.dictation-dialog-close').addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
      });
      document.body.appendChild(dialog);
    }
    dialog.querySelector('#dictation-dialog-text').textContent = message;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else alert(message);
  },

  async ensureLocalModel(lang = 'de-DE') {
    if (typeof SpeechRec?.available !== 'function') return true;
    try {
      const status = await SpeechRec.available({ langs: [lang], processLocally: true });
      if (status === 'available' || status === 'unavailable') return true;
      if (typeof SpeechRec.install === 'function') {
        return await SpeechRec.install({ langs: [lang], processLocally: true, quality: 'dictation' });
      }
    } catch {}
    return true;
  },

  async toggle(card) {
    if (this.activeCard === card && this.keepRunning) {
      this.stop();
      return;
    }
    if (this.unavailableReason) {
      this.showPopup(this.unavailableReason);
      return;
    }
    if (this.activeCard) {
      this.stop();
    }

    const ready = await this.ensureLocalModel('de-DE');
    if (!ready) {
      const msg = 'Das lokale Sprachpaket für Deutsch (de-DE) konnte nicht installiert werden.';
      this.setUnavailable(msg);
      this.showPopup(msg);
      return;
    }

    this.activeCard = card;
    this.keepRunning = true;
    this.baseText = card.input.value ? `${card.input.value.trimEnd()} ` : '';
    this.committedText = '';
    card.syncMicButton();
    this.showBanner(true);
    this.startSession();
  },

  startSession() {
    if (!this.keepRunning || !this.activeCard) return;

    const rec = new SpeechRec();
    rec.lang = 'de-DE';
    rec.interimResults = true;
    // Keep false on mobile and auto-restart in onend so Android never duplicates phrases
    rec.continuous = !/Android|iPhone|iPad/i.test(navigator.userAgent);
    this.recognition = rec;

    let sessionFinal = '';

    rec.onresult = (event) => {
      if (!this.activeCard) return;
      let finals = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) finals += transcript;
        else interim += transcript;
      }
      sessionFinal = finals;
      this.activeCard.input.value = `${this.baseText}${this.committedText}${finals}${interim}`.trimStart();
      this.activeCard.input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    rec.onerror = (event) => {
      const errorMap = {
        'not-allowed': 'Keine Berechtigung für das Mikrofon. Bitte Mikrofonzugriff im Browser freigeben.',
        'service-not-allowed': 'Der Spracherkennungsdienst wurde vom Browser oder System blockiert.',
        'audio-capture': 'Kein Mikrofon gefunden oder das Mikrofon wird bereits verwendet.',
        'language-not-supported': 'Die Sprache Deutsch (de-DE) wird auf diesem Gerät nicht unterstützt.',
        network: 'Netzwerkfehler bei der Spracherkennung. Bitte Internetverbindung prüfen.'
      };
      if (errorMap[event.error]) {
        const msg = errorMap[event.error];
        if (event.error !== 'network') this.setUnavailable(msg);
        this.stop();
        this.showPopup(msg);
      }
    };

    rec.onend = () => {
      if (this.keepRunning && this.activeCard) {
        if (sessionFinal) {
          this.committedText += `${sessionFinal.trim()} `;
        }
        try {
          this.startSession();
          return;
        } catch {}
      }
      this.cleanup();
    };

    try {
      rec.start();
    } catch {
      const msg = 'Die Spracherkennung konnte nicht gestartet werden.';
      this.stop();
      this.showPopup(msg);
    }
  },

  stop() {
    this.keepRunning = false;
    try {
      this.recognition?.stop();
    } catch {}
    this.cleanup();
  },

  cleanup() {
    const prev = this.activeCard;
    this.activeCard = null;
    this.recognition = null;
    this.keepRunning = false;
    this.showBanner(false);
    prev?.syncMicButton();
  }
};

speechManager.init();

/* ==========================================================================
   1. Top-Bar: Controls (Mode, Offline-Badge, Shuffle, Reset) & Stats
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

        <span class="offline-badge" id="offline-badge" title="Alle Kapitel und Bilder sind offline verfügbar">✓ Offline</span>

        <label class="shuffle-toggle" title="Zufällige ungesehene Karte">
          <input type="checkbox" id="shuffle-cb">
          <span>Shuffle</span>
        </label>

        <button type="button" class="reset-btn" id="reset-btn">↺ Reset</button>
        <button type="button" class="reset-btn clear-btn" id="clear-inputs-btn" title="Eingabefelder leeren (Speicher bleibt erhalten)">Clear</button>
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

     this.querySelector('#clear-inputs-btn').addEventListener('click', () => {
      document.querySelectorAll('flash-card').forEach((c) => {
        if (!c.input) return;
        c.input.value = '';
        c.autoResize();
      });
    });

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
      if (!confirm('Möchtest du den gespeicherten Fortschritt für dieses Kapitel wirklich zurücksetzen?')) return;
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
   2. Flash Card (<flash-card>)
   ========================================================================== */
class FlashCard extends HTMLElement {
  autoResize() {
    if (!this.input) return;

    const prevHeight = this.input.getBoundingClientRect().height;
    const prevTransition = this.input.style.transition;

    this.input.style.transition = 'none';
    this.input.style.height = 'auto';
    const contentHeight = this.input.scrollHeight;

    const isDictating = speechManager.activeCard === this && speechManager.keepRunning;
    const isFocused = document.activeElement === this.input || isDictating;

    let targetHeight = contentHeight;
    if (isFocused) {
      const styles = getComputedStyle(this.input);
      const lineHeight = parseFloat(styles.lineHeight) || 22;
      const paddingY = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
      targetHeight = Math.max(contentHeight, lineHeight * 6 + paddingY);
    }

    if (prevHeight > 0 && Math.abs(prevHeight - targetHeight) > 1) {
      this.input.style.height = `${prevHeight}px`;
      void this.input.offsetHeight;
    }

    this.input.style.transition = prevTransition;
    this.input.style.height = `${targetHeight}px`;
  }

  connectedCallback() {
    if (this.dataset.init) return;
    this.dataset.init = '1';

    const qEl = this.querySelector('card-question');
    const aEl = this.querySelector('card-answer');
    const allCards = [...document.querySelectorAll('flash-card')];
    const rawNum = this.getAttribute('number') || String(allCards.indexOf(this) + 1);
    this.cardKey = this.getAttribute('id') || `card-${rawNum}`;

    this.innerHTML = `
      <button type="button" class="mic-btn" title="Antwort diktieren" aria-label="Antwort diktieren" aria-pressed="false">${MIC_ICON_SVG}</button>
      <div class="question-row">
        <span class="question-number">${rawNum.padStart(2, '0')})</span>
      </div>
      <div class="input-row">
        <textarea class="user-input" rows="1" placeholder="Deine Antwort... (Enter wenn leer oder Strg+Enter zum Aufdecken)" aria-label="Deine Antwort"></textarea>        
        <button type="button" class="reveal-btn" title="Antwort aufdecken" aria-label="Antwort aufdecken">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 10 4 15 9 20"></polyline><path d="M20 4v7a4 4 0 0 1-4 4H4"></path></svg>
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
    this.micBtn = this.querySelector('.mic-btn');
    this.btns = [...this.querySelectorAll('.action-btn')];
    this.unknownBtn = this.querySelector('.btn-unknown');

    const saved = store.getChapter().cards[this.cardKey];
    if (saved) {
      this.input.value = saved.text || '';
      if (saved.status) this.setAttribute('status', saved.status);
      if (saved.status || saved.open) this.setAttribute('open', '');
    }

    this.syncMicButton();
    this.micBtn.addEventListener('click', () => speechManager.toggle(this));

    this.input.addEventListener('focus', () => this.autoResize());
    this.input.addEventListener('blur', () => this.autoResize());
    this.input.addEventListener('input', () => {
      this.autoResize();
      this.save();
    });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && (!this.input.value.trim() || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.reveal();
      }
    });

    this.querySelector('.reveal-btn').addEventListener('click', () => this.reveal());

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

  syncMicButton() {
    if (!this.micBtn) return;
    const isRecording = speechManager.activeCard === this && speechManager.keepRunning;
    const isUnavailable = Boolean(speechManager.unavailableReason);

    this.micBtn.classList.toggle('is-recording', isRecording);
    this.micBtn.classList.toggle('is-unavailable', !isRecording && isUnavailable);
    this.micBtn.setAttribute('aria-pressed', String(isRecording));

    if (this.input) {
      this.autoResize();
    }

    if (isRecording) {
      this.micBtn.innerHTML = STOP_ICON_SVG;
      this.micBtn.title = 'Diktat stoppen';
      this.micBtn.setAttribute('aria-label', 'Diktat stoppen');
    } else if (isUnavailable) {
      this.micBtn.innerHTML = `${MIC_ICON_SVG}<span class="mic-qmark" aria-hidden="true">?</span>`;
      this.micBtn.title = 'Diktat nicht verfügbar – klicken für Details';
      this.micBtn.setAttribute('aria-label', 'Diktat nicht verfügbar – klicken für Details');
    } else {
      this.micBtn.innerHTML = MIC_ICON_SVG;
      this.micBtn.title = 'Antwort diktieren';
      this.micBtn.setAttribute('aria-label', 'Antwort diktieren');
    }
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
    if (speechManager.activeCard === this) speechManager.stop();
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
    if (speechManager.activeCard === this) speechManager.stop();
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
   3. Global Enter Key Progression (Quiz Mode)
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
   4. Chapter Loader (from chapters.json)
   ========================================================================== */
let chaptersCache = null;

function renderCards(cards) {
  speechManager.stop();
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

function switchChapter(chapterKey) {
  store.setMeta({ activeChapter: chapterKey });
  document.querySelectorAll('.chapter-tab').forEach((t) =>
    t.setAttribute('aria-selected', String(t.dataset.chapter === chapterKey))
  );

  const data = window.CHAPTERS_DATA;
  if (!data || !Object.keys(data).length) {
    alert('Konnte "chapters.js" nicht laden. Bitte prüfen, ob die Datei vorhanden ist.');
    return;
  }

  const chapter = data[chapterKey] || Object.values(data)[0];
  if (chapter?.cards?.length) renderCards(chapter.cards);
}


document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.chapter-tab[data-chapter]').forEach((tab) =>
    tab.addEventListener('click', () => switchChapter(tab.dataset.chapter))
  );
  switchChapter(store.getChapterId());
});

/* ==========================================================================
   5. PWA Service Worker & Offline Badge
   ========================================================================== */
if ('serviceWorker' in navigator) {
  const showOfflineReady = () => document.getElementById('offline-badge')?.classList.add('ready');

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'CACHE_READY') showOfflineReady();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      if (navigator.serviceWorker.controller || reg.active) showOfflineReady();
    } catch {}
  });
}
