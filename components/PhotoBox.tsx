"use client";

import { useRef, useState } from "react";
import type { Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/** Riduce la foto a un quadrato di 192 px nel telefono, prima di inviarla. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Non riesco a leggere questa immagine."));
      i.src = url;
    });
    const size = 192;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoBox({ me }: { me: Runner }) {
  const { call } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      await call("/api/me/avatar", { dataUrl: await shrink(file) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <section className="card photo-box">
      <Avatar runner={me} size={72} />
      <div className="photo-actions">
        <b>Foto profilo</b>
        <small className="muted">La vedono gli altri runner nelle chat. Facoltativa.</small>
        <div className="account-actions" style={{ marginTop: 8 }}>
          <button className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="camera" size={18} />
            {me.avatarVersion ? "Cambia" : "Aggiungi"}
          </button>
          {me.avatarVersion && (
            <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => call("/api/me/avatar", {}, "DELETE")}>
              Rimuovi
            </button>
          )}
        </div>
        {err && <small className="error-text">{err}</small>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </section>
  );
}
