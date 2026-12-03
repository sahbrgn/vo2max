"use client";

import { isVerified, VERIFY_THRESHOLD } from "../lib/safehome";
import type { Runner } from "../lib/types";
import { Icon } from "./Icon";

/** Il segno del profilo verificato, accanto al nome. */
export function VerifiedMark({ runner, size = 15 }: { runner?: Runner | null; size?: number }) {
  if (!isVerified(runner)) return null;
  return (
    <span className="verified-mark" title="Profilo verificato" aria-label="Profilo verificato" role="img">
      <Icon name="shield" size={size} stroke={2.4} />
    </span>
  );
}

/** Profilo: stato della verifica e come si ottiene. */
export function VerifyBox({ me }: { me: Runner }) {
  const n = Math.min(me.vouches ?? 0, VERIFY_THRESHOLD);
  const done = isVerified(me);
  return (
    <section className={`card verify-box ${done ? "on" : ""}`}>
      <span className="verify-ico">
        <Icon name="shield" size={22} stroke={2.2} />
      </span>
      <div>
        <b>{done ? "Profilo verificato" : "Profilo non ancora verificato"}</b>
        <small className="muted">
          {done
            ? `${me.vouches} runner che hanno corso con te garantiscono per te.`
            : `Servono ${VERIFY_THRESHOLD} runner che garantiscano per te dopo aver corso insieme: ${n} su ${VERIFY_THRESHOLD}.`}
        </small>
        {!done && (
          <div className="verify-steps" aria-hidden>
            {Array.from({ length: VERIFY_THRESHOLD }, (_, i) => (
              <span key={i} className={i < n ? "on" : ""} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
