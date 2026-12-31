import * as THREE from 'three';

function createPixelCanvas(size = 16): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

export interface VoxelTextureSet {
  grassTop: THREE.CanvasTexture;
  grassSide: THREE.CanvasTexture;
  cobbleRoad: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  whiteBrick: THREE.CanvasTexture;
  orangeStripe: THREE.CanvasTexture;
  redStripe: THREE.CanvasTexture;
  greenStripe: THREE.CanvasTexture;
  blueStripe: THREE.CanvasTexture;
  goldStripe: THREE.CanvasTexture;
  leaves: THREE.CanvasTexture;
  signTexture: (text: string, bg: string, fg: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeStripeCanvas(c1: string, c2: string): HTMLCanvasElement {
  const [canvas, ctx] = createPixelCanvas(16);
  for (let x = 0; x < 16; x++) {
    ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? c1 : c2;
    ctx.fillRect(x, 0, 1, 16);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 14, 16, 2);
  return canvas;
}

export function createVoxelTextures(maxAniso = 4): VoxelTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // Grass top
  const [gc, gctx] = createPixelCanvas(16);
  const grassShades = ['#6DA34D', '#629843', '#74AE52', '#5B8F3E'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = seededNoise(x, y, 1);
      gctx.fillStyle = grassShades[Math.floor(n * grassShades.length)];
      gctx.fillRect(x, y, 1, 1);
    }
  }

  // Grass side
  const [gsc, gsctx] = createPixelCanvas(16);
  const dirtShades = ['#8B6240', '#7B5434', '#9A6E4A', '#724C2E'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = seededNoise(x, y, 2);
      if (y < 4 + (x % 3 === 0 ? 1 : 0)) {
        gsctx.fillStyle = grassShades[Math.floor(n * 2)];
      } else {
        gsctx.fillStyle = dirtShades[Math.floor(n * dirtShades.length)];
      }
      gsctx.fillRect(x, y, 1, 1);
    }
  }

  // Cobblestone road
  const [rc, rctx] = createPixelCanvas(16);
  const roadShades = ['#4B5563', '#525C6B', '#434C59', '#5E6877'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = seededNoise(x, y, 3);
      rctx.fillStyle = roadShades[Math.floor(n * roadShades.length)];
      rctx.fillRect(x, y, 1, 1);
    }
  }

  // Plaza warm sandstone tiles
  const [pc, pctx] = createPixelCanvas(16);
  const tileShades = ['#E5DDD0', '#DDD3C4', '#ECE6DA', '#D4C8B7'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const isMortar = x === 0 || y === 0 || x === 8 || y === 8;
      pctx.fillStyle = isMortar ? '#C6B8A3' : tileShades[Math.floor(seededNoise(x, y, 4) * tileShades.length)];
      pctx.fillRect(x, y, 1, 1);
    }
  }

  // Wood planks
  const [wc, wctx] = createPixelCanvas(16);
  const woodShades = ['#A67449', '#99673E', '#B48256', '#8D5E37'];
  for (let y = 0; y < 16; y++) {
    const seam = y % 4 === 0;
    for (let x = 0; x < 16; x++) {
      wctx.fillStyle = seam ? '#704929' : woodShades[Math.floor(seededNoise(x, Math.floor(y / 4), 5) * woodShades.length)];
      wctx.fillRect(x, y, 1, 1);
    }
  }

  // White brick
  const [bc, bctx] = createPixelCanvas(16);
  bctx.fillStyle = '#F5F2EC';
  bctx.fillRect(0, 0, 16, 16);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    bctx.fillStyle = '#DCD6CB';
    bctx.fillRect(0, y, 16, 1);
    const offset = row % 2 === 0 ? 0 : 4;
    for (let x = offset; x < 16; x += 8) {
      bctx.fillRect(x, y, 1, 4);
    }
  }

  // Leaves
  const [lc, lctx] = createPixelCanvas(16);
  const leafShades = ['#3F7F2E', '#4A9336', '#326A23', '#5AA844'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      lctx.fillStyle = leafShades[Math.floor(seededNoise(x, y, 9) * leafShades.length)];
      lctx.fillRect(x, y, 1, 1);
    }
  }

  const signTexture = (text: string, bg: string, fg: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = fg;
    ctx.font = 'bold 28px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  return {
    grassTop: track(finalizeTexture(gc, 48, 48, maxAniso)),
    grassSide: track(finalizeTexture(gsc, 1, 1, maxAniso)),
    cobbleRoad: track(finalizeTexture(rc, 2, 16, maxAniso)),
    plazaTile: track(finalizeTexture(pc, 7, 7, maxAniso)),
    woodPlanks: track(finalizeTexture(wc, 2, 2, maxAniso)),
    whiteBrick: track(finalizeTexture(bc, 2, 2, maxAniso)),
    orangeStripe: track(finalizeTexture(makeStripeCanvas('#FF5A00', '#FFFFFF'), 2, 1, maxAniso)),
    redStripe: track(finalizeTexture(makeStripeCanvas('#DC2626', '#FBBF24'), 2, 1, maxAniso)),
    greenStripe: track(finalizeTexture(makeStripeCanvas('#16A34A', '#FFFFFF'), 2, 1, maxAniso)),
    blueStripe: track(finalizeTexture(makeStripeCanvas('#2563EB', '#FDE68A'), 2, 1, maxAniso)),
    goldStripe: track(finalizeTexture(makeStripeCanvas('#F59E0B', '#FFFBEB'), 2, 1, maxAniso)),
    leaves: track(finalizeTexture(lc, 1, 1, maxAniso)),
    signTexture,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
