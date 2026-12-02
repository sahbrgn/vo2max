"use client";

import { useEffect, useState } from "react";
import { Logo } from "./Brand";

/**
 * Schermata di avvio: logo "Nafas Run Club" per un istante quando l'app installata
 * si apre (una volta per sessione). Nel browser normale non compare.
 */
export function Splash() {
  const [phase, setPhase] = useState<"off" | "on" | "out">("off");

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const force = new URLSearchParams(location.search).has("avvio");
    let seen = false;
    try {
      seen = sessionStorage.getItem("nafas.splash") === "1";
      sessionStorage.setItem("nafas.splash", "1");
    } catch {
      /* senza storage la mostriamo comunque una volta */
    }
    if (!force && (!standalone || seen)) return;
    setPhase("on");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setPhase("out"), reduce ? 500 : 900);
    const t2 = setTimeout(() => setPhase("off"), reduce ? 600 : 1300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "off") return null;
  return (
    <div className={`splash ${phase === "out" ? "splash-out" : ""}`} aria-hidden>
      <Logo size="lg" />
    </div>
  );
}
