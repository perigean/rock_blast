export interface GameAssets {
  ship: HTMLImageElement;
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
  const [ship, grayRocks, redRocks] = await Promise.all([
    loadImage('./art/ship.png'),
    Promise.all(Array.from({ length: ROCK_COUNT }, (_, i) => loadImage(`./art/rock-${i}.png`))),
    Promise.all(Array.from({ length: ROCK_COUNT }, (_, i) => loadImage(`./art/rock-red-${i}.png`))),
  ]);

  return { ship, grayRocks, redRocks };
}
