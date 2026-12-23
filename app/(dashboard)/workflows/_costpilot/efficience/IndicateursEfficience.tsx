"use client"

import { Clock, Coins, Gauge, Scale, Timer, TrendingUp, Wallet, Wrench } from "lucide-react"
import { cn } from "@/lib/utils"
import type { GroupeEfficience, LigneEfficience } from "./types"
import { type Ton, TON_PASTILLE, fmtDecimal, fmtEcart, fmtEcartPct, fmtEuros, fmtHeures, fmtNombre, fmtPct, fmtTaux, tonEcart, tonEfficience } from "../format"
import { enPct, pctEcart } from "./format"
import { EFFICIENCE_USINE_PAR_DEFAUT, SIGNE_USINE_PAR_DEFAUT, TON_SIGNE, tonOptiprod } from "./efficienceOptiprod"

interface Props {
	total?: LigneEfficience | null
	groupes: GroupeEfficience[]
	seuilVert: number
	seuilOrange: number
	// Efficience usine du tableau de bord OPTIPROD (Σ heures standards ÷ Σ heures de présence) ; absente : WH ÷ PH seule
	optiprod?: { disponible: boolean; chargement: boolean; erreur?: string; usine: number; signeUsine?: string | null }
}


// Tuile d'indicateur : titre, valeur et détail (sans formule affichée)
function Tuile({ titre, valeur, classe, detail, icone: Icone }: { titre: string; valeur: string; classe?: string; detail?: React.ReactNode; icone: typeof Gauge }) {
	return (
		<div className="flex min-w-0 flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
			<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
				<Icone className="h-3.5 w-3.5 shrink-0" />
				<span className="leading-tight">{titre}</span>
			</div>
			<div className={cn("text-xl font-semibold tabular-nums tracking-tight", classe)}>{valeur}</div>
			{detail && <div className="text-[11px] text-muted-foreground">{detail}</div>}
		</div>
	)
}

// Tuile d'efficience colorée (même taille que les autres tuiles) : valeur, statut et objectif
const CADRE: Record<Ton, string> = {
	vert: "border-emerald-500/70 bg-emerald-50 dark:bg-emerald-500/10",
	orange: "border-amber-500/70 bg-amber-50 dark:bg-amber-500/10",
	rouge: "border-rose-500/70 bg-rose-50 dark:bg-rose-500/10",
	neutre: "border-border/60 bg-background",
}
const VALEUR: Record<Ton, string> = {
	vert: "text-emerald-700 dark:text-emerald-300",
	orange: "text-amber-700 dark:text-amber-300",
	rouge: "text-rose-700 dark:text-rose-300",
	neutre: "text-foreground",
}
const STATUT: Record<Ton, string> = { vert: "Bon", orange: "À surveiller", rouge: "Critique", neutre: "—" }

function TuileEfficience({ titre, valeur, seuilVert, seuilOrange, ton: tonImpose, icone: Icone }: { titre: string; valeur?: number | null; seuilVert: number; seuilOrange: number; ton?: Ton; icone: typeof Gauge }) {
	const ton = tonImpose ?? tonEfficience(valeur, seuilVert, seuilOrange)
	return (
		<div className={cn("flex min-w-0 flex-col gap-1 rounded-lg border-2 p-3", CADRE[ton])} title={`${STATUT[ton]} · objectif ≥ ${seuilVert} %`}>
			<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
				<Icone className="h-3.5 w-3.5 shrink-0" />
				<span className="leading-tight">{titre}</span>
			</div>
			<div className={cn("text-xl font-bold tabular-nums tracking-tight", VALEUR[ton])}>{valeur === null || valeur === undefined ? "—" : `${fmtDecimal(valeur, 2)} %`}</div>
			<div className="truncate text-[11px] text-muted-foreground">
				<span className={cn("font-semibold", VALEUR[ton])}>{STATUT[ton]}</span> · ≥ {seuilVert} %
			</div>
		</div>
	)
}

function Pastille({ valeur, seuilVert, seuilOrange, signe }: { valeur?: number | null; seuilVert: number; seuilOrange: number; signe?: string | null }) {
	const v = enPct(valeur)
	const ton = tonOptiprod(signe) ?? tonEfficience(v, seuilVert, seuilOrange)
	return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TON_PASTILLE[ton])}>{fmtPct(v)}</span>
}

// Deux blocs d'indicateurs du mois (heures, euros) et une carte par activité
export function IndicateursEfficience({ total, groupes, seuilVert, seuilOrange, optiprod }: Props) {
	const t = total
	const effUsine = optiprod?.disponible ? optiprod.usine : EFFICIENCE_USINE_PAR_DEFAUT
	const tonUsine = TON_SIGNE[(optiprod?.disponible ? optiprod.signeUsine : SIGNE_USINE_PAR_DEFAUT) ?? ""]
	const effFin = enPct(t?.EfficienceFin)
	const actives = groupes.filter((g) => (g.Totaux?.PH ?? 0) > 0 || (g.Totaux?.WH ?? 0) > 0)

	return (
		<div className="flex flex-col gap-3">
			<div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
				<section className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm">
					<h3 className="flex items-center gap-2 text-sm font-semibold">
						<span className="h-2 w-2 rounded-sm bg-cyan-700" />
						Efficience opérationnelle · heures
					</h3>
					<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
						<Tuile icone={Clock} titre="Heures payées (PH)" valeur={fmtHeures(t?.PH)} detail={`${fmtNombre(t?.NbEmployes)} employés`} />
						<Tuile icone={Timer} titre="Heures standards (WH)" valeur={fmtHeures(t?.WH)} />
						{/* Efficience usine : valeur du tableau de bord OPTIPROD (192.168.98.47), reprise telle quelle */}
						<TuileEfficience icone={Gauge} titre="Efficience usine" valeur={effUsine} ton={tonUsine} seuilVert={seuilVert} seuilOrange={seuilOrange} />
						<Tuile icone={Coins} titre="Coût horaire réel" valeur={fmtTaux(t?.CoutHoraire)} detail={`taux std ${fmtTaux(t?.TauxStd)}`} />
					</div>
				</section>
				<section className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm">
					<h3 className="flex items-center gap-2 text-sm font-semibold">
						<span className="h-2 w-2 rounded-sm bg-blue-700" />
						Efficience en valeur · euros
					</h3>
					<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
						<Tuile icone={Wallet} titre="Coût réel" valeur={fmtEuros(t?.CoutReel)} detail={`dont intérim ${fmtEuros(t?.Interim)}`} />
						<Tuile icone={Scale} titre="Coût standard MO" valeur={fmtEuros(t?.CoutStd)} detail={`OH ${fmtEuros(t?.CoutOH)}`} />
						<TuileEfficience icone={TrendingUp} titre="Efficience financière" valeur={effFin} seuilVert={seuilVert} seuilOrange={seuilOrange} />
						<Tuile
							icone={Wrench}
							titre="Écart total"
							valeur={fmtEcart(t?.EcartTotal)}
							classe="text-slate-800 dark:text-slate-100"
							detail={fmtEcartPct(pctEcart(t?.EcartTotal, t?.CoutStd))}
						/>
					</div>
				</section>
			</div>

			{actives.length > 0 && (
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{actives.map((g) => (
						<div key={g.Code} className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm">
							<div className="flex items-baseline justify-between gap-2">
								<h3 className="text-sm font-semibold">{g.Libelle}</h3>
								<span className="text-[11px] text-muted-foreground">{g.Centres.filter((c) => (c.PH ?? 0) > 0).length} centres actifs</span>
							</div>
							<div className="grid grid-cols-2 gap-2 text-xs">
								<div className="flex flex-col gap-0.5">
									<span className="text-muted-foreground">Eff. opérationnelle</span>
									<Pastille valeur={g.Totaux.Efficience} seuilVert={seuilVert} seuilOrange={seuilOrange} signe={g.Totaux.SigneOptiprod} />
									<span className="tabular-nums text-muted-foreground">
										{g.Totaux.SourceEfficience ? `OPTIPROD · ${g.Totaux.ProjetOptiprod ?? ""}` : `${fmtHeures(g.Totaux.WH)} / ${fmtHeures(g.Totaux.PH)}`}
									</span>
								</div>
								<div className="flex flex-col gap-0.5">
									<span className="text-muted-foreground">Eff. financière</span>
									<Pastille valeur={g.Totaux.EfficienceFin} seuilVert={seuilVert} seuilOrange={seuilOrange} />
									<span className="tabular-nums text-muted-foreground">
										{fmtEuros(g.Totaux.CoutStd)} / {fmtEuros(g.Totaux.CoutReel)}
									</span>
								</div>
							</div>
							<div className="flex items-center justify-between border-t pt-2 text-xs">
								<span className="text-muted-foreground">Écart total</span>
								<span className={cn("font-semibold tabular-nums", tonEcart(g.Totaux.EcartTotal))}>{fmtEcart(g.Totaux.EcartTotal)}</span>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	)
}
