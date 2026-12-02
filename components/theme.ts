export type ThemeChoice = "dark" | "light" | "auto";
// Nome storico, lasciato invariato per non perdere la scelta già fatta dagli utenti.
export const THEME_KEY = "vo2max.theme";

/** Eseguito prima che la pagina compaia, per non mostrare un lampo del tema sbagliato. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="auto"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export function readTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "auto" ? t : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(t: ThemeChoice) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* preferenza valida solo per questa visita */
  }
}
