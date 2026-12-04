"use client";

import { useEffect, useState } from "react";
import { Logo } from "./Brand";

/**
 * Schermata di avvio: logo "Nafas Run Club" per un istante quando l'app installata
 * si apre (una volta per sessione). Nel browser normale non compare.
 * È già nell'HTML del server: lo script nell'<head> la accende con data-splash="on" e
 * sparisce da sola con un'animazione CSS, senza aspettare JavaScript. Qui React la toglie.
 */
export function Splash() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (document.documentElement.getAttribute("data-splash") !== "on") return setOn(false);
    const t = setTimeout(() => setOn(false), 1400);
    return () => clearTimeout(t);
  }, []);
  if (!on) return null;
  return (
    <div className="splash" aria-hidden>
      <Logo size="lg" />
    </div>
  );
}
