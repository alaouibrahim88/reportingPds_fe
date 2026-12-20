// Formats propres à la Monthly Efficiency (efficiences en fraction côté SQL)
import type { LigneEfficience } from "./types"

const pct1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const keuros = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })

const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

// 0,746 -> 74,6 (pour les seuils du management visuel, en %)
export const enPct = (v: number | null | undefined) => (ok(v) ? v * 100 : undefined)

export const fmtK = (v: number | null | undefined) => (ok(v) ? `${keuros.format(v / 1000)} k€` : "—")

// Variation en points de % (efficiences) : +2,1 pts
export const fmtPoints = (v: number | null | undefined) => (ok(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${pct1.format(Math.abs(v))} pts` : "—")

// Variation relative : +4,2 %
export const fmtVariation = (v: number | null | undefined) => (ok(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${pct1.format(Math.abs(v))} %` : "—")

// Écart en % de sa base (PH × taux pour taux et temps, coût standard pour le total)
export const pctEcart = (ecart: number | null | undefined, base: number | null | undefined) =>
	ok(ecart) && ok(base) && base !== 0 ? (ecart / base) * 100 : undefined

export const basePH = (l: LigneEfficience) => (ok(l.PH) && ok(l.TauxStd) ? l.PH * l.TauxStd : undefined)

export const SOURCES: Record<string, string> = {
	MOIS: "saisi pour le mois",
	FICHIER: "lu dans le fichier",
	SYSPRO: "taux Syspro",
}

// Centre de coûts -> zone de la page 2 (détail des coûts par zone)
const ZONES: Record<string, string> = {
	"work cells nets": "NET",
	"work cells boot": "BOOT",
	"work cells hr & covers": "HEADREST",
	"work cells wrapping": "GAINAGE",
	"work cells trw": "VOLANT",
	cutting: "CUTTING",
	"injection molding": "INJECTION",
	machinery: "KNITTING",
}

export function zoneDuCentre(centre: string | undefined): string | undefined {
	if (!centre) return undefined
	const cle = centre.trim().toLowerCase()
	if (ZONES[cle]) return ZONES[cle]
	if (cle.startsWith("quality")) return "QUALITE"
	return undefined
}
