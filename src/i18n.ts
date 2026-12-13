export type Lang = 'ja' | 'en';

export interface Translations {
  title: string;
  start: string;
  chooseShipBtn: string;
  hangarTitle: string;
  select: string;
  selected: string;
  back: string;
  unlockAt: (score: number) => string;
  lasers: (count: number) => string;
  fastTag: string;
  unlockedToast: (shipName: string) => string;
  controlsHint: string;
  score: string;
  best: string;
  pause: string;
  paused: string;
  resume: string;
  restart: string;
  gameOver: string;
  playAgain: string;
  toTitle: string;
  newBest: string;
  gamepadReady: string;
}

const STRINGS: Record<Lang, Translations> = {
  ja: {
    title: 'ロックブラスト',
    start: 'スタート',
    chooseShipBtn: 'のりものをえらぶ',
    hangarTitle: 'のりものをえらぶ',
    select: 'えらぶ',
    selected: 'せんたくちゅう',
    back: 'もどる',
    unlockAt: (n) => `${n.toLocaleString()} てんでかいほう`,
    lasers: (n) => `レーザー ×${n}`,
    fastTag: 'はやい！',
    unlockedToast: (name) => `✨ ${name} が かいほう！`,
    controlsHint: 'ドラッグしていどう ・ タップではっしゃ',
    score: 'スコア',
    best: 'ベスト',
    pause: 'ポーズ',
    paused: 'ポーズ',
    resume: 'つづける',
    restart: 'はじめから',
    gameOver: 'ゲームオーバー',
    playAgain: 'もういちど',
    toTitle: 'タイトルへ',
    newBest: 'しんきろく！',
    gamepadReady: 'コントローラー OK',
  },
  en: {
    title: 'ROCK BLAST',
    start: 'START',
    chooseShipBtn: 'CHOOSE SHIP',
    hangarTitle: 'CHOOSE SHIP',
    select: 'SELECT',
    selected: 'SELECTED',
    back: 'BACK',
    unlockAt: (n) => `Score ${n.toLocaleString()}`,
    lasers: (n) => `${n} ${n === 1 ? 'Laser' : 'Lasers'}`,
    fastTag: 'Fast!',
    unlockedToast: (name) => `✨ ${name} Unlocked!`,
    controlsHint: 'Drag to fly · Tap to blast',
    score: 'SCORE',
    best: 'BEST',
    pause: 'Pause',
    paused: 'PAUSED',
    resume: 'RESUME',
    restart: 'RESTART',
    gameOver: 'GAME OVER',
    playAgain: 'PLAY AGAIN',
    toTitle: 'TITLE',
    newBest: 'NEW BEST!',
    gamepadReady: 'Gamepad Ready',
  },
};

const STORAGE_KEY = 'rock_blast_lang';

export function loadSavedLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ja' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'ja';
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

export function t(lang: Lang): Translations {
  return STRINGS[lang];
}
