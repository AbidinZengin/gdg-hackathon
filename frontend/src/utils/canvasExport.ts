import { getStroke } from 'perfect-freehand';
import { PAGE_GEOMETRY } from '../config/brand';
import {
  isPenData,
  isTextData,
  type DrawingDto,
  type LineBox,
  type PageBackground,
  type StrokePoint,
} from '../api/types';

export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q'] as Array<string | number>
  );
  d.push('Z');
  return d.join(' ');
}

export function buildFreehandPoints(points: StrokePoint[], width: number, isHighlighter = false): number[][] {
  return getStroke(
    points.map(([x, y, p]) => [x, y, p || 0.5]),
    {
      size: width,
      thinning: isHighlighter ? 0 : 0.48,
      smoothing: 0.55,
      streamline: 0.45,
      simulatePressure: false,
    }
  );
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * API Sözleşmesine uygun 1000×1414 PNG data URL üretir.
 * PDF varsa arka planı çizer, ardından çizimleri ve sol kenara sanal satır numaralarını (1..36) basar.
 */
export async function renderPageToBase64(options: {
  background: PageBackground;
  backgroundUrl: string | null;
  drawings: DrawingDto[];
  includeLineNumbers?: boolean;
  includeText?: boolean;
}): Promise<string> {
  const { WIDTH, HEIGHT, LINE_HEIGHT, LINE_COUNT } = PAGE_GEOMETRY;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Beyaz kağıt tabanı
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 2. PDF arka planı veya kağıt kılavuz çizgileri
  if (options.backgroundUrl) {
    const img = await loadImage(options.backgroundUrl);
    if (img) {
      ctx.drawImage(img, 0, 0, WIDTH, HEIGHT);
    }
  } else if (options.background === 'LINED') {
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1;
    for (let i = 1; i <= LINE_COUNT; i++) {
      const y = i * LINE_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
  } else if (options.background === 'GRID') {
    ctx.strokeStyle = '#ECECF0';
    ctx.lineWidth = 1;
    for (let y = LINE_HEIGHT; y < HEIGHT; y += LINE_HEIGHT) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    for (let x = LINE_HEIGHT; x < WIDTH; x += LINE_HEIGHT) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
  }

  // 3. Çizimler (PEN / HIGHLIGHTER)
  for (const d of options.drawings) {
    if ((d.type === 'PEN' || d.type === 'HIGHLIGHTER') && isPenData(d.data)) {
      if (d.data.points.length === 0) continue;
      const outline = buildFreehandPoints(d.data.points, d.data.width, d.type === 'HIGHLIGHTER');
      const pathStr = getSvgPathFromStroke(outline);
      if (!pathStr) continue;
      ctx.save();
      ctx.globalAlpha = d.data.opacity ?? (d.type === 'HIGHLIGHTER' ? 0.32 : 1);
      ctx.fillStyle = d.data.color;
      ctx.fill(new Path2D(pathStr));
      ctx.restore();
    } else if (options.includeText && d.type === 'TEXT' && isTextData(d.data)) {
      const textData = d.data;
      ctx.save();
      ctx.fillStyle = textData.color || '#09090B';
      const fontSize = textData.fontSize || 22;
      ctx.font = `${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const lines = textData.text.split('\n');
      lines.forEach((lineText, idx) => {
        ctx.fillText(lineText, textData.x, textData.y + fontSize + idx * fontSize * 1.35, textData.width);
      });
      ctx.restore();
    }
  }

  // 4. Sol kenara sanal satır numaraları (1..36, her 40 birimde bir)
  if (options.includeLineNumbers !== false) {
    ctx.save();
    ctx.fillStyle = 'rgba(113, 113, 122, 0.72)';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= LINE_COUNT; i++) {
      const y = (i - 1) * LINE_HEIGHT + LINE_HEIGHT / 2;
      if (y <= HEIGHT - 8) {
        ctx.fillText(String(i).padStart(2, '0'), 14, y);
      }
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

/**
 * `CONTINUE` modu için son satırın mantıksal kutusunu hesaplar.
 */
export function computeLastLineBox(drawings: DrawingDto[]): LineBox | null {
  if (drawings.length === 0) return null;
  let maxLine = 1;
  let minX = 80;
  let maxX = 680;

  for (const d of drawings) {
    if (d.lineTo >= maxLine) {
      maxLine = d.lineTo;
    }
  }

  const lineDrawings = drawings.filter((d) => d.lineTo === maxLine);
  if (lineDrawings.length > 0) {
    const xs: number[] = [];
    for (const d of lineDrawings) {
      if (isPenData(d.data)) {
        for (const pt of d.data.points) xs.push(pt[0]);
      } else if (isTextData(d.data)) {
        xs.push(d.data.x, d.data.x + d.data.width);
      }
    }
    if (xs.length > 0) {
      minX = Math.max(0, Math.min(...xs));
      maxX = Math.min(PAGE_GEOMETRY.WIDTH, Math.max(...xs));
    }
  }

  return {
    x: Math.round(minX),
    y: (maxLine - 1) * PAGE_GEOMETRY.LINE_HEIGHT,
    width: Math.max(180, Math.round(maxX - minX)),
    height: PAGE_GEOMETRY.LINE_HEIGHT,
  };
}
