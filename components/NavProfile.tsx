"use client";

import Link from "next/link";
import { useApp } from "./AppState";

export function NavProfile() {
  const { me } = useApp();
  return (
    <Link href="/profilo" className="nav-avatar" title={me ? "Il tuo profilo" : "Crea il tuo profilo"}>
      {me ? me.name.slice(0, 1).toUpperCase() : "Profilo"}
    </Link>
  );
}
