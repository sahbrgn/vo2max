"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dream } from "../lib/dreams";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

/** "È il mio sogno" / "Il tuo sogno". */
export function DreamButton({ dream, block = false }: { dream: Dream; block?: boolean }) {
  const { me, call } = useApp();
  const [busy, setBusy] = useState(false);
  const cls = `btn ${block ? "btn-block btn-lg" : "btn-sm"}`;
  if (!me)
    return (
      <Link href={`/profilo?next=${encodeURIComponent(`/gare/${dream.id}`)}`} className={`${cls} btn-primary`}>
        È il mio sogno
      </Link>
    );
  const mine = me.dreamId === dream.id;
  return (
    <button
      className={`${cls} ${mine ? "" : "btn-primary"}`}
      disabled={busy}
      aria-pressed={mine}
      onClick={async () => {
        setBusy(true);
        try {
          await call("/api/me/dream", { dreamId: mine ? null : dream.id });
        } finally {
          setBusy(false);
        }
      }}
    >
      {mine ? (
        <>
          <Icon name="check" size={18} stroke={2.6} /> Il tuo sogno
        </>
      ) : (
        "È il mio sogno"
      )}
    </button>
  );
}
