// KNITTING: pieces are entered in the Scrap app; for the part numbers in KG in Syspro, the database
// (view v_scrap_quantite, script 18_kg_knitting.sql) turns them into kg with the bill of materials,
// and into euros with the cost of a kg. Kg are the weight of the pieces: never add them together.

export type ScrapMode = "price" | "Qty" | "kg";

// The zone whose quantities are shown in kg
export const KG_ZONE = "KNITTING";

// What a zone shows for the Price / QTY switch of the page: in QTY, KNITTING is in kg
export const zoneMode = (viewMode: "price" | "Qty", zone: string): ScrapMode =>
  viewMode === "Qty" && zone === KG_ZONE ? "kg" : viewMode;

export const modeLabel = (mode: ScrapMode) =>
  mode === "price" ? "coût (€)" : mode === "kg" ? "quantité (kg)" : "quantité (pcs)";

// "12 €", "12 kg"; pieces keep their plain number
export const withUnit = (value: number | string, mode: ScrapMode) =>
  mode === "Qty" ? value : `${value} ${mode === "kg" ? "kg" : "€"}`;

export interface ScrapMetric {
  pcs: number;
  euro: number;
  kg: number;
}

const toNumber = (text: string | undefined) => {
  const parsed = Number((text ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

// Texts of the scrap page: "858 Pcs - 1 611 €", "858 - 1 611 €", and "… - 35 kg" when there are kg
export function parseScrapMetric(value: number | string | null | undefined): ScrapMetric {
  if (typeof value === "number") return { pcs: Number.isFinite(value) ? value : 0, euro: 0, kg: 0 };
  const text = value ?? "";
  return {
    pcs: toNumber(text.match(/^\s*(-?\d[\d\s.,]*)/)?.[1]),
    euro: toNumber(text.match(/(-?\d[\d\s.,]*)€/)?.[1]),
    kg: toNumber(text.match(/(-?\d[\d\s.,]*)kg/i)?.[1]),
  };
}

const integer = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const weight = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

// "858 pcs", "35,2 kg" or "858 pcs · 35,2 kg"
export const formatQuantity = ({ pcs, kg }: { pcs: number; kg: number }) =>
  [pcs !== 0 || kg === 0 ? `${integer.format(pcs)} pcs` : "", kg !== 0 ? `${weight.format(kg)} kg` : ""]
    .filter(Boolean)
    .join(" · ");
