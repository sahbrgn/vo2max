"use client";

import { useEffect, useRef, useState } from "react";
import { loadImage } from "../lib/image";
import { STORY_TEMPLATES, drawStory, storyFile, type StoryContent, type StoryTemplate } from "../lib/storyCard";
import { Icon } from "./Icon";

/** Anteprima della card per le storie di Instagram, con scelta della foto di sfondo. */
export function StorySheet({
  content,
  photos = [],
  fileName,
  onClose,
}: {
  content: Omit<StoryContent, "photo">;
  /** Indirizzi delle foto dell'uscita che si possono mettere sullo sfondo. */
  photos?: string[];
  fileName: string;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bg, setBg] = useState<string | null>(photos[0] ?? null);
  const [template, setTemplate] = useState<StoryTemplate>(() => {
    try {
      const saved = localStorage.getItem("nafas.story.template") as StoryTemplate | null;
      return STORY_TEMPLATES.some((t) => t.id === saved) ? saved! : "classica";
    } catch {
      return "classica";
    }
  });
  const sticker = template === "sticker";

  function pickTemplate(t: StoryTemplate) {
    setTemplate(t);
    try {
      localStorage.setItem("nafas.story.template", t);
    } catch {
      /* va bene anche senza */
    }
  }
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setReady(false);
    (async () => {
      const photo = bg ? await loadImage(bg).catch(() => null) : null;
      if (!alive || !canvas.current) return;
      await drawStory(canvas.current, { ...content, photo }, template);
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bg, template, JSON.stringify(content)]);

  /** Lo sticker si incolla su Instagram sopra una propria foto o video. */
  async function copySticker() {
    if (!canvas.current) return;
    setMsg(null);
    try {
      const file = await storyFile(canvas.current, fileName);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
      setMsg("Sticker copiato: su Instagram apri una storia con la tua foto e incollalo.");
    } catch {
      download();
      setMsg("Sticker salvato: aggiungilo alla storia dal rullino, sopra la tua foto.");
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function share() {
    if (!canvas.current) return;
    setMsg(null);
    const file = await storyFile(canvas.current, fileName);
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    download(file);
    setMsg("Card salvata: aprila da Instagram per metterla nella storia.");
  }

  function download(file?: File) {
    if (!canvas.current) return;
    const a = document.createElement("a");
    a.download = fileName;
    a.href = file ? URL.createObjectURL(file) : canvas.current.toDataURL("image/png");
    a.click();
    if (file) setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet story-sheet" role="dialog" aria-modal="true" aria-label="Card per le storie" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        <div className="sheet-head">
          <h3>Card per le storie</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="story-templates" role="radiogroup" aria-label="Modello">
          {STORY_TEMPLATES.map((t) => (
            <button
              key={t.id}
              className={`chip ${template === t.id ? "on" : ""}`}
              role="radio"
              aria-checked={template === t.id}
              onClick={() => pickTemplate(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className={`story-preview ${ready ? "" : "loading"} ${sticker ? "sticker" : ""}`}>
          <canvas ref={canvas} width={1080} height={1920} aria-label="Anteprima della card" role="img" />
        </div>
        {photos.length > 0 && !sticker && (
          <div className="story-bgs" role="radiogroup" aria-label="Sfondo">
            <button className={`story-bg none ${bg === null ? "on" : ""}`} role="radio" aria-checked={bg === null} onClick={() => setBg(null)}>
              Nero
            </button>
            {photos.map((p, i) => (
              <button key={p} className={`story-bg ${bg === p ? "on" : ""}`} role="radio" aria-checked={bg === p} onClick={() => setBg(p)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p} alt={`Foto ${i + 1}`} />
              </button>
            ))}
          </div>
        )}
        <div className="story-actions">
          {sticker ? (
            <button className="btn btn-primary btn-lg btn-block" onClick={copySticker} disabled={!ready}>
              <Icon name="share" size={20} /> Copia lo sticker
            </button>
          ) : (
            <button className="btn btn-primary btn-lg btn-block" onClick={share} disabled={!ready}>
              <Icon name="share" size={20} /> Condividi nelle storie
            </button>
          )}
          <button className="btn btn-block" onClick={() => download()} disabled={!ready}>
            Scarica l&apos;immagine
          </button>
        </div>
        {msg && (
          <p className="small muted" role="status" style={{ textAlign: "center", marginTop: 8 }}>
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
