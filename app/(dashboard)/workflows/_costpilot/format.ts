// Formats et couleurs de CostPilot (montants en euros, comme les taux standards de Syspro)

const euros0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const euros2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const decimal1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const decimal2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const decimal4 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
const moisLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const moisCourt = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const dateHeure = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const dateSeule = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })

export const VIDE = '—'

const ok = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export const fmtEuros = (v?: number | null) => (ok(v) ? euros0.format(v) : VIDE)
export const fmtTaux = (v?: number | null) => (ok(v) ? `${euros2.format(v)}/h` : VIDE)
export const fmtHeures = (v?: number | null) => (ok(v) ? `${entier.format(v)} h` : VIDE)
export const fmtNombre = (v?: number | null) => (ok(v) ? entier.format(v) : VIDE)
export const fmtDecimal = (v?: number | null, chiffres = 2) => (ok(v) ? (chiffres === 1 ? decimal1 : chiffres === 4 ? decimal4 : decimal2).format(v) : VIDE)
export const fmtPct = (v?: number | null) => (ok(v) ? `${decimal1.format(v)} %` : VIDE)
export const fmtMAD = (v?: number | null) => (ok(v) ? `${entier.format(v)} MAD` : VIDE)

// Écart : signe et lettre du cahier des charges (D défavorable, F favorable)
export const fmtEcart = (v?: number | null) =>
	ok(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${euros0.format(Math.abs(v))}` : VIDE
export const fmtEcartPct = (v?: number | null) =>
	ok(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${decimal1.format(Math.abs(v))} % ${v > 0 ? 'D' : v < 0 ? 'F' : ''}`.trim() : VIDE

export const nomMois = (annee: number, mois: number) => {
	const texte = moisLong.format(new Date(Date.UTC(annee, mois - 1, 15)))
	return texte.charAt(0).toUpperCase() + texte.slice(1)
}
export const moisAbrege = (annee: number, mois: number) => {
	const texte = moisCourt.format(new Date(Date.UTC(annee, mois - 1, 15))).replace('.', '')
	return `${texte.charAt(0).toUpperCase()}${texte.slice(1)} ${String(annee).slice(2)}`
}

export const fmtDateHeure = (v?: string | null) => {
	if (!v) return VIDE
	const d = new Date(v)
	return Number.isNaN(d.getTime()) ? VIDE : dateHeure.format(d).replace(' ', ' à ')
}
export const fmtDate = (v?: string | null) => {
	if (!v) return VIDE
	const d = new Date(v)
	return Number.isNaN(d.getTime()) ? VIDE : dateSeule.format(d)
}

// Management visuel : vert au-dessus du seuil vert, orange au-dessus du seuil orange, rouge en dessous
export type Ton = 'vert' | 'orange' | 'rouge' | 'neutre'

export function tonEfficience(v: number | null | undefined, vert = 90, orange = 85): Ton {
	if (!ok(v)) return 'neutre'
	return v >= vert ? 'vert' : v >= orange ? 'orange' : 'rouge'
}

export const TON_TEXTE: Record<Ton, string> = {
	vert: 'text-emerald-600 dark:text-emerald-400',
	orange: 'text-amber-600 dark:text-amber-400',
	rouge: 'text-rose-600 dark:text-rose-400',
	neutre: 'text-muted-foreground',
}

export const TON_PASTILLE: Record<Ton, string> = {
	vert: 'bg-emerald-100 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300',
	orange: 'bg-amber-100 text-amber-800 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300',
	rouge: 'bg-rose-100 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300',
	neutre: 'bg-muted text-muted-foreground ring-border',
}

export const TON_BARRE: Record<Ton, string> = {
	vert: 'bg-emerald-500',
	orange: 'bg-amber-500',
	rouge: 'bg-rose-500',
	neutre: 'bg-muted-foreground/30',
}

export const TON_COULEUR: Record<Ton, string> = {
	vert: '#10b981',
	orange: '#f59e0b',
	rouge: '#f43f5e',
	neutre: '#94a3b8',
}

// Écart : défavorable en rouge, favorable en vert
export const tonEcart = (v?: number | null) =>
	!ok(v) || v === 0 ? 'text-muted-foreground' : v > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
