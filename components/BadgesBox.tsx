"use client";

import { useEffect, useState } from "react";
import { unitFor, type Badge } from "../lib/badges";
import { shortDate } from "../lib/time";
import { Icon, type IconName } from "./Icon";
import { StorySheet } from "./StorySheet";

/** I miei badge: quelli ottenuti in chiaro, gli altri spenti con quanto manca. */
export function BadgesBox() {
  const [list, setList] = useState<Badge[] | null>(null);
  const [open, setOpen] = useState<Badge | null>(null);
  const [story, setStory] = useState<Badge | null>(null);

  useEffect(() => {
    fetch("/api/me/badges")
      .then((r) => (r.ok ? r.json() : null))
      .then(setList)
      .catch(() => {});
  }, []);

  if (!list) return null;
  const earned = list.filter((b) => b.earned).length;

  return (
    <section className="card badges-box">
      <div className="section-title">
        <h2 className="flush">
          <Icon name="medal" size={20} /> Badge
        </h2>
        <span className="muted small">
          {earned} su {list.length}
        </span>
      </div>
      <ul className="badge-grid">
        {list.map((b) => (
          <li key={b.id}>
            <button className={`badge-tile ${b.earned ? "on" : ""}`} onClick={() => setOpen(b)} aria-label={b.label}>
              <span className="badge-icon">
                <Icon name={b.icon as IconName} size={24} />
              </span>
              <b>{b.label}</b>
              {!b.earned && b.next ? (
                <span className="badge-progress" aria-hidden>
                  <i style={{ width: `${Math.min(100, (b.value / b.next) * 100)}%` }} />
                </span>
              ) : (
                <small className="muted">{b.next ? `Prossimo: ${b.next}` : "Al massimo!"}</small>
              )}
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(null)}>
          <div className="sheet badge-sheet" role="dialog" aria-modal="true" aria-label={open.label} onClick={(e) => e.stopPropagation()}>
            <span className={`badge-icon big ${open.earned ? "on" : ""}`}>
              <Icon name={open.icon as IconName} size={40} />
            </span>
            <h3>{open.label}</h3>
            <p className="muted small">{open.desc}</p>
            <p className="badge-count">
              <b>{open.value}</b> {unitFor(open.unit, open.value)}
              {open.next && <span className="muted"> · prossimo traguardo {open.next}</span>}
            </p>
            {open.earned && (
              <button
                className="btn btn-primary btn-block"
                onClick={() => {
                  setStory(open);
                  setOpen(null);
                }}
              >
                <Icon name="share" size={18} /> Condividi nelle storie
              </button>
            )}
            <button className="btn btn-block" onClick={() => setOpen(null)}>
              Chiudi
            </button>
          </div>
        </div>
      )}

      {story && (
        <StorySheet
          fileName={`nafas-badge-${story.id}.png`}
          onClose={() => setStory(null)}
          content={{
            kicker: "Badge Nafas Run Club",
            title: story.label,
            date: shortDate(new Date().toISOString()),
            // Il numero grande è il traguardo raggiunto; il totale va nella riga sotto.
            big: { value: String(story.level), unit: unitFor(story.unit, story.level) },
            stats: [{ value: String(story.value), label: `${unitFor(story.unit, story.value)} in tutto` }],
            rows: [
              ["Badge", story.label],
              ["Traguardo", `${story.level} ${unitFor(story.unit, story.level)}`],
              ["In tutto", `${story.value} ${unitFor(story.unit, story.value)}`],
              ...(story.next ? [["Prossimo", `${story.next} ${unitFor(story.unit, story.next)}`] as [string, string]] : []),
            ],
          }}
        />
      )}
    </section>
  );
}
