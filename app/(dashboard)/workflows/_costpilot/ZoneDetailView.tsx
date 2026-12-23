"use client"

import { Fragment, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, BarChart3, Boxes, Loader2, Minus, Plus, Scale, Search, Users, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { Indicateurs, Operateur, Parametres, Poste, Volume, ZoneDetail } from "./types"
import { ErreurCostPilot, getCostPilot } from "./api"
import { TON_PASTILLE, VIDE, fmtDecimal, fmtEcart, fmtEcartPct, fmtEuros, fmtHeures, fmtNombre, fmtPct, fmtTaux, nomMois, tonEcart, tonEfficience } from "./format"
import { PeriodBar } from "./PeriodBar"
import { OngletsCostPilot, lienZone } from "./OngletsCostPilot"
import { useMoisCostPilot } from "./useMoisCostPilot"
import { type CelluleOptiprod, useEfficienceOptiprod } from "./useEfficienceOptiprod"
import { tonOptiprod } from "./efficience/efficienceOptiprod"

// Efficience opérationnelle d'un poste reprise d'OPTIPROD (jamais recalculée) : ses cellules OPTIPROD ;
// une seule cellule : sa valeur ; plusieurs : la valeur de chaque cellule sous le poste
interface EffOptiprod {
	cellules: CelluleOptiprod[]
	valeur: number | null
	signe: string | null
}



const SOURCES: Record<string, { libelle: string; classe: string }> = {
	ME: { libelle: "Fichier du mois", classe: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
	ME_PRECEDENT: { libelle: "Fichier précédent", classe: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
	PAIE: { libelle: "Paie du mois", classe: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
	PAIE_PRECEDENTE: { libelle: "Paie précédente", classe: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
	MOYENNE: { libelle: "Hors paie : taux moyen", classe: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
}

function Carte({ icone: Icone, titre, sousTitre, droite, children, accent = "bg-primary/10 text-primary", className }: {
	icone: typeof Wrench
	titre: string
	sousTitre?: string
	droite?: React.ReactNode
	children: React.ReactNode
	accent?: string
	className?: string
}) {
	return (
		<section className={cn("flex flex-col rounded-lg border border-border bg-card p-2 shadow-sm sm:p-3", className)}>
			<div className="mb-2 flex flex-wrap items-center gap-2.5">
				<div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", accent)}>
					<Icone className="h-4 w-4" />
				</div>
				<div className="min-w-0 flex-1">
					<h3 className="text-sm font-semibold text-foreground">{titre}</h3>
					{sousTitre && <p className="text-xs text-muted-foreground">{sousTitre}</p>}
				</div>
				{droite}
			</div>
			{children}
		</section>
	)
}

function Pastille({ v, vert, orange, decimales, signe }: { v?: number | null; vert: number; orange: number; decimales?: number; signe?: string | null }) {
	if (v === null || v === undefined) return <span className="text-muted-foreground">{VIDE}</span>
	const ton = tonOptiprod(signe) ?? tonEfficience(v, vert, orange)
	return (
		<span className={cn("inline-block min-w-[52px] rounded px-1.5 py-0.5 text-center text-[11px] font-semibold ring-1 ring-inset", TON_PASTILLE[ton])}>
			{decimales ? `${fmtDecimal(v, decimales)} %` : fmtPct(v)}
		</span>
	)
}

// Indicateurs du mois : une ligne compacte
function BandeauIndicateurs({ t, vert, orange, efficience }: { t?: Indicateurs & Volume; vert: number; orange: number; efficience: number }) {
	const tuiles: { libelle: string; valeur: React.ReactNode; aide: string }[] = [
		{ libelle: "Heures réelles", valeur: fmtHeures(t?.HR), aide: "HR · heures travaillées (primes)" },
		{ libelle: "Heures std", valeur: fmtHeures(t?.HS), aide: "HS · Syspro" },
		{
			libelle: "Efficience",
			valeur: efficience ? <Pastille v={efficience} vert={vert} orange={orange} decimales={2} /> : <span className="text-xs font-medium text-muted-foreground">0 % · en cours</span>,
			aide: "Tableau de bord OPTIPROD (heures standards ÷ heures de présence)",
		},
		{ libelle: "Coût réel", valeur: fmtEuros(t?.CoutReel), aide: "HR × coût horaire du fichier du mois" },
		{ libelle: "Coût std", valeur: fmtEuros(t?.CoutStd), aide: "HS × taux std" },
		{ libelle: "Eff. fin.", valeur: <Pastille v={t?.EfficienceCout} vert={vert} orange={orange} />, aide: "std ÷ réel" },
		{ libelle: "Écart total", valeur: <span className={tonEcart(t?.EcartTotal)}>{fmtEcart(t?.EcartTotal)}</span>, aide: "réel − std" },
		{ libelle: "Opérateurs", valeur: fmtNombre(t?.Effectif), aide: "suivis dans les cellules" },
	]
	return (
		<div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-4 xl:grid-cols-8">
			{tuiles.map((x) => (
				<div key={x.libelle} className="bg-card px-2.5 py-1.5" title={x.aide}>
					<div className="text-[11px] text-muted-foreground">{x.libelle}</div>
					<div className="text-sm font-semibold tabular-nums">{x.valeur}</div>
				</div>
			))}
		</div>
	)
}

// Heures réelles et standards par poste, avec l'efficience
function GraphiqueHeures({ postes, vert, orange, effPoste }: { postes: Poste[]; vert: number; orange: number; effPoste?: (p: Poste) => EffOptiprod | undefined }) {
	const lignes = postes.filter((p) => (p.HR ?? 0) > 0 || (p.HS ?? 0) > 0).slice(0, 10)
	const max = Math.max(1, ...lignes.map((p) => Math.max(p.HR ?? 0, p.HS ?? 0)))
	if (lignes.length === 0) return <p className="p-4 text-center text-xs text-muted-foreground">Aucune heure ce mois.</p>
	return (
		<div className="flex flex-col gap-2">
			<div className="flex gap-4 text-[11px] text-muted-foreground">
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2 w-2.5 rounded-sm bg-slate-400" />
					Heures réelles (HR)
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2 w-2.5 rounded-sm bg-blue-600" />
					Heures standards (HS)
				</span>
			</div>
			{lignes.map((p) => (
				<div key={p.WorkCentre || "general"} className="grid grid-cols-[minmax(90px,150px)_1fr_60px] items-center gap-2 text-xs">
					<span className="truncate" title={p.Description ?? p.WorkCentre}>
						{p.WorkCentre || "Sans poste"}
					</span>
					<div className="flex flex-col gap-0.5">
						<div className="h-2 rounded-sm bg-slate-400" style={{ width: `${((p.HR ?? 0) / max) * 100}%` }} title={`HR ${fmtHeures(p.HR)}`} />
						<div className="h-2 rounded-sm bg-blue-600" style={{ width: `${((p.HS ?? 0) / max) * 100}%` }} title={`HS ${fmtHeures(p.HS)}`} />
					</div>
					<span className="text-right">
						{(() => {
							const eff = effPoste?.(p)
							if (!eff) return <Pastille v={p.Efficience} vert={vert} orange={orange} />
							if (eff.cellules.length > 1) return <span className="text-[10px] text-muted-foreground">{eff.cellules.length} cellules</span>
							return <Pastille v={eff.valeur} vert={vert} orange={orange} signe={eff.signe} />
						})()}
					</span>
				</div>
			))}
		</div>
	)
}

// D'où vient l'écart de chaque poste : sur taux et sur temps, de part et d'autre de l'axe
function GraphiqueEcarts({ postes }: { postes: Poste[] }) {
	const lignes = postes
		.filter((p) => p.EcartTotal !== null && p.EcartTotal !== undefined)
		.sort((a, b) => Math.abs(b.EcartTotal ?? 0) - Math.abs(a.EcartTotal ?? 0))
		.slice(0, 10)
	if (lignes.length === 0) return <p className="p-4 text-center text-xs text-muted-foreground">Aucun écart ce mois.</p>
	const etendue = Math.max(
		1,
		...lignes.map((p) => Math.max(0, p.EcartTaux ?? 0) + Math.max(0, p.EcartTemps ?? 0)),
		...lignes.map((p) => Math.abs(Math.min(0, p.EcartTaux ?? 0) + Math.min(0, p.EcartTemps ?? 0)))
	)
	const largeur = (v: number) => `${(Math.abs(v) / etendue) * 100}%`
	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2 w-2.5 rounded-sm bg-blue-700" />
					Écart sur taux (coût horaire)
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2 w-2.5 rounded-sm bg-amber-500" />
					Écart sur temps (heures non produites)
				</span>
				<span>à gauche de l&apos;axe : favorable</span>
			</div>
			{lignes.map((p) => {
				const taux = p.EcartTaux ?? 0
				const temps = p.EcartTemps ?? 0
				return (
					<div key={p.WorkCentre || "general"} className="grid grid-cols-[minmax(90px,150px)_1fr_80px] items-center gap-2 text-xs">
						<span className="truncate" title={p.Description ?? p.WorkCentre}>
							{p.WorkCentre || "Sans poste"}
						</span>
						<div className="relative flex h-4 items-center">
							<div className="absolute inset-y-0 left-1/2 w-px bg-border" />
							<div className="flex h-3 w-1/2 justify-end">
								{temps < 0 && <div className="h-full bg-amber-500" style={{ width: largeur(temps) }} title={`Temps ${fmtEcart(temps)}`} />}
								{taux < 0 && <div className="h-full rounded-l-sm bg-blue-700" style={{ width: largeur(taux) }} title={`Taux ${fmtEcart(taux)}`} />}
							</div>
							<div className="flex h-3 w-1/2">
								{taux > 0 && <div className="h-full bg-blue-700" style={{ width: largeur(taux) }} title={`Taux ${fmtEcart(taux)}`} />}
								{temps > 0 && <div className="h-full rounded-r-sm bg-amber-500" style={{ width: largeur(temps) }} title={`Temps ${fmtEcart(temps)}`} />}
							</div>
						</div>
						<span className={cn("text-right font-semibold tabular-nums", tonEcart(p.EcartTotal))}>{fmtEcart(p.EcartTotal)}</span>
					</div>
				)
			})}
		</div>
	)
}

// Tableau des postes et cellules : mêmes colonnes et formules que la page 1
const ENTETES_POSTES = ["Heures réelles", "Heures std", "Eff. opé.", "Coût réel", "Coût std MO", "Eff. fin.", "Écart taux", "Écart temps", "Écart total", "Opér."]

function Ecart({ v, pct }: { v?: number | null; pct?: number | null }) {
	if (v === null || v === undefined) return <span className="text-muted-foreground">{VIDE}</span>
	return (
		<span className={tonEcart(v)}>
			{fmtEcart(v)}
			{pct !== null && pct !== undefined && <span className="block text-[10px] font-normal text-muted-foreground">{fmtEcartPct(pct)}</span>}
		</span>
	)
}

// Valeur de chaque cellule OPTIPROD du poste (nom et efficience, couleur du statut OPTIPROD)
function CellulesOptiprod({ cellules }: { cellules: CelluleOptiprod[] }) {
	return (
		<div className="mt-0.5 flex flex-wrap gap-1">
			{cellules.map((c) => (
				<span key={c.nom} className="inline-flex items-center gap-1 rounded border bg-background px-1 py-px text-[10px] font-normal text-muted-foreground" title={`${c.nom} : efficience OPTIPROD`}>
					{c.nom}
					{c.efficience === null ? (
						<span>{VIDE}</span>
					) : (
						<span className={cn("rounded px-1 font-semibold ring-1 ring-inset", TON_PASTILLE[tonOptiprod(c.signe) ?? "neutre"])}>{fmtDecimal(c.efficience, 1)} %</span>
					)}
				</span>
			))}
		</div>
	)
}

function LignePoste({
	libelle,
	sous,
	v,
	vert,
	orange,
	total,
	ouvert,
	basculer,
	eff,
}: {
	libelle: React.ReactNode
	sous?: string
	v: Indicateurs & Volume
	vert: number
	orange: number
	total?: boolean
	ouvert?: boolean
	basculer?: () => void
	// Efficience OPTIPROD (absente : efficience du calcul CostPilot, zones sans projet OPTIPROD)
	eff?: EffOptiprod
}) {
	return (
		<tr className={cn("border-t", total ? "bg-blue-50/70 font-semibold dark:bg-blue-500/10" : ouvert ? "bg-muted/40" : "hover:bg-muted/30", basculer && "cursor-pointer")} onClick={basculer}>
			<td className="max-w-[320px] px-2 py-1.5 text-left">
				<div className="flex items-start gap-2">
					{basculer && (
						<button
							type="button"
							onClick={(e) => {
								e.stopPropagation()
								basculer()
							}}
							aria-expanded={ouvert}
							aria-label={ouvert ? "Masquer les opérateurs" : "Afficher les opérateurs"}
							className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border bg-background text-muted-foreground hover:text-foreground"
						>
							{ouvert ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
						</button>
					)}
					<div className="min-w-0">
						<div className="text-foreground">{libelle}</div>
						{eff && eff.cellules.length > 1 ? (
							<CellulesOptiprod cellules={eff.cellules} />
						) : (
							sous && (
								<div className="truncate text-[11px] font-normal text-muted-foreground" title={sous}>
									{sous}
								</div>
							)
						)}
					</div>
				</div>
			</td>
			<td className="px-2 py-1.5 text-right">{fmtHeures(v.HR)}</td>
			<td className="px-2 py-1.5 text-right">{fmtHeures(v.HS)}</td>
			<td className="whitespace-nowrap px-2 py-1.5 text-right">
				{!eff ? (
					<Pastille v={v.Efficience} vert={vert} orange={orange} />
				) : eff.cellules.length > 1 ? (
					<span className="text-[11px] text-muted-foreground">{eff.cellules.length} cellules</span>
				) : (
					<Pastille v={eff.valeur} vert={vert} orange={orange} signe={eff.signe} />
				)}
			</td>
			<td className="px-2 py-1.5 text-right" title={v.TauxReel !== undefined ? `${fmtTaux(v.TauxReel)} réel` : undefined}>
				{fmtEuros(v.CoutReel)}
			</td>
			<td className="px-2 py-1.5 text-right" title={v.TauxStd !== undefined ? `${fmtTaux(v.TauxStd)} std` : undefined}>
				{fmtEuros(v.CoutStd)}
			</td>
			<td className="px-2 py-1.5 text-right">
				<Pastille v={v.EfficienceCout} vert={vert} orange={orange} />
			</td>
			<td className="px-2 py-1.5 text-right">
				<Ecart v={v.EcartTaux} pct={v.EcartTauxPct} />
			</td>
			<td className="px-2 py-1.5 text-right">
				<Ecart v={v.EcartTemps} pct={v.EcartTempsPct} />
			</td>
			<td className="px-2 py-1.5 text-right">
				<Ecart v={v.EcartTotal} pct={v.EcartTotalPct} />
			</td>
			<td className="px-2 py-1.5 text-right">{fmtNombre(v.Effectif)}</td>
		</tr>
	)
}

// Opérateurs d'un poste : heures travaillées (primes) × coût horaire du fichier du mois
function OperateursPoste({ operateurs, poste }: { operateurs: Operateur[]; poste: string }) {
	const [recherche, setRecherche] = useState("")
	const q = recherche.trim().toLowerCase()
	const liste = operateurs.filter((o) => !q || o.Matricule.toLowerCase().includes(q) || (o.Nom ?? "").toLowerCase().includes(q) || (o.Cellules ?? "").toLowerCase().includes(q))
	return (
		<tr className="border-t bg-muted/20">
			<td colSpan={11} className="px-3 py-2">
				<div className="mb-2 flex flex-wrap items-center gap-2">
					<Users className="h-3.5 w-3.5 text-emerald-600" />
					<span className="text-xs font-semibold">Opérateurs · {poste || "sans poste"}</span>
					<span className="text-[11px] text-muted-foreground">{fmtNombre(liste.length)} opérateurs</span>
					<div className="relative ml-auto w-56">
						<Search className="absolute left-2 top-1.5 h-3.5 w-3.5 text-muted-foreground" />
						<Input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Matricule, nom ou cellule…" className="h-7 pl-7 text-xs" />
					</div>
				</div>
				<div className="max-h-[340px] overflow-auto rounded-md border bg-background">
					<table className="w-full min-w-[720px] text-xs tabular-nums">
						<thead className="sticky top-0 bg-muted/90 text-muted-foreground">
							<tr>
								<th className="px-2 py-1.5 text-left font-medium">Matricule</th>
								<th className="px-2 py-1.5 text-left font-medium">Nom</th>
								<th className="px-2 py-1.5 text-left font-medium">Cellules</th>
								<th className="px-2 py-1.5 text-right font-medium">Heures</th>
								<th className="px-2 py-1.5 text-right font-medium">Coût / h</th>
								<th className="px-2 py-1.5 text-right font-medium">Coût réel</th>
								<th className="px-2 py-1.5 text-right font-medium">Eff. primes</th>
								<th className="px-2 py-1.5 text-left font-medium">Source du coût</th>
							</tr>
						</thead>
						<tbody>
							{liste.map((o) => {
								const source = o.SourceTaux ? SOURCES[o.SourceTaux] : undefined
								const autres = (o.Postes ?? "").split(",").map((x) => x.trim()).filter((x) => x && x !== poste)
								return (
									<tr key={o.Matricule} className="border-t hover:bg-muted/30">
										<td className="px-2 py-1.5 font-medium">{o.Matricule}</td>
										<td className="max-w-[180px] truncate px-2 py-1.5">{o.Nom}</td>
										<td className="max-w-[220px] truncate px-2 py-1.5 text-muted-foreground" title={o.Cellules}>
											{o.Cellules}
											{autres.length > 0 && <span className="block text-[10px]">aussi sur {autres.join(", ")} (heures et coût du mois, tous postes)</span>}
										</td>
										<td className="px-2 py-1.5 text-right">{fmtHeures(o.Heures)}</td>
										<td className="px-2 py-1.5 text-right">{fmtTaux(o.TauxReel)}</td>
										<td className="px-2 py-1.5 text-right font-medium">{fmtEuros(o.CoutReel)}</td>
										<td className="px-2 py-1.5 text-right">{fmtPct(o.EfficiencePrimes)}</td>
										<td className="px-2 py-1.5">
											{source ? <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", source.classe)}>{source.libelle}</span> : <span className="text-muted-foreground">Sans coût</span>}
										</td>
									</tr>
								)
							})}
							{liste.length === 0 && (
								<tr>
									<td colSpan={8} className="p-3 text-center text-muted-foreground">
										Aucun opérateur.
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</td>
		</tr>
	)
}

// Détail d'une zone : indicateurs en une ligne, opérateurs et articles, graphiques par poste, postes et cellules
export function ZoneDetailView({ code }: { code: string }) {
	const { annee, mois, choisir } = useMoisCostPilot()
	const optiprod = useEfficienceOptiprod(annee, mois)
	const router = useRouter()
	// Zone suivie dans OPTIPROD (projet du même code : NET, BOOT, HEADREST, GAINAGE) : efficiences des postes et du total reprises d'OPTIPROD
	const projetOptiprod = optiprod.parProjet(code)
	const effPoste = (p: Poste): EffOptiprod | undefined => {
		if (!projetOptiprod) return undefined
		const cellules = optiprod.parCellules(code, p.CellulesPrimes)
		return { cellules, valeur: cellules.length === 1 ? cellules[0].efficience : null, signe: cellules.length === 1 ? cellules[0].signe : null }
	}
	const [zones, setZones] = useState<{ Code: string; Libelle: string }[]>([])

	// Liste des zones pour le choix de la zone (paramètres CostPilot)
	useEffect(() => {
		getCostPilot<Parametres>("Parametres")
			.then((p) => setZones(p.Zones ?? []))
			.catch(() => setZones([]))
	}, [])
	const [zone, setZone] = useState<ZoneDetail>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const [recherche, setRecherche] = useState("")
	const [ouverts, setOuverts] = useState<string[]>([])

	useEffect(() => {
		setChargement(true)
		getCostPilot<ZoneDetail>("Zone", { annee, mois, zone: code })
			.then((z) => {
				setZone(z)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot && e.status === 404 ? "Zone inconnue." : e instanceof Error ? e.message : "Indisponible"))
			.finally(() => setChargement(false))
	}, [annee, mois, code])

	useEffect(() => setOuverts([]), [annee, mois, code])

	// Articles filtrés par la barre de recherche (code ou description)
	const articles = useMemo(() => {
		const q = recherche.trim().toLowerCase()
		return (zone?.Articles ?? []).filter((a) => !q || a.StockCode.toLowerCase().includes(q) || (a.Description ?? "").toLowerCase().includes(q))
	}, [zone, recherche])
	// Opérateurs d'un poste : ceux dont la liste de postes contient ce poste
	const operateursDuPoste = (wc: string) =>
		(zone?.Operateurs ?? []).filter((o) => {
			const liste = (o.Postes ?? "").split(",").map((x) => x.trim()).filter(Boolean)
			return wc ? liste.includes(wc) : liste.length === 0
		})
	const basculer = (wc: string) => setOuverts((o) => (o.includes(wc) ? o.filter((x) => x !== wc) : [...o, wc]))
	const vert = zone?.SeuilVert ?? 90
	const orange = zone?.SeuilOrange ?? 85
	const z = zone?.Annee === annee && zone?.Mois === mois ? zone : undefined
	const postes = z?.Postes ?? []
	const autrePaie = z?.PaieMois && (z.PaieMois !== mois || z.PaieAnnee !== annee)

	return (
		<div className="min-h-screen w-full min-w-0">
			<div className="mx-auto flex max-w-[2000px] flex-col gap-2 p-2 sm:gap-3 sm:p-3">
				{/* En-tête compact : retour, zone, mois, indicateurs en une ligne */}
				<div className="rounded-lg border border-border bg-card px-3 py-2 shadow-sm sm:px-4">
					<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
						<Button variant="outline" size="icon" className="h-8 w-8" asChild>
							<Link href={`/workflows?annee=${annee}&mois=${mois}`} aria-label="Retour à la synthèse mensuelle">
								<ArrowLeft className="h-4 w-4" />
							</Link>
						</Button>
						<div className="min-w-0 flex-1">
							<h2 className="text-sm font-semibold sm:text-base">
								{zone?.Libelle ?? code} · {nomMois(annee, mois)}
							</h2>
							<p className="truncate text-xs text-muted-foreground">
								{zone?.ActiviteLibelle ?? "Zone"}
								{autrePaie && ` · coûts réels avec le fichier de ${nomMois(z!.PaieAnnee!, z!.PaieMois!).toLowerCase()}`}
								{z && !z.PaieMois && " · aucun fichier du mois validé : coûts réels indisponibles"}
							</p>
						</div>
						{chargement && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
						<OngletsCostPilot actif="detail" annee={annee} mois={mois} zone={code} />
						<Select value={code} onValueChange={(c) => router.push(lienZone(c, annee, mois))}>
							<SelectTrigger className="h-8 w-[180px] bg-background text-xs" aria-label="Zone">
								<SelectValue placeholder="Zone" />
							</SelectTrigger>
							<SelectContent>
								{(zones.some((x) => x.Code === code) ? zones : [{ Code: code, Libelle: zone?.Libelle ?? code }, ...zones]).map((x) => (
									<SelectItem key={x.Code} value={x.Code} className="text-xs">
										{x.Libelle}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<PeriodBar annee={annee} mois={mois} onChange={choisir} className="border-0 bg-none p-0 shadow-none" />
					</div>
					{erreur && <p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{erreur}</p>}
					<div className="mt-2">
						<BandeauIndicateurs t={z?.Totaux} vert={vert} orange={orange} efficience={optiprod.parZone(code, zone?.Libelle)} />
					</div>
				</div>

				{/* Postes et cellules : mêmes colonnes et formules que la page 1 ; + pour les opérateurs du poste */}
				<Carte icone={Wrench} titre="Postes Syspro et cellules" sousTitre="Cliquez sur + pour afficher les opérateurs du poste · écart positif = défavorable (D), négatif = favorable (F)">
					<div className="overflow-x-auto rounded-md border">
						<table className="w-full min-w-[1100px] text-xs tabular-nums">
							<thead className="bg-muted/70 text-muted-foreground">
								<tr>
									<th className="px-2 py-2 text-left font-medium">Poste · cellules</th>
									{ENTETES_POSTES.map((libelle) => (
										<th key={libelle} className="whitespace-nowrap px-2 py-2 text-right font-medium">
											{libelle}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{postes.map((p) => {
									const wc = p.WorkCentre || ""
									const ouvert = ouverts.includes(wc)
									return (
										<Fragment key={wc || "general"}>
											<LignePoste
												libelle={
													<span className="font-medium">
														{p.WorkCentre || "Sans poste"}
														{p.Cellule && p.Cellule !== p.WorkCentre && <span className="ml-1.5 font-normal text-muted-foreground">{p.Cellule}</span>}
													</span>
												}
												sous={p.CellulesPrimes}
												eff={effPoste(p)}
												v={p}
												vert={vert}
												orange={orange}
												ouvert={ouvert}
												basculer={() => basculer(wc)}
											/>
											{ouvert && <OperateursPoste operateurs={operateursDuPoste(wc)} poste={wc} />}
										</Fragment>
									)
								})}
								{z?.Totaux && postes.length > 1 && <LignePoste
										libelle={`Total ${z.Libelle}`}
										v={z.Totaux}
										vert={vert}
										orange={orange}
										total
										eff={projetOptiprod ? { cellules: [], valeur: projetOptiprod.efficience, signe: projetOptiprod.signe } : undefined}
									/>}
								{z && postes.length === 0 && (
									<tr>
										<td colSpan={11} className="p-4 text-center text-muted-foreground">
											Aucune donnée pour ce mois.
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				</Carte>

				{/* Graphiques par poste */}
				<div className="grid grid-cols-1 gap-2 sm:gap-3 xl:grid-cols-2">
					<Carte icone={BarChart3} titre="Heures réelles et standards par poste" sousTitre="Les 10 postes les plus chargés, avec leur efficience">
						<GraphiqueHeures postes={postes} vert={vert} orange={orange} effPoste={effPoste} />
					</Carte>
					<Carte icone={Scale} titre="D'où vient l'écart de chaque poste ?" sousTitre="Les 10 postes aux plus gros écarts" accent="bg-amber-100 text-amber-700 dark:bg-amber-500/15">
						<GraphiqueEcarts postes={postes} />
					</Carte>
				</div>

				{/* Articles produits, avec recherche */}
				<Carte
					icone={Boxes}
					titre="Articles produits (Syspro)"
					sousTitre="60 premiers par heures standards"
					accent="bg-violet-100 text-violet-600 dark:bg-violet-500/15"
					droite={
						<div className="flex items-center gap-2">
							<div className="relative w-64">
								<Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
								<Input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un article…" className="h-8 pl-8 text-sm" />
							</div>
							<span className="whitespace-nowrap text-xs text-muted-foreground">{fmtNombre(articles.length)} articles</span>
						</div>
					}
				>
					<div className="max-h-[420px] overflow-auto rounded-md border">
						<table className="w-full min-w-[640px] text-xs tabular-nums">
							<thead className="sticky top-0 bg-muted/90 text-muted-foreground">
								<tr>
									<th className="px-2 py-2 text-left font-medium">Article</th>
									<th className="px-2 py-2 text-left font-medium">Description</th>
									<th className="px-2 py-2 text-left font-medium">Postes</th>
									<th className="px-2 py-2 text-right font-medium">Pièces</th>
									<th className="px-2 py-2 text-right font-medium">HS</th>
									<th className="px-2 py-2 text-right font-medium">Min/pièce</th>
									<th className="px-2 py-2 text-right font-medium">Coût std</th>
								</tr>
							</thead>
							<tbody>
								{articles.map((a) => (
									<tr key={a.StockCode} className="border-t hover:bg-muted/30">
										<td className="px-2 py-1.5 font-medium">{a.StockCode}</td>
										<td className="max-w-[320px] truncate px-2 py-1.5 text-muted-foreground" title={a.Description}>
											{a.Description}
										</td>
										<td className="max-w-[200px] truncate px-2 py-1.5 text-muted-foreground" title={a.Postes}>
											{a.Postes}
										</td>
										<td className="px-2 py-1.5 text-right">{fmtNombre(a.Quantite)}</td>
										<td className="px-2 py-1.5 text-right">{fmtHeures(a.HS)}</td>
										<td className="px-2 py-1.5 text-right">{fmtDecimal(a.MinutesParPiece)}</td>
										<td className="px-2 py-1.5 text-right">{a.CoutStandard !== undefined ? `${fmtDecimal(a.CoutStandard)} €` : VIDE}</td>
									</tr>
								))}
								{z && articles.length === 0 && (
									<tr>
										<td colSpan={7} className="p-4 text-center text-muted-foreground">
											{recherche ? "Aucun article ne correspond." : "Aucune production déclarée."}
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				</Carte>
			</div>
		</div>
	)
}
