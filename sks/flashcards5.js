const META_KEY = `flashcards5_meta_${window.location.pathname}`;
const CHAPTER_PREFIX = `flashcards5_chapter_${window.location.pathname}_`;

function loadMeta() {
  try {
    return JSON.parse(localStorage.getItem(META_KEY)) || { activeChapter: 'default' };
  } catch {
    return { activeChapter: 'default' };
  }
}

function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or private-browsing restrictions
  }
}

function getActiveChapterId() {
  return loadMeta().activeChapter || 'default';
}

function setActiveChapterId(chapterId) {
  const meta = loadMeta();
  meta.activeChapter = chapterId;
  saveMeta(meta);
}

function loadChapterState(chapterId = getActiveChapterId()) {
  try {
    return (
      JSON.parse(localStorage.getItem(CHAPTER_PREFIX + chapterId)) || {
        deck: null,
        cards: {},
        shuffle: false
      }
    );
  } catch {
    return { deck: null, cards: {}, shuffle: false };
  }
}

function saveChapterState(state, chapterId = getActiveChapterId()) {
  try {
    localStorage.setItem(CHAPTER_PREFIX + chapterId, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing restrictions
  }
}

/* Fast smooth-scroll helper (2x faster than default browser smooth scroll) */
function fastScrollToCenter(element, duration = 220) {
  const rect = element.getBoundingClientRect();
  const absoluteTop = window.scrollY + rect.top;
  const targetY = Math.max(
    0,
    absoluteTop - window.innerHeight / 2 + rect.height / 2
  );
  const startY = window.scrollY;
  const distance = targetY - startY;

  if (Math.abs(distance) < 2) return;

  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    window.scrollTo(0, startY + distance * eased);

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

/* ==========================================================================
   1. Sticky Score Bar Web Component (<quiz-stats>)
   ========================================================================== */
const statsTemplate = document.createElement('template');
statsTemplate.innerHTML = `
  <style>
    :host {
      display: block;
    }

    * {
      box-sizing: border-box;
      font-family: inherit;
    }

    .bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.85rem;
      background-color: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(8px);
      border: 1px solid #d1d5db;
      border-radius: 12px;
      padding: 0.55rem 1.1rem;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
      font-size: 0.98rem;
      font-weight: 700;
    }

    .scores {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-shrink: 0;
    }

    .filter-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      background: transparent;
      border: 1.5px solid transparent;
      border-radius: 8px;
      padding: 0.25rem 0.5rem;
      font-size: 0.98rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .filter-btn:hover {
      background-color: #f3f4f6;
    }

    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }

    .stat-correct {
      color: #059669;
    }
    .stat-correct .dot {
      background-color: #10b981;
    }
    .stat-correct[aria-pressed="true"] {
      background-color: #ecfdf5;
      border-color: #10b981;
    }

    .stat-unknown {
      color: #d97706;
    }
    .stat-unknown .dot {
      background-color: #f59e0b;
    }
    .stat-unknown[aria-pressed="true"] {
      background-color: #fffbeb;
      border-color: #f59e0b;
    }

    .stat-false {
      color: #dc2626;
    }
    .stat-false .dot {
      background-color: #ef4444;
    }
    .stat-false[aria-pressed="true"] {
      background-color: #fef2f2;
      border-color: #ef4444;
    }

    .total-btn {
      background: transparent;
      border: 1.5px solid transparent;
      border-radius: 8px;
      padding: 0.25rem 0.45rem;
      color: #6b7280;
      font-size: 0.95rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .total-btn:hover {
      background-color: #f3f4f6;
      color: #111827;
    }

    /* Middle Segmented Progress Bar */
    .progress-track {
      flex: 1;
      min-width: 80px;
      height: 12px;
      background-color: #cbd5e1;
      border: 1px solid #94a3b8;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      justify-content: flex-start;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.12);
    }

    .progress-segment {
      height: 100%;
      width: 0%;
      transition: width 0.3s ease;
    }

    .seg-correct {
      background-color: #10b981;
    }

    .seg-unknown {
      background-color: #f59e0b;
    }

    .seg-false {
      background-color: #ef4444;
    }

    .controls {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 0.45rem;
    }

    .shuffle-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: #374151;
      cursor: pointer;
      user-select: none;
      padding: 0.3rem 0.65rem;
      border-radius: 8px;
      border: 1px solid #d1d5db;
      background-color: #f9fafb;
      transition: all 0.15s ease;
    }

    .shuffle-toggle:hover {
      background-color: #f3f4f6;
    }

    .shuffle-toggle:has(input:checked) {
      background-color: #eef2ff;
      border-color: #6366f1;
      color: #4338ca;
    }

    .shuffle-toggle input {
      accent-color: #4f46e5;
      width: 15px;
      height: 15px;
      cursor: pointer;
      margin: 0;
    }

    .reset-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.3rem 0.55rem;
      border-radius: 8px;
      border: 1px solid #d1d5db;
      background-color: #f9fafb;
      color: #6b7280;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .reset-btn:hover {
      background-color: #fee2e2;
      border-color: #fca5a5;
      color: #dc2626;
    }

    @media (max-width: 560px) {
      .bar {
        flex-wrap: wrap;
        gap: 0.6rem;
      }
      .progress-track {
        order: 3;
        flex-basis: 100%;
      }
    }
  </style>

  <div class="bar" role="status" aria-live="polite">
    <div class="scores" role="group" aria-label="Filter cards by status">
      <button type="button" class="filter-btn stat-correct" data-filter="correct" aria-pressed="false" title="Filter: Correct cards">
        <span class="dot"></span>
        <span id="count-correct">0</span>
      </button>

      <button type="button" class="filter-btn stat-unknown" data-filter="unknown" aria-pressed="false" title="Filter: Don't know cards">
        <span class="dot"></span>
        <span id="count-unknown">0</span>
      </button>

      <button type="button" class="filter-btn stat-false" data-filter="false" aria-pressed="false" title="Filter: Wrong cards">
        <span class="dot"></span>
        <span id="count-false">0</span>
      </button>

      <button type="button" class="total-btn" id="clear-filter-btn" title="Show all cards">/ <span id="total-cards">0</span></button>
    </div>

    <div class="progress-track" aria-hidden="true">
      <div class="progress-segment seg-correct" id="bar-correct"></div>
      <div class="progress-segment seg-unknown" id="bar-unknown"></div>
      <div class="progress-segment seg-false" id="bar-false"></div>
    </div>

    <div class="controls">
      <label class="shuffle-toggle" title="Jump to a random unseen card">
        <input type="checkbox" id="shuffle-checkbox">
        <span>Shuffle</span>
      </label>
      <button type="button" class="reset-btn" id="reset-btn" title="Clear saved answers and scores for this chapter" aria-label="Reset current chapter">↺</button>
    </div>
  </div>
`;

class QuizStats extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(statsTemplate.content.cloneNode(true));
    this.activeFilter = null;
  }

  connectedCallback() {
    this.correctEl = this.shadowRoot.getElementById('count-correct');
    this.unknownEl = this.shadowRoot.getElementById('count-unknown');
    this.falseEl = this.shadowRoot.getElementById('count-false');
    this.totalEl = this.shadowRoot.getElementById('total-cards');

    this.barCorrect = this.shadowRoot.getElementById('bar-correct');
    this.barUnknown = this.shadowRoot.getElementById('bar-unknown');
    this.barFalse = this.shadowRoot.getElementById('bar-false');

    this.filterBtns = this.shadowRoot.querySelectorAll('.filter-btn');
    this.clearFilterBtn = this.shadowRoot.getElementById('clear-filter-btn');
    this.shuffleCheckbox = this.shadowRoot.getElementById('shuffle-checkbox');
    this.resetBtn = this.shadowRoot.getElementById('reset-btn');

    this.syncShuffleFromStorage();

    this.filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.filter;
        this.activeFilter = this.activeFilter === chosen ? null : chosen;
        this.applyFilter();
      });
    });

    this.clearFilterBtn.addEventListener('click', () => {
      this.activeFilter = null;
      this.applyFilter();
    });

    this.shuffleCheckbox.addEventListener('change', () => {
      const state = loadChapterState();
      state.shuffle = this.shuffleCheckbox.checked;
      saveChapterState(state);
    });

    this.resetBtn.addEventListener('click', () => {
      const state = loadChapterState();
      state.cards = {};
      saveChapterState(state);
      this.activeFilter = null;
      document.querySelectorAll('flash-card').forEach((card) => card.resetCard());
      this.applyFilter();
      this.updateCounts();
    });

    this.updateCounts();
    document.addEventListener('card-status-change', () => {
      this.updateCounts();
      this.applyFilter();
    });

    document.addEventListener('chapter-changed', () => {
      this.activeFilter = null;
      this.syncShuffleFromStorage();
      this.applyFilter();
      this.updateCounts();
    });
  }

  syncShuffleFromStorage() {
    const saved = loadChapterState();
    this.shuffleCheckbox.checked = Boolean(saved.shuffle);
  }

  get isShuffleEnabled() {
    return this.shuffleCheckbox ? this.shuffleCheckbox.checked : false;
  }

  applyFilter() {
    this.filterBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.filter === this.activeFilter);
    });

    document.querySelectorAll('flash-card').forEach((card) => {
      if (!this.activeFilter) {
        card.hidden = false;
      } else {
        card.hidden = card.getAttribute('status') !== this.activeFilter;
      }
    });
  }

  updateCounts() {
    const cards = document.querySelectorAll('flash-card');
    const total = cards.length;
    let correct = 0;
    let unknown = 0;
    let incorrect = 0;

    cards.forEach((card) => {
      const status = card.getAttribute('status');
      if (status === 'correct') correct++;
      else if (status === 'unknown') unknown++;
      else if (status === 'false') incorrect++;
    });

    this.correctEl.textContent = correct;
    this.unknownEl.textContent = unknown;
    this.falseEl.textContent = incorrect;
    this.totalEl.textContent = total;

    if (total > 0) {
      this.barCorrect.style.width = `${(correct / total) * 100}%`;
      this.barUnknown.style.width = `${(unknown / total) * 100}%`;
      this.barFalse.style.width = `${(incorrect / total) * 100}%`;
    } else {
      this.barCorrect.style.width = '0%';
      this.barUnknown.style.width = '0%';
      this.barFalse.style.width = '0%';
    }
  }
}

customElements.define('quiz-stats', QuizStats);

/* ==========================================================================
   2. Flash Card Web Component (<flash-card>)
   ========================================================================== */
const cardTemplate = document.createElement('template');
cardTemplate.innerHTML = `
  <style>
    :host {
      display: block;
    }

    * {
      box-sizing: border-box;
      font-family: inherit;
    }

    article {
      background-color: #ffffff;
      border: 2px solid #cbd5e1;
      border-radius: 12px;
      padding: 1rem 1.15rem;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.05);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    :host([active]) article {
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25), 0 4px 12px rgba(0, 0, 0, 0.08);
    }

    :host([status="correct"]) article {
      border-color: #10b981;
    }

    :host([status="false"]) article {
      border-color: #ef4444;
    }

    :host([status="unknown"]) article {
      border-color: #f59e0b;
    }

    .question-row {
      display: flex;
      align-items: baseline;
      gap: 0.65rem;
    }

    .question-number {
      flex-shrink: 0;
      font-size: 1.05rem;
      font-weight: 700;
      line-height: 1.4;
      color: #4338ca;
      font-variant-numeric: tabular-nums;
    }

    .input-row {
      display: flex;
      align-items: stretch;
      gap: 0.5rem;
      margin-top: 0.65rem;
    }

    .user-input {
      flex: 1;
      min-height: 44px;
      padding: 0.45rem 0.7rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.92rem;
      line-height: 1.4;
      color: #111827;
      resize: vertical;
      background-color: #f9fafb;
      transition: border-color 0.2s ease, background-color 0.2s ease;
    }

    .user-input:focus {
      outline: none;
      border-color: #4f46e5;
      background-color: #ffffff;
    }

    .reveal-btn {
      flex-shrink: 0;
      width: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background-color: #f8fafc;
      color: #4f46e5;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .reveal-btn:hover {
      background-color: #eef2ff;
      border-color: #6366f1;
    }

    .reveal-btn:focus-visible {
      outline: 2px solid #4f46e5;
      outline-offset: 2px;
    }

    .reveal-btn:active {
      transform: scale(0.96);
    }

    .reveal-wrapper {
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows 0.25s ease;
    }

    :host([open]) .reveal-wrapper {
      grid-template-rows: 1fr;
    }

    .reveal-inner {
      overflow: hidden;
    }

    .answer-box {
      margin-top: 0.65rem;
      padding: 0.65rem 0.85rem;
      border-radius: 8px;
      background-color: #ecfdf5;
      border: 1px solid #a7f3d0;
    }

    .answer-label {
      display: block;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #059669;
      margin-bottom: 0.2rem;
    }

    .actions {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.5rem;
      margin-top: 0.5rem;
    }

    .action-btn {
      padding: 0.4rem 0.5rem;
      border-radius: 7px;
      border: 1px solid #cbd5e1;
      background-color: #ffffff;
      font-size: 0.82rem;
      font-weight: 600;
      color: #374151;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .action-btn:hover {
      background-color: #f9fafb;
    }

    .action-btn:focus-visible {
      outline: 2px solid #4f46e5;
      outline-offset: 2px;
    }

    .btn-false[aria-pressed="true"] {
      background-color: #ef4444;
      border-color: #ef4444;
      color: #ffffff;
    }

    .btn-unknown[aria-pressed="true"] {
      background-color: #f59e0b;
      border-color: #f59e0b;
      color: #ffffff;
    }

    .btn-correct[aria-pressed="true"] {
      background-color: #10b981;
      border-color: #10b981;
      color: #ffffff;
    }
  </style>

  <article>
    <div class="question-row">
      <span class="question-number" aria-hidden="true"></span>
      <slot name="question"></slot>
    </div>

    <div class="input-row">
      <textarea class="user-input" rows="2" placeholder="Your answer... (Enter when empty or Ctrl+Enter to reveal)" aria-label="Your answer"></textarea>
      <button type="button" class="reveal-btn" title="Reveal answer" aria-label="Reveal answer">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="9 10 4 15 9 20"></polyline>
          <path d="M20 4v7a4 4 0 0 1-4 4H4"></path>
        </svg>
      </button>
    </div>

    <div class="reveal-wrapper" aria-hidden="true">
      <div class="reveal-inner">
        <div class="answer-box">
          <span class="answer-label">Correct Answer</span>
          <slot name="answer"></slot>
        </div>

        <div class="actions" role="group" aria-label="Rate your answer">
          <button type="button" class="action-btn btn-false" data-status="false" aria-pressed="false">✕ False</button>
          <button type="button" class="action-btn btn-unknown" data-status="unknown" aria-pressed="false">? I don't know</button>
          <button type="button" class="action-btn btn-correct" data-status="correct" aria-pressed="false">✓ Correct</button>
        </div>
      </div>
    </div>
  </article>
`;

function setActiveCard(targetCard) {
  document.querySelectorAll('flash-card').forEach((c) => {
    if (c === targetCard) c.setAttribute('active', '');
    else c.removeAttribute('active');
  });
}

class FlashCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(cardTemplate.content.cloneNode(true));
  }

  connectedCallback() {
    const questionEl = this.querySelector('card-question');
    const answerEl = this.querySelector('card-answer');
    if (questionEl) questionEl.setAttribute('slot', 'question');
    if (answerEl) answerEl.setAttribute('slot', 'answer');

    const allCards = Array.from(document.querySelectorAll('flash-card'));
    const rawNum = this.getAttribute('number') || String(allCards.indexOf(this) + 1);
    this.cardKey = this.getAttribute('id') || `card-${rawNum}`;

    const numberEl = this.shadowRoot.querySelector('.question-number');
    numberEl.textContent = `${rawNum.padStart(2, '0')})`;

    this.userInput = this.shadowRoot.querySelector('.user-input');
    this.revealBtn = this.shadowRoot.querySelector('.reveal-btn');
    this.revealWrapper = this.shadowRoot.querySelector('.reveal-wrapper');
    this.actionBtns = Array.from(this.shadowRoot.querySelectorAll('.action-btn'));
    this.unknownBtn = this.shadowRoot.querySelector('.btn-unknown');

    this.restoreCardState();

    this.addEventListener('focusin', () => setActiveCard(this));
    this.addEventListener('click', () => setActiveCard(this));

    this.userInput.addEventListener('input', () => {
      this.persistCardState();
    });

    // Enter when empty (or Ctrl+Enter anytime) -> reveal answer & focus middle "I don't know" button
    // Enter when text is typed -> default newline
    this.userInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const isEmpty = this.userInput.value.trim().length === 0;
        if (isEmpty || e.ctrlKey || e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          this.revealAndFocusUnknown();
        }
      }
    });

    this.revealBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.revealAndFocusUnknown();
    });

    this.actionBtns.forEach((btn, idx) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleAssessment(btn.dataset.status);
        this.scrollToNextCard();
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          const nextIdx = (idx + 1) % this.actionBtns.length;
          this.actionBtns[nextIdx].focus({ preventScroll: true });
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          const prevIdx = (idx - 1 + this.actionBtns.length) % this.actionBtns.length;
          this.actionBtns[prevIdx].focus({ preventScroll: true });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          this.setStatus(btn.dataset.status);
          this.scrollToNextCard();
        }
      });
    });
  }

  revealAndFocusUnknown() {
    setActiveCard(this);
    this.revealAnswer();
    this.persistCardState();
    if (this.unknownBtn) {
      this.unknownBtn.focus({ preventScroll: true });
    }
  }

  restoreCardState() {
    const state = loadChapterState();
    const cardData = state.cards[this.cardKey];
    if (!cardData) return;

    if (typeof cardData.text === 'string') {
      this.userInput.value = cardData.text;
    }

    if (cardData.status) {
      this.setAttribute('status', cardData.status);
      this.revealAnswer();
      this.actionBtns.forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.status === cardData.status);
      });
    } else if (cardData.open) {
      this.revealAnswer();
    }
  }

  persistCardState() {
    const state = loadChapterState();
    state.cards[this.cardKey] = {
      text: this.userInput.value,
      status: this.getAttribute('status') || null,
      open: this.hasAttribute('open')
    };
    saveChapterState(state);
  }

  resetCard() {
    this.userInput.value = '';
    this.removeAttribute('status');
    this.removeAttribute('open');
    this.removeAttribute('active');
    this.revealWrapper.setAttribute('aria-hidden', 'true');
    this.actionBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  revealAnswer() {
    this.setAttribute('open', '');
    this.revealWrapper.setAttribute('aria-hidden', 'false');
  }

  setStatus(status) {
    this.setAttribute('status', status);
    this.revealAnswer();
    this.actionBtns.forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.status === status);
    });
    this.persistCardState();
    this.dispatchEvent(new CustomEvent('card-status-change', { bubbles: true }));
  }

  handleAssessment(chosenStatus) {
    const currentStatus = this.getAttribute('status');
    const nextStatus = currentStatus === chosenStatus ? null : chosenStatus;

    if (nextStatus) {
      this.setStatus(nextStatus);
    } else {
      this.removeAttribute('status');
      this.actionBtns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      this.persistCardState();
      this.dispatchEvent(new CustomEvent('card-status-change', { bubbles: true }));
    }
  }

  scrollToNextCard() {
    const visibleCards = Array.from(document.querySelectorAll('flash-card')).filter(
      (card) => !card.hidden
    );
    const statsBar = document.querySelector('quiz-stats');
    const shuffle = statsBar && statsBar.isShuffleEnabled;

    let targetCard = null;

    if (shuffle) {
      const unseen = visibleCards.filter(
        (card) => card !== this && !card.hasAttribute('status')
      );
      if (unseen.length > 0) {
        const randomIndex = Math.floor(Math.random() * unseen.length);
        targetCard = unseen[randomIndex];
      }
    } else {
      const currentIndex = visibleCards.indexOf(this);
      if (currentIndex >= 0 && currentIndex < visibleCards.length - 1) {
        targetCard = visibleCards[currentIndex + 1];
      }
    }

    if (targetCard) {
      setActiveCard(targetCard);
      fastScrollToCenter(targetCard, 220);
      const nextInput = targetCard.shadowRoot.querySelector('.user-input');
      if (nextInput) {
        setTimeout(() => nextInput.focus({ preventScroll: true }), 230);
      }
    }
  }
}

customElements.define('flash-card', FlashCard);

/* ==========================================================================
   3. Global Enter Key Progression (Top-to-Bottom Flow Outside Textarea)
   ========================================================================== */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.defaultPrevented) return;

  const path = e.composedPath();
  const isInTextarea = path.some((el) => el && el.tagName === 'TEXTAREA');
  if (isInTextarea) return;

  const isTopControl = path.some(
    (el) =>
      el &&
      (el.tagName === 'QUIZ-STATS' ||
        (el.classList &&
          (el.classList.contains('chapter-tab') || el.classList.contains('deck-navbar'))))
  );
  if (isTopControl) return;

  const visibleCards = Array.from(document.querySelectorAll('flash-card')).filter(
    (card) => !card.hidden
  );
  if (visibleCards.length === 0) return;

  e.preventDefault();

  let activeCard =
    path.find((el) => el && el.tagName === 'FLASH-CARD') ||
    document.querySelector('flash-card[active]');

  // Step 1: If no card is active yet, go to the first card (or random unseen if Shuffle is on)
  if (!activeCard || activeCard.hidden) {
    const statsBar = document.querySelector('quiz-stats');
    const shuffle = statsBar && statsBar.isShuffleEnabled;
    let firstTarget = visibleCards[0];

    if (shuffle) {
      const unseen = visibleCards.filter((c) => !c.hasAttribute('status'));
      if (unseen.length > 0) {
        firstTarget = unseen[Math.floor(Math.random() * unseen.length)];
      }
    }

    setActiveCard(firstTarget);
    fastScrollToCenter(firstTarget, 220);
    const input = firstTarget.shadowRoot.querySelector('.user-input');
    if (input) setTimeout(() => input.focus({ preventScroll: true }), 230);
    return;
  }

  // Step 2: If active card's answer is hidden, reveal answer & focus middle "I don't know" button
  if (!activeCard.hasAttribute('open')) {
    activeCard.revealAndFocusUnknown();
    return;
  }

  // Step 3: If answer is already revealed, mark "I don't know" (if unrated) and advance
  if (!activeCard.hasAttribute('status')) {
    activeCard.setStatus('unknown');
  }
  activeCard.scrollToNextCard();
});

/* ==========================================================================
   4. HTML File Importer, Per-Chapter Storage & Pattern Parser
   ========================================================================== */
function renderCardList(cards) {
  const deck = document.querySelector('.deck');
  if (!deck) return;

  deck.innerHTML = '';

  cards.forEach((item) => {
    const flashCard = document.createElement('flash-card');
    flashCard.setAttribute('number', item.number);

    const questionEl = document.createElement('card-question');
    questionEl.innerHTML = item.question;

    const answerEl = document.createElement('card-answer');
    answerEl.innerHTML = item.answer;

    flashCard.appendChild(questionEl);
    flashCard.appendChild(answerEl);
    deck.appendChild(flashCard);
  });

  document.dispatchEvent(new CustomEvent('chapter-changed'));
}

function parseRawHtmlCards(rawHtmlString, baseUrl = null, localImageMap = null) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtmlString, 'text/html');

  // Resolve image paths (either from local folder map or relative to the fetched URL)
  doc.body.querySelectorAll('img[src]').forEach((img) => {
    const rawSrc = img.getAttribute('src');
    if (!rawSrc || rawSrc.startsWith('data:') || rawSrc.startsWith('http')) return;

    if (localImageMap) {
      const decodedName = decodeURIComponent(rawSrc).split('/').pop().toLowerCase();
      if (localImageMap.has(decodedName)) {
        img.setAttribute('src', localImageMap.get(decodedName));
        return;
      }
    }

    if (baseUrl) {
      const resolvedBase = new URL(baseUrl, window.location.href);
      img.setAttribute('src', new URL(rawSrc, resolvedBase).href);
    }
  });

  const firstMarker = doc.querySelector('p.line') || doc.querySelector('p');
  const root = firstMarker ? firstMarker.parentElement : doc.body;
  const nodes = Array.from(root.children);

  const cards = [];
  let current = null;

  for (const el of nodes) {
    // 1. Divider <p class="line"></p> closes the current card block
    if (el.matches('p.line')) {
      if (current && current.question) {
        cards.push({
          number: current.number,
          question: current.question,
          answer: current.answerParts.join('')
        });
        current = null;
      }
      continue;
    }

    // 2. Match "<p>Nummer 12:</p>"
    if (el.tagName === 'P') {
      const text = el.textContent.trim();
      const numMatch = text.match(/^Nummer\s+(\d+)\s*:?$/i);
      if (numMatch) {
        if (current && current.question) {
          cards.push({
            number: current.number,
            question: current.question,
            answer: current.answerParts.join('')
          });
        }
        current = {
          number: numMatch[1],
          question: '',
          answerParts: []
        };
        continue;
      }
    }

    // 3. Inside an active card block
    if (current) {
      const hasImg = el.tagName === 'IMG' || Boolean(el.querySelector('img'));
      const plainText = el.textContent.trim();

      if (!current.question) {
        if (!plainText && !hasImg) continue;
        const strongEl = el.querySelector('strong');
        current.question = strongEl ? strongEl.innerHTML.trim() : el.innerHTML.trim();
      } else if (current.answerParts.length === 0 && hasImg && !plainText) {
        // Image-only block right after the question belongs to the Question
        current.question += el.outerHTML;
      } else {
        const hasContent =
          plainText.length > 0 ||
          hasImg ||
          Boolean(el.querySelector('svg, table, ul, ol'));
        if (hasContent) {
          current.answerParts.push(el.outerHTML);
        }
      }
    }
  }

  if (current && current.question) {
    cards.push({
      number: current.number,
      question: current.question,
      answer: current.answerParts.join('')
    });
  }

  return cards;
}

function highlightActiveChapterTab(chapterId) {
  document.querySelectorAll('.chapter-tab').forEach((tab) => {
    const isActive = Boolean(chapterId && tab.dataset.url === chapterId);
    tab.setAttribute('aria-selected', String(isActive));
  });
}

async function switchToChapter(url) {
  setActiveChapterId(url);
  highlightActiveChapterTab(url);

  const chapterState = loadChapterState(url);

  if (Array.isArray(chapterState.deck) && chapterState.deck.length > 0) {
    renderCardList(chapterState.deck);
    return;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawHtml = await response.text();
    const cards = parseRawHtmlCards(rawHtml, url);

    if (cards.length > 0) {
      chapterState.deck = cards;
      saveChapterState(chapterState, url);
      renderCardList(cards);
    }
  } catch (err) {
    alert(
      `Could not load "${decodeURIComponent(url)}".\nMake sure the file exists in the same folder and is served via a web server (or use "Import HTML").`
    );
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const activeChapter = getActiveChapterId();
  highlightActiveChapterTab(activeChapter);

  const chapterState = loadChapterState(activeChapter);
  if (Array.isArray(chapterState.deck) && chapterState.deck.length > 0) {
    renderCardList(chapterState.deck);
  }

  document.querySelectorAll('.chapter-tab[data-url]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const url = tab.dataset.url;
      if (url) switchToChapter(url);
    });
  });

  const importTrigger = document.getElementById('import-trigger');
  const importer = document.getElementById('html-importer');
  if (!importTrigger || !importer) return;

  importTrigger.addEventListener('click', () => {
    importer.click();
  });

  importer.addEventListener('change', async (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;

    const htmlFile = files.find((f) => /\.html?$/i.test(f.name));
    if (!htmlFile) return;

    const imageMap = new Map();
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));

    await Promise.all(
      imageFiles.map(
        (imgFile) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              imageMap.set(imgFile.name.toLowerCase(), reader.result);
              resolve();
            };
            reader.readAsDataURL(imgFile);
          })
      )
    );

    const rawHtml = await htmlFile.text();
    const cards = parseRawHtmlCards(rawHtml, null, imageMap);

    if (cards.length > 0) {
      const customChapterId = `import:${htmlFile.name}`;
      setActiveChapterId(customChapterId);
      highlightActiveChapterTab(null);

      const state = loadChapterState(customChapterId);
      state.deck = cards;
      saveChapterState(state, customChapterId);

      renderCardList(cards);
    }

    importer.value = '';
  });
});

/* ==========================================================================
   5. PWA Service Worker Registration
   ========================================================================== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .catch((err) => console.warn('Service Worker registration failed:', err));
  });
}
