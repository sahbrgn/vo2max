import { RUNNER_PATHS } from "../components/Brand";

/** Card per le storie di Instagram: 1080 × 1920, bianco e nero, con il logo Nafas Run Club. */
export const STORY_W = 1080;
export const STORY_H = 1920;

export interface StoryContent {
  /** Riga piccola sopra il titolo, es. "Lungo · domenica 29 novembre". */
  kicker: string;
  title: string;
  /** Fino a 3 numeri grandi con la loro etichetta. */
  stats: { value: string; label: string }[];
  /** Foto di sfondo (diventa in bianco e nero). */
  photo?: HTMLImageElement | null;
  /** Barra di avanzamento (0-1), per la sfida del mese. */
  progress?: number;
}

const PAD = 90;

function fontFamily(): string {
  const v = getComputedStyle(document.body).getPropertyValue("--font-title").trim();
  return v ? `${v}, system-ui, sans-serif` : "system-ui, sans-serif";
}

/** Divide il testo in righe che stanno nella larghezza, al massimo `max` (l'ultima con "…"). */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= width || !line) line = test;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const cut = lines.slice(0, max);
  let last = cut[max - 1];
  while (ctx.measureText(`${last}…`).width > width && last.includes(" ")) last = last.slice(0, last.lastIndexOf(" "));
  cut[max - 1] = `${last}…`;
  return cut;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function drawLogo(ctx: CanvasRenderingContext2D, family: string, x: number, y: number) {
  const s = 4; // il simbolo è disegnato su una griglia 24 × 24
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(16, 4.2, 2, 0, Math.PI * 2);
  ctx.stroke();
  for (const d of RUNNER_PATHS) ctx.stroke(new Path2D(d));
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 58px ${family}`;
  ctx.fillText("Nafas", x + 112, y + 52);
  ctx.font = `600 22px ${family}`;
  ctx.globalAlpha = 0.8;
  spaced(ctx, "RUN CLUB", x + 114, y + 86, 6);
  ctx.globalAlpha = 1;
}

function drawBackground(ctx: CanvasRenderingContext2D, photo?: HTMLImageElement | null) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  if (photo) {
    const scale = Math.max(STORY_W / photo.naturalWidth, STORY_H / photo.naturalHeight);
    const w = photo.naturalWidth * scale;
    const h = photo.naturalHeight * scale;
    ctx.save();
    ctx.filter = "grayscale(1) contrast(1.08) brightness(0.92)";
    ctx.drawImage(photo, (STORY_W - w) / 2, (STORY_H - h) / 2, w, h);
    ctx.restore();
    // Senza filtri (Safari vecchi) la foto resta a colori: la scuriamo comunque per il testo.
    const top = ctx.createLinearGradient(0, 0, 0, 420);
    top.addColorStop(0, "rgba(0,0,0,0.65)");
    top.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, STORY_W, 420);
    const bottom = ctx.createLinearGradient(0, STORY_H * 0.38, 0, STORY_H);
    bottom.addColorStop(0, "rgba(0,0,0,0)");
    bottom.addColorStop(0.45, "rgba(0,0,0,0.78)");
    bottom.addColorStop(1, "rgba(0,0,0,0.96)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, STORY_H * 0.38, STORY_W, STORY_H * 0.62);
  } else {
    const glow = ctx.createRadialGradient(STORY_W * 0.7, STORY_H * 0.3, 40, STORY_W * 0.7, STORY_H * 0.3, STORY_W);
    glow.addColorStop(0, "#2a2a2c");
    glow.addColorStop(1, "#000");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STORY_W, STORY_H);
  }
}

/** Disegna la card sul canvas (già dimensionato 1080 × 1920). */
export async function drawStory(canvas: HTMLCanvasElement, c: StoryContent): Promise<void> {
  const family = fontFamily();
  await Promise.all([document.fonts.load(`700 96px ${family}`), document.fonts.load(`500 34px ${family}`)]).catch(() => {});
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d")!;
  drawBackground(ctx, c.photo);
  drawLogo(ctx, family, PAD, 120);

  // Dal basso verso l'alto: frase, numeri, (barra), titolo, riga piccola.
  const width = STORY_W - PAD * 2;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";

  let y = STORY_H - 130;
  ctx.font = `500 34px ${family}`;
  ctx.globalAlpha = 0.75;
  ctx.fillText("Respira, il resto viene correndo.", PAD, y);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(PAD, y - 78, width, 2);
  ctx.globalAlpha = 1;

  y -= 150;
  const stats = c.stats.slice(0, 3);
  const col = width / Math.max(stats.length, 1);
  stats.forEach((s, i) => {
    const x = PAD + i * col;
    ctx.font = `700 76px ${family}`;
    let size = 76;
    while (ctx.measureText(s.value).width > col - 24 && size > 40) ctx.font = `700 ${(size -= 4)}px ${family}`;
    ctx.fillText(s.value, x, y);
    ctx.font = `500 30px ${family}`;
    ctx.globalAlpha = 0.7;
    ctx.fillText(s.label, x, y + 46);
    ctx.globalAlpha = 1;
  });

  y -= 110;
  if (c.progress != null) {
    const p = Math.max(0, Math.min(1, c.progress));
    ctx.globalAlpha = 0.25;
    ctx.fillRect(PAD, y - 18, width, 18);
    ctx.globalAlpha = 1;
    ctx.fillRect(PAD, y - 18, Math.max(18, width * p), 18);
    y -= 70;
  }

  ctx.font = `700 92px ${family}`;
  const lines = wrap(ctx, c.title, width, 4);
  const lh = 100;
  for (let i = lines.length - 1; i >= 0; i--) {
    ctx.fillText(lines[i], PAD, y);
    y -= lh;
  }

  ctx.font = `600 30px ${family}`;
  ctx.globalAlpha = 0.8;
  spaced(ctx, c.kicker.toUpperCase(), PAD, y - 6, 4);
  ctx.globalAlpha = 1;
}

/** La card come file PNG, pronta da condividere o scaricare. */
export function storyFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(new File([b], name, { type: "image/png" })) : reject(new Error("Card non creata."))), "image/png"),
  );
}
