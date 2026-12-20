"use client"

import { Clock, Coins, Gauge, Scale, Timer, TrendingUp, Wallet, Wrench } from "lucide-react"
import { cn } from "@/lib/utils"
import type { GroupeEfficience, LigneEfficience } from "./types"
import { TON_PASTILLE, TON_TEXTE, fmtEcart, fmtEcartPct, fmtEuros, fmtHeures, fmtNombre, fmtPct, fmtTaux, tonEcart, tonEfficience } from "../format"
import { enPct, pctEcart } from "./format"

interface Props {
	total?: LigneEfficience | null
	groupes: GroupeEfficience[]
	seuilVert: number
	seuilOrange: number
}

function Tuile({ titre, formule, valeur, classe, detail, icone: Icone }: { titre: string; formule: string; valeur: string; classe?: string; detail?: React.ReactNode; icone: typeof Gauge }) {
	return (
		<div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 bg-background p-3" title={formule}>
			<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
				<Icone className="h-3.5 w-3.5 shrink-0" />
				<span className="leading-tight">{titre}</span>
			</div>
			<div className={cn("text-xl font-semibold tabular-nums tracking-tight", classe)}>{valeur}</div>
			<div className="truncate font-mono text-[10px] text-muted-foreground">{formule}</div>
			{detail && <div className="text-[11px] text-muted-foreground">{detail}</div>}
		</div>
	)
}

function Pastille({ valeur, seuilVert, seuilOrange }: { valeur?: number | null; seuilVert: number; seuilOrange: number }) {
	const v = enPct(valeur)
	const ton = tonEfficience(v, seuilVert, seuilOrange)
	return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TON_PASTILLE[ton])}>{fmtPct(v)}</span>
}

// Deux blocs d'indicateurs du mois (heures, euros) et une carte par activité
export function IndicateursEfficience({ total, groupes, seuilVert, seuilOrange }: Props) {
	const t = total
	const eff = enPct(t?.Efficience)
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
						<Tuile icone={Clock} titre="Heures payées (PH)" formule="HN + HS (HR PAID)" valeur={fmtHeures(t?.PH)} detail={`${fmtNombre(t?.NbEmployes)} employés`} />
						<Tuile icone={Timer} titre="Heures standards (WH)" formule="RunTime Syspro" valeur={fmtHeures(t?.WH)} />
						<Tuile
							icone={Gauge}
							titre="Efficience opérationnelle"
							formule="WH ÷ PH"
							valeur={fmtPct(eff)}
							classe={TON_TEXTE[tonEfficience(eff, seuilVert, seuilOrange)]}
						/>
						<Tuile icone={Coins} titre="Coût horaire réel" formule="coût réel ÷ PH" valeur={fmtTaux(t?.CoutHoraire)} detail={`taux std ${fmtTaux(t?.TauxStd)}`} />
					</div>
				</section>
				<section className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm">
					<h3 className="flex items-center gap-2 text-sm font-semibold">
						<span className="h-2 w-2 rounded-sm bg-blue-700" />
						Efficience en valeur · euros
					</h3>
					<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
						<Tuile icone={Wallet} titre="Coût réel" formule="paie + intérim" valeur={fmtEuros(t?.CoutReel)} detail={`dont intérim ${fmtEuros(t?.Interim)}`} />
						<Tuile icone={Scale} titre="Coût standard MO" formule="WH × taux std" valeur={fmtEuros(t?.CoutStd)} detail={`OH ${fmtEuros(t?.CoutOH)}`} />
						<Tuile
							icone={TrendingUp}
							titre="Efficience financière"
							formule="coût std ÷ coût réel"
							valeur={fmtPct(effFin)}
							classe={TON_TEXTE[tonEfficience(effFin, seuilVert, seuilOrange)]}
						/>
						<Tuile
							icone={Wrench}
							titre="Écart total"
							formule="paie − WH × taux"
							valeur={fmtEcart(t?.EcartTotal)}
							classe={tonEcart(t?.EcartTotal)}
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
									<Pastille valeur={g.Totaux.Efficience} seuilVert={seuilVert} seuilOrange={seuilOrange} />
									<span className="tabular-nums text-muted-foreground">
										{fmtHeures(g.Totaux.WH)} / {fmtHeures(g.Totaux.PH)}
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
