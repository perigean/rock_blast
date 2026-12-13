import { SHIPS, type ShipId } from './ships';

export interface GameAssets {
  ships: Record<ShipId, HTMLImageElement>;
  grayRocks: HTMLImageElement[];
  redRocks: HTMLImageElement[];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

const ROCK_COUNT = 5;

export async function loadGameAssets(): Promise<GameAssets> {
  const [shipImages, grayRocks, redRocks] = await Promise.all([
    Promise.all(SHIPS.map(async (s) => [s.id, await loadImage(s.sprite)] as const)),
    Promise.all(Array.from({ length: ROCK_COUNT }, (_, i) => loadImage(`./art/rock-${i}.png`))),
    Promise.all(Array.from({ length: ROCK_COUNT }, (_, i) => loadImage(`./art/rock-red-${i}.png`))),
  ]);

  const ships = Object.fromEntries(shipImages) as Record<ShipId, HTMLImageElement>;
  return { ships, grayRocks, redRocks };
}
