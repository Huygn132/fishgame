import * as THREE from 'three';
import { sharedAssetCache } from '../core/AssetCache';
import { mulberry32 } from '../core/GeometryUtils';

function createCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.Texture {
  return sharedAssetCache.getOrCreateTexture(key, () => {
    if (typeof document === 'undefined') {
      // Safe headless/Vitest fallback 2x2 DataTexture
      const data = new Uint8Array([220, 220, 220, 255, 200, 200, 200, 255, 200, 200, 200, 255, 220, 220, 220, 255]);
      const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx, width, height);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    texture.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  });
}

export type WoodVariant = 'pier' | 'cedar' | 'dark';

export function getWoodPlankTexture(
  variant: WoodVariant = 'pier',
  repeatX = 2,
  repeatY = 2
): THREE.Texture {
  const palette: Record<WoodVariant, { base: string; grain: string; seam: string }> = {
    pier: { base: '#8C6239', grain: '#77512E', seam: '#4E3629' },
    cedar: { base: '#A66D42', grain: '#915C34', seam: '#5C3921' },
    dark: { base: '#4E3629', grain: '#3E2A1F', seam: '#281B14' },
  };
  const colors = palette[variant];
  const key = `tex-wood-${variant}-${repeatX}x${repeatY}`;

  return createCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      const rand = mulberry32(variant === 'pier' ? 101 : variant === 'cedar' ? 202 : 303);
      ctx.fillStyle = colors.base;
      ctx.fillRect(0, 0, w, h);

      const plankCount = 6;
      const plankH = h / plankCount;
      for (let p = 0; p < plankCount; p++) {
        const y0 = p * plankH;
        // Subtle plank-to-plank shade shift
        ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y0, w, plankH);

        // Wood grain streaks
        ctx.strokeStyle = colors.grain;
        ctx.lineWidth = 1.4;
        for (let g = 0; g < 9; g++) {
          const gy = y0 + 4 + rand() * (plankH - 8);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(
            w * 0.33,
            gy + (rand() - 0.5) * 4,
            w * 0.66,
            gy + (rand() - 0.5) * 4,
            w,
            gy
          );
          ctx.stroke();
        }

        // Plank seam
        ctx.fillStyle = colors.seam;
        ctx.fillRect(0, y0, w, 2);

        // Cross-plank butt seam & nail dots
        const splitX = Math.floor(((p * 97 + 43) % 180) + 36);
        ctx.fillRect(splitX, y0, 2, plankH);
        ctx.fillStyle = '#2B211B';
        ctx.beginPath();
        ctx.arc(splitX - 6, y0 + 7, 1.5, 0, Math.PI * 2);
        ctx.arc(splitX - 6, y0 + plankH - 7, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    repeatX,
    repeatY
  );
}

export function getConcreteTexture(wet = false, repeatX = 2, repeatY = 2): THREE.Texture {
  const key = `tex-concrete-${wet ? 'wet' : 'dry'}-${repeatX}x${repeatY}`;
  return createCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      const rand = mulberry32(wet ? 404 : 505);
      ctx.fillStyle = wet ? '#7E8482' : '#CFCBC2';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 650; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 1 + rand() * 3.2;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,38,44,0.08)';
        ctx.fillRect(x, y, r, r);
      }

      // Expansion joint lines
      ctx.strokeStyle = 'rgba(40,48,54,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
    },
    repeatX,
    repeatY
  );
}

export function getRoofTileTexture(repeatX = 3, repeatY = 3): THREE.Texture {
  const key = `tex-roof-kawara-${repeatX}x${repeatY}`;
  return createCanvasTexture(
    key,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#2C3E55';
      ctx.fillRect(0, 0, w, h);

      const rows = 8;
      const cols = 8;
      const cw = w / cols;
      const rh = h / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#32465F' : '#28384D';
          ctx.fillRect(x + 1, y + 1, cw - 2, rh - 3);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + 2, y + 2, cw - 4, 3);
          ctx.fillStyle = 'rgba(10,16,28,0.35)';
          ctx.fillRect(x, y + rh - 3, cw, 3);
        }
      }
    },
    repeatX,
    repeatY
  );
}

export function getSignboardTexture(
  id: string,
  title: string,
  subtitle: string,
  bgHex = '#F3EBD8',
  borderHex = '#D94E3B',
  textHex = '#1E2A38'
): THREE.Texture {
  const key = `tex-sign-${id}`;
  return createCanvasTexture(key, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    // Double border frame
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.strokeStyle = textHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Decorative corner wave accents
    ctx.fillStyle = borderHex;
    ctx.beginPath();
    ctx.arc(46, 46, 8, 0, Math.PI * 2);
    ctx.arc(w - 46, 46, 8, 0, Math.PI * 2);
    ctx.arc(46, h - 46, 8, 0, Math.PI * 2);
    ctx.arc(w - 46, h - 46, 8, 0, Math.PI * 2);
    ctx.fill();

    // Main title
    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 46px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(title, w / 2, h * 0.43);

    // Subtitle
    ctx.fillStyle = borderHex;
    ctx.font = '600 28px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(subtitle, w / 2, h * 0.69);
  });
}

export function getNorenCurtainTexture(
  id: string,
  kanjiOrText: string,
  bgHex = '#1D4E75',
  textHex = '#F7F1E3'
): THREE.Texture {
  const key = `tex-noren-${id}`;
  return createCanvasTexture(key, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    // Split panel slits
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(w * 0.33 - 2, 14, 4, h - 14);
    ctx.fillRect(w * 0.66 - 2, 14, 4, h - 14);

    // Emblem circles
    ctx.strokeStyle = textHex;
    ctx.lineWidth = 3;
    for (const cx of [w * 0.165, w * 0.5, w * 0.835]) {
      ctx.beginPath();
      ctx.arc(cx, h * 0.52, 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 28px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(kanjiOrText, w * 0.5, h * 0.52);
  });
}
