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
  /** Il numero protagonista (es. "8" km) per i modelli "Numero" e "Sticker". */
  big: { value: string; unit: string };
  /** Righe etichetta/valore per il modello "Mono" (tipo scontrino). */
  rows: [string, string][];
  /** Data breve, es. "02.12.26". */
  date: string;
  /** Foto di sfondo (diventa in bianco e nero). */
  photo?: HTMLImageElement | null;
  /** Barra di avanzamento (0-1), per la sfida del mese. */
  progress?: number;
  /** Percorso della corsa [lat, lon], disegnato come una linea bianca. */
  route?: [number, number][];
}

/** Lo spazio del percorso in ogni modello: sopra i testi. */
const ROUTE_BOX: Record<StoryTemplate, { y: number; h: number }> = {
  classica: { y: 320, h: 640 },
  numero: { y: 320, h: 560 },
  mono: { y: 300, h: 760 },
  editoriale: { y: 330, h: 800 },
  sticker: { y: 150, h: 360 },
};

/** Disegna il percorso centrato nel riquadro, con le proporzioni giuste (longitudine schiacciata con la latitudine). */
export function drawRoute(ctx: CanvasRenderingContext2D, route: [number, number][], x: number, y: number, w: number, h: number, line = 10) {
  if (route.length < 2) return;
  const k = Math.cos((route[0][0] * Math.PI) / 180);
  const xs = route.map((p) => p[1] * k);
  const ys = route.map((p) => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1e-6;
  const spanY = Math.max(...ys) - minY || 1e-6;
  const scale = Math.min((w - line * 2) / spanX, (h - line * 2) / spanY);
  const ox = x + (w - spanX * scale) / 2;
  const oy = y + (h - spanY * scale) / 2;
  ctx.save();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = line;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  route.forEach((_, i) => {
    const px = ox + (xs[i] - minX) * scale;
    const py = oy + (ys[i] - minY) * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  // Arrivo: un pallino pieno.
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(ox + (xs[xs.length - 1] - minX) * scale, oy + (ys[ys.length - 1] - minY) * scale, line * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** I modelli della card: stessa uscita, grafiche diverse. */
export const STORY_TEMPLATES = [
  { id: "classica", label: "Classica" },
  { id: "numero", label: "Numero" },
  { id: "mono", label: "Mono" },
  { id: "editoriale", label: "Editoriale" },
  { id: "sticker", label: "Sticker" },
] as const;
export type StoryTemplate = (typeof STORY_TEMPLATES)[number]["id"];

const MONO = "NafasMono";
const SERIF = "NafasSerif";
let extraFonts: Promise<void> | null = null;

/** Monospace e serif dei modelli "Mono" ed "Editoriale": si scaricano solo quando servono. */
function loadExtraFonts(): Promise<void> {
  extraFonts ??= (async () => {
    const faces = [
      new FontFace(MONO, "url(/fonts/ibm-plex-mono-latin-400-normal.woff2)", { weight: "400" }),
      new FontFace(MONO, "url(/fonts/ibm-plex-mono-latin-600-normal.woff2)", { weight: "600" }),
      new FontFace(SERIF, "url(/fonts/instrument-serif-latin-400-normal.woff2)", { weight: "400" }),
      new FontFace(SERIF, "url(/fonts/instrument-serif-latin-400-italic.woff2)", { weight: "400", style: "italic" }),
    ];
    await Promise.all(
      faces.map((f) =>
        f.load().then(
          (loaded) => void document.fonts.add(loaded),
          () => {},
        ),
      ),
    );
  })();
  return extraFonts;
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

function drawBackground(ctx: CanvasRenderingContext2D, photo?: HTMLImageElement | null, dim = 0) {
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
    if (dim) {
      ctx.fillStyle = `rgba(0,0,0,${dim})`;
      ctx.fillRect(0, 0, STORY_W, STORY_H);
    }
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

/** Disegna la card sul canvas, con il modello scelto. */
export async function drawStory(canvas: HTMLCanvasElement, c: StoryContent, template: StoryTemplate = "classica"): Promise<void> {
  const needsExtra = template === "mono" || template === "editoriale";
  const firstLoad = needsExtra && !extraFonts;
  await paintStory(canvas, c, template);
  // Chrome usa nel canvas un carattere appena scaricato solo dal disegno successivo: la prima volta ridisegno.
  if (firstLoad) {
    await new Promise((r) => setTimeout(r, 60));
    await paintStory(canvas, c, template);
  }
}

async function paintStory(canvas: HTMLCanvasElement, c: StoryContent, template: StoryTemplate): Promise<void> {
  const family = fontFamily();
  await Promise.all([
    document.fonts.load(`700 96px ${family}`),
    document.fonts.load(`500 34px ${family}`),
    template === "mono" || template === "editoriale" ? loadExtraFonts() : null,
  ]).catch(() => {});
  // Dopo averli registrati, chiedo anche le varianti esatte che userò: il canvas le trova pronte al primo disegno.
  if (template === "mono" || template === "editoriale") {
    await Promise.all([
      document.fonts.load(`italic 400 132px ${SERIF}`),
      document.fonts.load(`400 50px ${SERIF}`),
      document.fonts.load(`600 54px ${MONO}`),
      document.fonts.load(`400 36px ${MONO}`),
    ]).catch(() => {});
  }
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, STORY_W, STORY_H);
  if (template !== "sticker") drawBackground(ctx, c.photo, template === "classica" ? 0 : template === "numero" ? 0.15 : 0.35);
  if (c.route?.length) {
    const box = ROUTE_BOX[template];
    drawRoute(ctx, c.route, PAD, box.y, STORY_W - PAD * 2, box.h, template === "sticker" ? 9 : 11);
  }
  if (template === "sticker") return drawSticker(ctx, family, c);
  if (template === "numero") return drawNumber(ctx, family, c);
  if (template === "mono") return drawMono(ctx, family, c);
  if (template === "editoriale") return drawEditorial(ctx, family, c);
  drawClassic(ctx, family, c);
}

function drawClassic(ctx: CanvasRenderingContext2D, family: string, c: StoryContent) {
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

/** Il simbolo da solo, centrato su (cx, y), largo `size`. */
function drawMark(ctx: CanvasRenderingContext2D, cx: number, y: number, size: number, line = 1.5) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, y);
  ctx.scale(s, s);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = line;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(16, 4.2, 2, 0, Math.PI * 2);
  ctx.stroke();
  for (const d of RUNNER_PATHS) ctx.stroke(new Path2D(d));
  ctx.restore();
}

/** "Numero": il km gigante, tutto il resto piccolo. */
function drawNumber(ctx: CanvasRenderingContext2D, family: string, c: StoryContent) {
  drawLogo(ctx, family, PAD, 120);
  ctx.fillStyle = "#fff";
  ctx.font = `600 30px ${family}`;
  ctx.textAlign = "right";
  ctx.globalAlpha = 0.85;
  ctx.fillText(c.date, STORY_W - PAD, 185);
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;

  const width = STORY_W - PAD * 2;
  let size = 560;
  ctx.font = `800 ${size}px ${family}`;
  while (ctx.measureText(c.big.value).width > width - 150 && size > 220) ctx.font = `800 ${(size -= 20)}px ${family}`;
  const numW = ctx.measureText(c.big.value).width;
  // La virgola dei decimali ("7,4") scende sotto la riga: lascio spazio ai testi sotto.
  const drop = /[,.]/.test(c.big.value) ? Math.round(size * 0.2) : 0;
  const base = STORY_H - 330 - drop;
  ctx.save();
  ctx.letterSpacing = "-0.04em";
  ctx.fillText(c.big.value, PAD - size * 0.04, base);
  ctx.restore();
  ctx.font = `700 64px ${family}`;
  ctx.fillText(c.big.unit.toUpperCase(), PAD + numW + 10, base);

  ctx.font = `700 52px ${family}`;
  const title = wrap(ctx, c.title, width, 2);
  let y = base - size * 0.78 - (title.length - 1) * 60;
  for (const l of title) {
    ctx.fillText(l, PAD, y);
    y += 60;
  }
  ctx.font = `500 34px ${family}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText(c.stats.map((s) => `${s.value} ${s.label}`).join("   ·   "), PAD, base + drop + 90);
  ctx.globalAlpha = 0.6;
  ctx.font = `500 30px ${family}`;
  ctx.fillText(c.kicker, PAD, base + drop + 150);
  ctx.globalAlpha = 1;
  if (c.progress != null) progressBar(ctx, PAD, base + drop + 200, width, c.progress);
}

/** "Mono": dati in colonna con caratteri a larghezza fissa, tipo scontrino. */
function drawMono(ctx: CanvasRenderingContext2D, family: string, c: StoryContent) {
  const width = STORY_W - PAD * 2;
  ctx.fillStyle = "#fff";
  ctx.font = `600 34px ${MONO}, ui-monospace, monospace`;
  ctx.fillText("NAFAS RUN CLUB", PAD, 170);
  ctx.textAlign = "right";
  ctx.fillText(c.date, STORY_W - PAD, 170);
  ctx.textAlign = "left";
  ctx.globalAlpha = 0.6;
  ctx.font = `400 28px ${MONO}, ui-monospace, monospace`;
  ctx.fillText("MILANO · RESPIRA, IL RESTO VIENE CORRENDO", PAD, 220);
  ctx.globalAlpha = 1;

  const rowH = 64;
  const rows = c.rows.slice(0, 8);
  const blockH = rows.length * rowH;
  let y = STORY_H - 170 - blockH;
  // titolo sopra la tabella
  ctx.font = `600 54px ${MONO}, ui-monospace, monospace`;
  const title = wrap(ctx, c.title.toUpperCase(), width, 3);
  let ty = y - 70 - (title.length - 1) * 66;
  for (const l of title) {
    ctx.fillText(l, PAD, ty);
    ty += 66;
  }
  dashed(ctx, PAD, y - 34, width);
  ctx.font = `400 36px ${MONO}, ui-monospace, monospace`;
  for (const [label, value] of rows) {
    y += rowH;
    ctx.globalAlpha = 0.7;
    ctx.fillText(label.toUpperCase(), PAD, y - 20);
    ctx.globalAlpha = 1;
    ctx.textAlign = "right";
    let v = value.toUpperCase();
    while (ctx.measureText(v).width > width * 0.6 && v.length > 4) v = `${v.slice(0, -2)}…`;
    ctx.fillText(v, STORY_W - PAD, y - 20);
    ctx.textAlign = "left";
  }
  dashed(ctx, PAD, y + 6, width);
  if (c.progress != null) progressBar(ctx, PAD, y + 50, width, c.progress, 14);
  else {
    ctx.globalAlpha = 0.6;
    ctx.font = `400 26px ${MONO}, ui-monospace, monospace`;
    ctx.fillText("نَفَس = RESPIRO", PAD, y + 62);
    ctx.globalAlpha = 1;
  }
}

/** "Editoriale": titolo corsivo grande e centrato, come una copertina. */
function drawEditorial(ctx: CanvasRenderingContext2D, family: string, c: StoryContent) {
  const cx = STORY_W / 2;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  drawMark(ctx, cx, 110, 84);
  ctx.font = `600 24px ${family}`;
  ctx.globalAlpha = 0.85;
  centeredSpaced(ctx, "NAFAS RUN CLUB", cx, 240, 8);
  ctx.globalAlpha = 1;

  const width = STORY_W - PAD * 2;
  ctx.font = `italic 400 132px ${SERIF}, Georgia, serif`;
  const lines = wrap(ctx, c.title, width, 4);
  const lh = 128;
  const statsY = STORY_H - 250;
  let y = statsY - 120 - (lines.length - 1) * lh;
  ctx.font = `600 28px ${family}`;
  ctx.globalAlpha = 0.8;
  centeredSpaced(ctx, c.kicker.toUpperCase(), cx, y - 150, 5);
  ctx.globalAlpha = 1;
  ctx.font = `italic 400 132px ${SERIF}, Georgia, serif`;
  for (const l of lines) {
    ctx.fillText(l, cx, y);
    y += lh;
  }
  ctx.font = `400 50px ${SERIF}, Georgia, serif`;
  ctx.fillText(c.stats.map((s) => `${s.value} ${s.label}`).join("  ·  "), cx, statsY);
  if (c.progress != null) progressBar(ctx, PAD + 120, statsY + 60, width - 240, c.progress, 10);
  ctx.font = `italic 400 40px ${SERIF}, Georgia, serif`;
  ctx.globalAlpha = 0.7;
  ctx.fillText("Respira, il resto viene correndo.", cx, STORY_H - 110);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

/** "Sticker": solo i dati, su sfondo trasparente, da incollare sopra una foto o un video su Instagram. */
function drawSticker(ctx: CanvasRenderingContext2D, family: string, c: StoryContent) {
  const cx = STORY_W / 2;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 24;
  drawMark(ctx, cx, 560, 96, 1.7);
  ctx.font = `600 26px ${family}`;
  centeredSpaced(ctx, "NAFAS RUN CLUB", cx, 710, 8);
  let size = 340;
  ctx.font = `800 ${size}px ${family}`;
  const text = `${c.big.value}`;
  while (ctx.measureText(text).width > STORY_W - 2 * PAD - 160 && size > 160) ctx.font = `800 ${(size -= 20)}px ${family}`;
  const w = ctx.measureText(text).width;
  ctx.fillText(text, cx - 40, 1040);
  ctx.textAlign = "left";
  ctx.font = `700 64px ${family}`;
  ctx.fillText(c.big.unit.toUpperCase(), cx - 40 + w / 2 + 12, 1040);
  ctx.textAlign = "center";
  ctx.font = `600 40px ${family}`;
  ctx.fillText(c.stats.map((s) => `${s.value} ${s.label}`).join("  ·  "), cx, 1130);
  ctx.font = `500 32px ${family}`;
  ctx.globalAlpha = 0.9;
  const t = wrap(ctx, c.title, STORY_W - PAD * 2, 2);
  t.forEach((l, i) => ctx.fillText(l, cx, 1200 + i * 44));
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.textAlign = "left";
}

function centeredSpaced(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number) {
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + spacing;
  spaced(ctx, text, cx - (w - spacing) / 2, y, spacing);
  ctx.textAlign = prev;
}

function dashed(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.restore();
}

function progressBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, p: number, h = 18) {
  const v = Math.max(0, Math.min(1, p));
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.globalAlpha = 0.25;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
  ctx.fillRect(x, y, Math.max(h, w * v), h);
  ctx.restore();
}

/** La card come file PNG, pronta da condividere o scaricare. */
export function storyFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(new File([b], name, { type: "image/png" })) : reject(new Error("Card non creata."))), "image/png"),
  );
}
