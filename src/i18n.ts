export type Lang = 'ja' | 'en';

export interface Translations {
  title: string;
  start: string;
  controlsHint: string;
  score: string;
  best: string;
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
    controlsHint: 'ドラッグしていどう ・ タップではっしゃ',
    score: 'スコア',
    best: 'ベスト',
    gameOver: 'ゲームオーバー',
    playAgain: 'もういちど',
    toTitle: 'タイトルへ',
    newBest: 'しんきろく！',
    gamepadReady: 'コントローラー OK',
  },
  en: {
    title: 'ROCK BLAST',
    start: 'START',
    controlsHint: 'Drag to fly · Tap to blast',
    score: 'SCORE',
    best: 'BEST',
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
