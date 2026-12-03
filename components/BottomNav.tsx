"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const ITEMS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/", label: "Uscite", icon: "list", match: (p) => p === "/" || p.startsWith("/uscite") || p.startsWith("/mappa") || p.startsWith("/gare") || p.startsWith("/eventi") },
  { href: "/gruppi", label: "Gruppi", icon: "group", match: (p) => p.startsWith("/gruppi") },
  { href: "/nuova", label: "Organizza", icon: "plus", match: (p) => p.startsWith("/nuova") },
  { href: "/profilo", label: "Profilo", icon: "user", match: (p) => p.startsWith("/profilo") || p.startsWith("/elimina") || p.startsWith("/sconti") || p.startsWith("/statistiche") },
];

/** Barra in basso. Nascosta dove c'è già una barra fissa (scheda uscita, creazione guidata, chat di gruppo). */
export function BottomNav() {
  const path = usePathname() ?? "/";
  if (/^\/(uscite|gruppi|gare|eventi)\/[^/]+/.test(path) || path.startsWith("/nuova")) return null;
  return (
    <>
      <div className="nav-fade" aria-hidden />
      <nav className="bottom-nav" aria-label="Navigazione principale">
        {ITEMS.map((it) => {
          const active = it.match(path);
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}>
              <span className="nav-ico">
                <Icon name={it.icon} stroke={active ? 2.3 : 2} />
              </span>
              {it.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
