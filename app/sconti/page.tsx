"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "../../components/AppState";
import { Avatar } from "../../components/Avatar";
import { RunnerMark } from "../../components/Brand";
import { Icon } from "../../components/Icon";
import { VerifiedMark } from "../../components/Verified";
import { CARD_ACTIVE_DAYS, SHOP_CATEGORY_LABEL, shopsToShow, type ShopCategory } from "../../lib/shops";
import { TZ } from "../../lib/time";

const DEMO = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_PROFILES === "on";

type Card = { memberSince: string; lastGroupRun: string | null; active: boolean };

/** Tessera del club e sconti dei negozi convenzionati. */
export default function DiscountsPage() {
  const { me, runners, loading } = useApp();
  const [card, setCard] = useState<Card | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [cat, setCat] = useState<ShopCategory | "tutti">("tutti");
  const shops = shopsToShow(DEMO);
  const cats = [...new Set(shops.map((s) => s.category))];

  useEffect(() => {
    if (!me) return;
    fetch("/api/me/card")
      .then((r) => (r.ok ? r.json() : null))
      .then(setCard)
      .catch(() => {});
  }, [me]);
  // Orologio che scorre: in negozio si vede che la tessera è dal vivo, non uno screenshot.
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  if (loading) return <p className="muted">Caricamento…</p>;

  const runner = me ? (runners.get(me.id) ?? me) : null;
  const since = card ? new Date(card.memberSince).toLocaleDateString("it-IT", { timeZone: TZ, month: "long", year: "numeric" }) : null;

  return (
    <>
      <div className="topbar">
        <Link href="/profilo" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
      </div>
      <header className="hello">
        <h1>Tessera e sconti</h1>
        <p className="small">Mostra la tessera in cassa nei negozi convenzionati.</p>
      </header>

      {runner ? (
        <div className={`member-card ${card && !card.active ? "is-off" : ""}`}>
          <div className="member-top">
            <span className="member-brand">
              <RunnerMark size={22} /> Nafas Run Club
            </span>
            <span className="member-clock" aria-label="Ora attuale">
              <span className="live-dot" />
              {now ? now.toLocaleTimeString("it-IT", { timeZone: TZ }) : "--:--:--"}
            </span>
          </div>
          <div className="member-who">
            <Avatar runner={runner} size={64} />
            <span>
              <b>
                {runner.name} <VerifiedMark runner={runner} size={18} />
              </b>
              <small>{since ? `Socia/o da ${since}` : " "}</small>
            </span>
          </div>
          <div className="member-status">
            {card ? (
              card.active ? (
                <>
                  <Icon name="check" size={18} stroke={3} /> Tessera attiva
                </>
              ) : (
                <>Tessera non attiva</>
              )
            ) : (
              "…"
            )}
          </div>
        </div>
      ) : (
        <div className="card empty">
          <p className="flush">Crea il tuo profilo per avere la tessera.</p>
          <Link href="/profilo" className="btn btn-primary">
            Crea il profilo
          </Link>
        </div>
      )}
      {card && !card.active && (
        <p className="note small">
          <Icon name="info" size={20} />
          <span>Si attiva quando corri con il club e confermi &quot;c&apos;ero&quot;. Resta attiva {CARD_ACTIVE_DAYS} giorni.</span>
        </p>
      )}

      <section className="section">
        <div className="section-title">
          <h2>Negozi convenzionati</h2>
        </div>
        {shops.length === 0 ? (
          <div className="card empty">
            <p className="flush">Nessun negozio, per ora. Stiamo parlando con i negozi di quartiere.</p>
          </div>
        ) : (
          <>
            {cats.length > 1 && (
              <div className="chips" role="toolbar" aria-label="Categoria">
                {(["tutti", ...cats] as const).map((c) => (
                  <button key={c} className={`chip ${cat === c ? "on" : ""}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
                    {c === "tutti" ? "Tutti" : SHOP_CATEGORY_LABEL[c]}
                  </button>
                ))}
              </div>
            )}
            <div className="stack">
              {shops
                .filter((s) => cat === "tutti" || s.category === cat)
                .map((s) => (
                  <div key={s.id} className="card shop">
                    <span className="shop-discount">{s.discount}</span>
                    <span className="shop-main">
                      <b>{s.name}</b>
                      <small className="muted">
                        {SHOP_CATEGORY_LABEL[s.category]} · {s.zone}
                        {s.address ? ` · ${s.address}` : ""}
                      </small>
                      <small>{s.details}</small>
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noreferrer" className="small">
                          Sito ↗
                        </a>
                      )}
                    </span>
                  </div>
                ))}
            </div>
            {shops.some((s) => s.example) && <p className="muted small">Versione demo: questi negozi sono esempi, non convenzioni vere.</p>}
          </>
        )}
      </section>
    </>
  );
}
