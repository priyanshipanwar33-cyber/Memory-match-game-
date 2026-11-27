// =====================================================
//  Memory Match Game - game logic
// =====================================================

// ---------- Card themes ----------
// Each card has text to show and an optional colour.
// \uFE0E forces the plain text version of a symbol (not the emoji version).
const THEMES = {
  code: [
    { text: "C",    color: "#3b6ea5" },
    { text: "C++",  color: "#1d4f91" },
    { text: "Java", color: "#d9480f" },
    { text: "Py",   color: "#2f9e44" },
    { text: "JS",   color: "#b8860b" },
    { text: "SQL",  color: "#7048e8" },
    { text: "HTML", color: "#e8590c" },
    { text: "CSS",  color: "#1c7ed6" },
    { text: "PHP",  color: "#6741d9" },
    { text: "Git",  color: "#c92a2a" },
    { text: "C#",   color: "#862e9c" },
    { text: "Go",   color: "#0b7285" }
  ],
  symbols: [
    { text: "◆\uFE0E", color: "#3b6ea5" },
    { text: "●\uFE0E", color: "#d9480f" },
    { text: "▲\uFE0E", color: "#2f9e44" },
    { text: "■\uFE0E", color: "#7048e8" },
    { text: "✚\uFE0E", color: "#c92a2a" },
    { text: "★\uFE0E", color: "#b8860b" },
    { text: "☾\uFE0E", color: "#0b7285" },
    { text: "☀\uFE0E", color: "#e8590c" },
    { text: "♠\uFE0E", color: "#343a40" },
    { text: "♥\uFE0E", color: "#c2255c" },
    { text: "♦\uFE0E", color: "#d9480f" },
    { text: "♣\uFE0E", color: "#2b8a3e" }
  ],
  emoji: ["🌍", "🔭", "🎧", "📷", "⌚", "🏆", "🎯", "🧭", "🎸", "💎", "🔑", "🚀"]
    .map(e => ({ text: e }))
};

const LEVELS = {
  easy:   { pairs: 6,  cols: 4 },
  medium: { pairs: 8,  cols: 4 },
  hard:   { pairs: 12, cols: 6 }
};

const FLIP_BACK_DELAY = 900;  // ms a wrong pair stays visible
const WIN_DELAY = 1100;       // ms to let the last flip finish before the popup
const SETTINGS_KEY = "memoryMatchSettings";

// ---------- DOM elements ----------
const board = document.getElementById("board");
const levelSelect = document.getElementById("level");
const themeSelect = document.getElementById("theme");
const restartBtn = document.getElementById("restart");
const soundBtn = document.getElementById("sound");
const modeBtn = document.getElementById("mode");
const movesEl = document.getElementById("moves");
const timeEl = document.getElementById("time");
const bestEl = document.getElementById("best");
const winBox = document.getElementById("win-box");
const byeBox = document.getElementById("bye-box");
const starsEl = document.getElementById("stars");
const winText = document.getElementById("win-text");
const newBestEl = document.getElementById("new-best");
const playAgainBtn = document.getElementById("play-again");
const exitBtn = document.getElementById("exit");
const backBtn = document.getElementById("back");
const confettiEl = document.getElementById("confetti");

// ---------- Game state (kept in one object) ----------
const state = {
  firstCard: null,
  secondCard: null,
  lock: false,          // true while a pair is being checked
  moves: 0,
  matchedPairs: 0,
  totalPairs: 0,
  seconds: 0,
  timerId: null,
  flipBackTimer: null,
  winTimer: null,
  soundOn: true,
  dark: false
};

// =====================================================
//  Helpers
// =====================================================

// Fisher-Yates shuffle: every order is equally likely
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// localStorage can fail (private mode etc.), so every call is wrapped
function readStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* storage not available, ignore */
  }
}

// ---------- Best score: fewer moves wins, a faster time breaks a tie ----------
function loadBest(level) {
  const best = readStorage("memoryMatchBest_" + level);
  return best && typeof best.moves === "number" ? best : null;
}

function isBetter(moves, seconds, best) {
  if (best === null) return true;
  if (moves !== best.moves) return moves < best.moves;
  return seconds < best.time;
}

function showBest() {
  const best = loadBest(levelSelect.value);
  bestEl.textContent = best === null ? "-" : best.moves + " moves";
}

// 3 stars for an excellent game, 1 star just for finishing
function getStars(moves, pairs) {
  if (moves <= pairs * 1.5) return 3;
  if (moves <= pairs * 2.5) return 2;
  return 1;
}

// ---------- Saved settings ----------
function saveSettings() {
  writeStorage(SETTINGS_KEY, {
    level: levelSelect.value,
    theme: themeSelect.value,
    dark: state.dark,
    sound: state.soundOn
  });
}

function loadSettings() {
  const saved = readStorage(SETTINGS_KEY) || {};
  levelSelect.value = saved.level in LEVELS ? saved.level : "medium";
  themeSelect.value = saved.theme in THEMES ? saved.theme : "code";
  setDark(saved.dark === true);
  setSound(saved.sound !== false);
}

function setDark(on) {
  state.dark = on;
  document.documentElement.dataset.mode = on ? "dark" : "light";
  modeBtn.textContent = on ? "☀️" : "🌙";
}

function setSound(on) {
  state.soundOn = on;
  soundBtn.textContent = on ? "🔊" : "🔇";
}

// =====================================================
//  Sound (Web Audio API, no audio files needed)
// =====================================================
let audioCtx = null;

function playTone(frequency, duration, type, startAfter) {
  if (!state.soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const start = audioCtx.currentTime + (startAfter || 0);

    osc.type = type || "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.15, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration);
  } catch (e) {
    /* audio not supported, ignore */
  }
}

const sounds = {
  flip:  () => playTone(520, 0.08, "sine"),
  match: () => { playTone(660, 0.12, "triangle"); playTone(880, 0.18, "triangle", 0.1); },
  wrong: () => playTone(180, 0.25, "sawtooth"),
  win:   () => [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.25, "triangle", i * 0.15))
};

// =====================================================
//  Timer
// =====================================================
function startTimer() {
  if (state.timerId !== null) return;
  state.timerId = setInterval(() => {
    state.seconds++;
    timeEl.textContent = state.seconds + "s";
  }, 1000);
}

function stopTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
}

// =====================================================
//  Setting up a game
// =====================================================
function createCard(item) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  card.dataset.symbol = item.text;
  if (item.color) card.style.setProperty("--c", item.color);
  card.setAttribute("aria-label", "Hidden card");
  card.innerHTML =
    '<div class="card-inner">' +
      '<div class="face front"></div>' +
      `<div class="face back">${item.text}</div>` +
    "</div>";
  card.addEventListener("click", () => flipCard(card));
  return card;
}

function startGame() {
  // clear anything left over from the previous game
  clearTimeout(state.flipBackTimer);
  clearTimeout(state.winTimer);
  stopTimer();
  winBox.classList.add("hidden");
  byeBox.classList.add("hidden");
  confettiEl.innerHTML = "";

  const level = LEVELS[levelSelect.value];
  const theme = themeSelect.value;

  state.firstCard = null;
  state.secondCard = null;
  state.lock = false;
  state.moves = 0;
  state.matchedPairs = 0;
  state.totalPairs = level.pairs;
  state.seconds = 0;

  movesEl.textContent = "0";
  timeEl.textContent = "0s";
  showBest();

  // build a fresh, shuffled deck: each item twice
  const items = THEMES[theme].slice(0, level.pairs);
  const deck = shuffle([...items, ...items]);

  board.className = "board theme-" + theme;
  board.style.setProperty("--cols", level.cols);
  board.innerHTML = "";
  deck.forEach(item => board.appendChild(createCard(item)));
}

// =====================================================
//  Game logic
// =====================================================
function flipCard(card) {
  if (state.lock) return;
  if (card === state.firstCard) return;
  if (card.classList.contains("matched")) return;

  startTimer();
  sounds.flip();
  card.classList.add("flipped");

  if (state.firstCard === null) {
    state.firstCard = card;
    return;
  }

  state.secondCard = card;
  state.moves++;
  movesEl.textContent = state.moves;
  checkForMatch();
}

function checkForMatch() {
  state.lock = true;
  const { firstCard, secondCard } = state;

  if (firstCard.dataset.symbol === secondCard.dataset.symbol) {
    handleMatch(firstCard, secondCard);
  } else {
    handleMismatch(firstCard, secondCard);
  }
}

function handleMatch(a, b) {
  [a, b].forEach(card => {
    card.classList.add("matched");
    card.setAttribute("aria-label", "Matched " + card.dataset.symbol);
  });
  state.matchedPairs++;
  setTimeout(sounds.match, 300);
  resetTurn();

  if (state.matchedPairs === state.totalPairs) {
    stopTimer();
    // wait so the player can SEE the last cards flip before the popup
    state.winTimer = setTimeout(endGame, WIN_DELAY);
  }
}

function handleMismatch(a, b) {
  a.classList.add("shake");
  b.classList.add("shake");
  setTimeout(sounds.wrong, 350);

  state.flipBackTimer = setTimeout(() => {
    [a, b].forEach(card => card.classList.remove("flipped", "shake"));
    resetTurn();
  }, FLIP_BACK_DELAY);
}

function resetTurn() {
  state.firstCard = null;
  state.secondCard = null;
  state.lock = false;
}

// =====================================================
//  Game over
// =====================================================
function endGame() {
  const level = levelSelect.value;
  const stars = getStars(state.moves, state.totalPairs);
  const isNewBest = isBetter(state.moves, state.seconds, loadBest(level));

  if (isNewBest) {
    writeStorage("memoryMatchBest_" + level, { moves: state.moves, time: state.seconds });
    showBest();
  }

  starsEl.innerHTML = [1, 2, 3]
    .map(n => `<span class="${n <= stars ? "" : "star-off"}">⭐</span>`)
    .join("");
  winText.textContent =
    `You finished in ${state.moves} moves and ${state.seconds} seconds.`;
  newBestEl.classList.toggle("hidden", !isNewBest);

  winBox.classList.remove("hidden");
  sounds.win();
  launchConfetti();
}

function launchConfetti() {
  const colors = ["#d4b06a", "#3b6ea5", "#a8e6cf", "#ff8fab", "#b8a1ff"];
  confettiEl.innerHTML = "";

  for (let i = 0; i < 70; i++) {
    const piece = document.createElement("span");
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = 2 + Math.random() * 2 + "s";
    piece.style.animationDelay = Math.random() * 0.6 + "s";
    confettiEl.appendChild(piece);
  }
  setTimeout(() => { confettiEl.innerHTML = ""; }, 5000);
}

// =====================================================
//  Buttons and events
// =====================================================
restartBtn.addEventListener("click", startGame);
playAgainBtn.addEventListener("click", startGame);
backBtn.addEventListener("click", startGame);

levelSelect.addEventListener("change", () => { saveSettings(); startGame(); });
themeSelect.addEventListener("change", () => { saveSettings(); startGame(); });

soundBtn.addEventListener("click", () => { setSound(!state.soundOn); saveSettings(); });
modeBtn.addEventListener("click", () => { setDark(!state.dark); saveSettings(); });

exitBtn.addEventListener("click", () => {
  winBox.classList.add("hidden");
  byeBox.classList.remove("hidden");
  window.close(); // only works in some browsers, the message is the fallback
});

loadSettings();
startGame();