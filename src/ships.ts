export type ShipId = 'classic' | 'eye' | 'red' | 'greenblue' | 'hand' | 'megablue';

export interface CannonSpec {
  /** Normalized X offset relative to ship draw size (negative = front/left) */
  x: number;
  /** Normalized Y offset relative to ship draw height */
  y: number;
  /** Firing angle in radians (Math.PI = straight left) */
  angle: number;
}

export interface ShipConfig {
  id: ShipId;
  nameJa: string;
  nameEn: string;
  sprite: string;
  unlockScore: number;
  laserCount: number;
  cooldown: number;
  laserSpeed: number;
  /** Which direction the ship nose/cannons point in its raw PNG sprite */
  drawnFacing: 'up' | 'left';
  /** Relative visual size multiplier compared to base ship size */
  sizeScale: number;
  /** Hitbox radius multiplier relative to base ship size (kept forgiving) */
  hitRadiusScale: number;
  isMega?: boolean;
  /** Display hint for fire speed (e.g. Red ship shoots faster than Eye) */
  fastFire?: boolean;
  cannons: CannonSpec[];
}

const MEGABLUE_BUMP_YS = [
  -0.462, -0.404, -0.329, -0.264, -0.211, -0.16, -0.111,
  -0.048, 0.018, 0.088, 0.142, 0.211, 0.267,
];

export const SHIPS: ShipConfig[] = [
  {
    id: 'classic',
    nameJa: 'スターター',
    nameEn: 'Starter',
    sprite: './art/ship.png',
    unlockScore: 0,
    laserCount: 1,
    cooldown: 0.15,
    laserSpeed: 800,
    drawnFacing: 'up',
    sizeScale: 1.0,
    hitRadiusScale: 0.34,
    cannons: [{ x: -0.52, y: 0, angle: Math.PI }],
  },
  {
    id: 'red',
    nameJa: 'レッドシップ',
    nameEn: 'Red Ship',
    sprite: './art/ship-red.png',
    unlockScore: 2000,
    laserCount: 3,
    cooldown: 0.14,
    laserSpeed: 920,
    drawnFacing: 'up',
    sizeScale: 1.08,
    hitRadiusScale: 0.34,
    fastFire: true,
    cannons: [
      { x: -0.26, y: -0.35, angle: Math.PI },
      { x: -0.52, y: 0, angle: Math.PI },
      { x: -0.26, y: 0.35, angle: Math.PI },
    ],
  },
  {
    id: 'greenblue',
    nameJa: 'みどりブルー',
    nameEn: 'Green & Blue',
    sprite: './art/ship-greenblue.png',
    unlockScore: 5000,
    laserCount: 4,
    cooldown: 0.15,
    laserSpeed: 880,
    drawnFacing: 'left',
    sizeScale: 1.38,
    hitRadiusScale: 0.36,
    cannons: [
      { x: -0.28, y: -0.27, angle: Math.PI },
      { x: -0.28, y: -0.09, angle: Math.PI },
      { x: -0.28, y: 0.09, angle: Math.PI },
      { x: -0.28, y: 0.36, angle: Math.PI },
    ],
  },
  {
    id: 'hand',
    nameJa: 'ハンドシップ',
    nameEn: 'Hand Ship',
    sprite: './art/ship-hand.png',
    unlockScore: 12000,
    laserCount: 5,
    cooldown: 0.15,
    laserSpeed: 900,
    drawnFacing: 'up',
    sizeScale: 1.24,
    hitRadiusScale: 0.36,
    cannons: [
      { x: -0.46, y: -0.38, angle: Math.PI },
      { x: -0.46, y: -0.19, angle: Math.PI },
      { x: -0.46, y: 0, angle: Math.PI },
      { x: -0.46, y: 0.19, angle: Math.PI },
      { x: -0.46, y: 0.38, angle: Math.PI },
    ],
  },
  {
    id: 'eye',
    nameJa: 'めだまシップ',
    nameEn: 'Eye Ship',
    sprite: './art/ship-eye.png',
    unlockScore: 500,
    laserCount: 3,
    cooldown: 0.23,
    laserSpeed: 740,
    drawnFacing: 'up',
    sizeScale: 1.06,
    hitRadiusScale: 0.34,
    cannons: [
      { x: -0.44, y: -0.24, angle: Math.PI + 0.09 },
      { x: -0.5, y: 0, angle: Math.PI },
      { x: -0.44, y: 0.24, angle: Math.PI - 0.09 },
    ],
  },
  {
    id: 'megablue',
    nameJa: 'ビッグブルー',
    nameEn: 'Big Blue',
    sprite: './art/ship-megablue.png',
    unlockScore: 30000,
    laserCount: 13,
    cooldown: 0.14,
    laserSpeed: 940,
    drawnFacing: 'left',
    sizeScale: 2.45,
    hitRadiusScale: 0.42,
    isMega: true,
    cannons: MEGABLUE_BUMP_YS.map((y) => ({
      x: -0.18,
      y,
      angle: Math.PI,
    })),
  },
];

export const SHIP_BY_ID: Record<ShipId, ShipConfig> = Object.fromEntries(
  SHIPS.map((s) => [s.id, s]),
) as Record<ShipId, ShipConfig>;

const SELECTED_SHIP_KEY = 'rock_blast_ship';

export function isShipUnlocked(ship: ShipConfig, bestScore: number): boolean {
  return bestScore >= ship.unlockScore;
}

export function loadSelectedShipId(bestScore: number): ShipId {
  try {
    const saved = localStorage.getItem(SELECTED_SHIP_KEY) as ShipId | null;
    if (saved && saved in SHIP_BY_ID && isShipUnlocked(SHIP_BY_ID[saved], bestScore)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'classic';
}

export function saveSelectedShipId(id: ShipId): void {
  try {
    localStorage.setItem(SELECTED_SHIP_KEY, id);
  } catch {
    // Ignore storage errors
  }
}
