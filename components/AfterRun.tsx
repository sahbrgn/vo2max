"use client";

import { useRef, useState } from "react";
import { shrinkPhoto } from "../lib/image";
import { MAX_PHOTOS_EACH } from "../lib/store/limits";
import { presentIds } from "../lib/activity";
import { getNeighborhood } from "../lib/milano";
import { ActivityUpload } from "./ActivityUpload";
import type { Run, Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Avatar } from "./Avatar";
import { VerifiedMark } from "./Verified";
import { Icon } from "./Icon";

export const photoUrl = (runId: string, photoId: string) => `/api/runs/${runId}/photos/${photoId}`;

/** Dopo la partenza: "c'ero", applausi tra chi c'era ("Incoraggia") e foto dell'uscita. */
export function AfterRun({ run, me, onStory }: { run: Run; me: Runner | null; onStory: () => void }) {
  const { runners, call } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const there = !!me && run.participants.includes(me.id);
  const cheers = run.cheers ?? [];
  const received = (id: string) => cheers.filter((c) => c.to === id).length;
  const gave = (id: string) => !!me && cheers.some((c) => c.from === me.id && c.to === id);
  const others = run.participants.filter((p) => p !== me?.id);
  const photos = run.photos ?? [];
  const minePhotos = me ? photos.filter((p) => p.authorId === me.id).length : 0;

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const { vouched } = useApp();
  const canVouch = !!me && !!run.checkins?.some((c) => c.runnerId === me.id && c.present);
  const vouch = (to: string) => act(`v-${to}`, () => call(`/api/runs/${run.id}/vouch`, { to, on: !vouched.has(to) }));
  const cheer = (to: string) => act(`c-${to}`, () => call(`/api/runs/${run.id}/cheer`, { to, on: !gave(to) }));

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, MAX_PHOTOS_EACH - minePhotos);
    await act("photo", async () => {
      for (const f of list) await call(`/api/runs/${run.id}/photos`, { dataUrl: await shrinkPhoto(f) });
    });
    if (input.current) input.current.value = "";
  }

  const removePhoto = (photoId: string) => {
    if (!confirm("Togliere questa foto?")) return;
    setOpen(null);
    act(`d-${photoId}`, () => call(`/api/runs/${run.id}/photos`, { photoId }, "DELETE"));
  };

  const openPhoto = photos.find((p) => p.id === open);
  const myCheckin = me ? run.checkins?.find((c) => c.runnerId === me.id) : undefined;
  const confirmed = presentIds(run).size;
  const checkin = (present: boolean) => act("checkin", () => call(`/api/runs/${run.id}/checkin`, { present }));
  const zoneName = me ? (getNeighborhood(me.neighborhood)?.name ?? "la tua zona") : "";
  const km = String(run.distanceKm).replace(".", ",");

  return (
    <section className="section after-run">
      <div className="section-title">
        <h2>
          <Icon name="clap" size={20} /> Com&apos;è andata?
        </h2>
        {cheers.length > 0 && <span className="muted small">{cheers.length === 1 ? "1 applauso" : `${cheers.length} applausi`}</span>}
      </div>

      {there && (
        <div className="card checkin-card">
          {!myCheckin ? (
            <>
              <b>Eri all&apos;uscita?</b>
              <p className="flush small muted">Conferma: i tuoi {km} km contano per {zoneName} nella sfida del mese.</p>
              <div className="checkin-actions">
                <button className="btn btn-primary" disabled={busy === "checkin"} onClick={() => checkin(true)}>
                  <Icon name="check" size={18} /> C&apos;ero
                </button>
                <button className="btn" disabled={busy === "checkin"} onClick={() => checkin(false)}>
                  Non c&apos;ero
                </button>
              </div>
            </>
          ) : (
            <div className="checkin-done">
              <span className={`checkin-badge ${myCheckin.present ? "on" : ""}`}>
                <Icon name={myCheckin.present ? "check" : "close"} size={18} />
              </span>
              <div>
                <b>{myCheckin.present ? "C'eri: confermato" : "Non c'eri"}</b>
                <small className="muted">
                  {myCheckin.present ? `${km} km per ${zoneName} nella sfida del mese.` : "Questa uscita non conta nella tua sfida."}
                </small>
              </div>
              <button className="btn-link small" disabled={busy === "checkin"} onClick={() => checkin(!myCheckin.present)}>
                Cambia
              </button>
            </div>
          )}
          <p className="small muted checkin-count">
            {confirmed} su {run.participants.length} {confirmed === 1 ? "ha confermato" : "hanno confermato"}
          </p>
          {myCheckin?.present !== false && <ActivityUpload label="Carica la tua corsa (GPX, FIT)" />}
        </div>
      )}

      <div className="card" style={there ? { marginTop: 12 } : undefined}>
        {there ? (
          <>
            <p className="flush small muted">Incoraggia chi ha corso con te: un applauso a testa.</p>
            {others.length === 0 ? (
              <p className="flush small" style={{ marginTop: 10 }}>
                Questa volta hai corso senza compagnia. La prossima, porta qualcuno!
              </p>
            ) : (
              <ul className="people cheers">
                {others.map((pid) => {
                  const p = runners.get(pid);
                  if (!p) return null;
                  const on = gave(pid);
                  const n = received(pid);
                  return (
                    <li key={pid}>
                      <Avatar runner={p} size={38} />
                      <div>
                        <b>
                          {p.name}
                          <VerifiedMark runner={p} />
                        </b>
                        <small>{n === 0 ? "Ancora nessun applauso" : n === 1 ? "1 applauso" : `${n} applausi`}</small>
                        {canVouch && (
                          <button
                            className={`vouch-btn ${vouched.has(pid) ? "on" : ""}`}
                            aria-pressed={vouched.has(pid)}
                            disabled={busy === `v-${pid}`}
                            onClick={() => vouch(pid)}
                          >
                            <Icon name={vouched.has(pid) ? "check" : "shield"} size={13} stroke={2.4} />
                            {vouched.has(pid) ? "Garantito da te" : "Garantisco io"}
                          </button>
                        )}
                      </div>
                      <button
                        className={`btn btn-sm cheer-btn ${on ? "on" : ""}`}
                        aria-pressed={on}
                        disabled={busy === `c-${pid}`}
                        onClick={() => cheer(pid)}
                      >
                        <Icon name="clap" size={18} /> {on ? "Applaudito" : "Applaudi"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {me && received(me.id) > 0 && (
              <p className="note small" style={{ marginTop: 10 }}>
                <Icon name="clap" size={18} />
                <span>
                  Hai ricevuto {received(me.id) === 1 ? "1 applauso" : `${received(me.id)} applausi`} da{" "}
                  {cheers
                    .filter((c) => c.to === me.id)
                    .map((c) => runners.get(c.from)?.name.split(" ")[0])
                    .filter(Boolean)
                    .join(", ")}
                  .
                </span>
              </p>
            )}
          </>
        ) : (
          <div className="cheer-summary">
            <div className="avatars">
              {run.participants.slice(0, 5).map((p) => (
                <Avatar key={p} runner={runners.get(p)} size={34} />
              ))}
            </div>
            <span className="small">
              {run.participants.length} {run.participants.length === 1 ? "runner" : "runner insieme"}
              {confirmed > 0 && ` · ${confirmed} ${confirmed === 1 ? "c'era, confermato" : "confermati"}`}
              {cheers.length > 0 && ` · ${cheers.length} ${cheers.length === 1 ? "applauso" : "applausi"} tra loro`}
            </span>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="photos-head">
          <b>
            <Icon name="image" size={18} /> Foto dell&apos;uscita
          </b>
          <small className="muted">Le vede solo chi c&apos;era</small>
        </div>
        {there ? (
          <div className="photo-grid">
            {photos.map((p) => (
              <button key={p.id} className="photo-tile" onClick={() => setOpen(p.id)} aria-label={`Foto di ${runners.get(p.authorId)?.name ?? "un runner"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(run.id, p.id)} alt="" loading="lazy" />
              </button>
            ))}
            {minePhotos < MAX_PHOTOS_EACH && (
              <button className="photo-tile add" onClick={() => input.current?.click()} disabled={busy === "photo"}>
                <Icon name="camera" size={24} />
                <span>{busy === "photo" ? "Carico…" : "Aggiungi"}</span>
              </button>
            )}
          </div>
        ) : (
          <p className="flush small muted" style={{ marginTop: 6 }}>
            {run.photoCount ? `${run.photoCount} ${run.photoCount === 1 ? "foto" : "foto"} di chi c'era.` : "Ancora nessuna foto."}
          </p>
        )}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
      </div>

      {err && (
        <p className="error-text small" role="alert" style={{ marginTop: 8 }}>
          {err}
        </p>
      )}

      {there && (
        <button className="btn btn-block story-btn" onClick={onStory}>
          <Icon name="share" size={18} /> Crea la card per le storie
        </button>
      )}

      {openPhoto && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Foto" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(run.id, openPhoto.id)} alt="" />
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span className="small">{runners.get(openPhoto.authorId)?.name ?? "Runner"}</span>
            {(openPhoto.authorId === me?.id || run.organizerId === me?.id) && (
              <button className="btn btn-sm" onClick={() => removePhoto(openPhoto.id)}>
                Togli
              </button>
            )}
            <button className="icon-btn" onClick={() => setOpen(null)} aria-label="Chiudi">
              <Icon name="close" size={20} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
