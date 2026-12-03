/**
 * Sconti dei negozi convenzionati con il club.
 * Per aggiungere un negozio vero: un elemento in SHOPS (con l'accordo del negozio).
 * Finché SHOPS è vuoto, nella versione demo si vedono solo esempi segnati come tali.
 */
export type ShopCategory = "corsa" | "salute" | "colazione" | "abbigliamento";

export interface Shop {
  id: string;
  name: string;
  category: ShopCategory;
  /** Quartiere o comune. */
  zone: string;
  address?: string;
  /** Lo sconto in breve: "-15%", "Caffè offerto". */
  discount: string;
  /** Su cosa vale e come si usa. */
  details: string;
  url?: string;
  /** Solo per i dati dimostrativi. */
  example?: boolean;
}

export const SHOP_CATEGORY_LABEL: Record<ShopCategory, string> = {
  corsa: "Scarpe e corsa",
  salute: "Fisio e massaggi",
  colazione: "Colazione e bar",
  abbigliamento: "Abbigliamento",
};

/** I negozi convenzionati veri. */
export const SHOPS: Shop[] = [];

/** Esempi per la versione demo: non sono negozi reali. */
export const EXAMPLE_SHOPS: Shop[] = [
  {
    id: "esempio-corsa",
    name: "Negozio di corsa (esempio)",
    category: "corsa",
    zone: "Porta Venezia",
    discount: "-15%",
    details: "Su scarpe e abbigliamento da corsa, non sui prodotti già scontati.",
    example: true,
  },
  {
    id: "esempio-fisio",
    name: "Studio di fisioterapia (esempio)",
    category: "salute",
    zone: "Navigli",
    discount: "-20%",
    details: "Sulla prima visita e sui massaggi sportivi. Prenota dicendo che sei del club.",
    example: true,
  },
  {
    id: "esempio-bar",
    name: "Bar del dopo corsa (esempio)",
    category: "colazione",
    zone: "Sempione",
    discount: "Caffè offerto",
    details: "Con la colazione, la domenica mattina dopo le uscite del club.",
    example: true,
  },
  {
    id: "esempio-abbigliamento",
    name: "Abbigliamento tecnico (esempio)",
    category: "abbigliamento",
    zone: "Isola",
    discount: "-10%",
    details: "Su giacche, frontali e luci per le uscite serali.",
    example: true,
  },
];

/** Negozi da mostrare: quelli veri, o gli esempi nella versione demo. */
export function shopsToShow(demo: boolean): Shop[] {
  return SHOPS.length ? SHOPS : demo ? EXAMPLE_SHOPS : [];
}

/** La tessera vale se nei 60 giorni prima hai corso almeno una volta con il club ("c'ero"). */
export const CARD_ACTIVE_DAYS = 60;

export function cardActive(lastGroupRun: string | undefined, now = new Date()): boolean {
  return !!lastGroupRun && now.getTime() - new Date(lastGroupRun).getTime() <= CARD_ACTIVE_DAYS * 86400_000;
}
