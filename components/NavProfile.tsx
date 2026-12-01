"use client";

import Link from "next/link";
import { useApp } from "./AppState";

export function NavProfile() {
  const { me, loggedIn } = useApp();
  return (
    <Link href="/profilo" className="nav-avatar" title={me ? "Il tuo profilo" : loggedIn ? "Crea il tuo profilo" : "Accedi"}>
      {me ? me.name.slice(0, 1).toUpperCase() : loggedIn ? "Profilo" : "Accedi"}
    </Link>
  );
}
