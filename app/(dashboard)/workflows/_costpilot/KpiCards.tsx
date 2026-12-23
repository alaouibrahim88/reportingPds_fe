"use client"

import { Clock, Coins, Gauge, Scale, TrendingDown, TrendingUp, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Indicateurs, Volume } from "./types"
import {
	TON_PASTILLE,
	TON_TEXTE,
	fmtEcart,
	fmtEcartPct,
	fmtEuros,
	fmtHeures,
	fmtNombre,
	fmtPct,
	fmtTaux,
	tonEcart,
	tonEfficience,
} from "./format"

interface KpiCardsProps {
	valeurs?: Indicateurs & Volume
	seuilVert?: number
	seuilOrange?: number
	// Pas de paie pour le mois (ni les trois précédents) : pas de coût réel
	sansPaie?: boolean
	// Efficience du tableau de bord OPTIPROD (0 : suivi en cours) ; absente : efficience HS / HR
	efficienceOptiprod?: number
}

function Carte({
	titre,
	formule,
	icone: Icone,
	accent,
	valeur,
	valeurClasse,
	pastille,
	detail,
	aide,
}: {
	titre: string
	formule: string
	icone: typeof Gauge
	accent: string
	valeur: string
	valeurClasse?: string
	pastille?: React.ReactNode
	detail: React.ReactNode
	aide: string
}) {
	return (
		<div
			className="group flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 bg-card p-3 shadow-sm transition-all hover:border-border hover:shadow"
			title={aide}
		>
			<div className="flex items-center gap-2">
				<div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", accent)}>
					<Icone className="h-3.5 w-3.5" />
				</div>
				<div className="min-w-0">
					<h3 className="truncate text-xs font-medium text-foreground/80">{titre}</h3>
					<p className="truncate font-mono text-[10px] text-muted-foreground">{formule}</p>
				</div>
			</div>
			<div className="flex flex-wrap items-baseline gap-x-2">
				<span className={cn("text-xl font-semibold tracking-tight tabular-nums", valeurClasse)}>{valeur}</span>
				{pastille}
			</div>
			<div className="truncate text-[11px] text-muted-foreground tabular-nums">{detail}</div>
		</div>
	)
}

// Indicateurs du cahier des charges (section X) pour un périmètre : usine ou zone
export function KpiCards({ valeurs: v, seuilVert = 90, seuilOrange = 85, sansPaie, efficienceOptiprod }: KpiCardsProps) {
	const optiprod = efficienceOptiprod !== undefined
	const efficience = optiprod ? efficienceOptiprod : v?.Efficience
	const ton = tonEfficience(efficience, seuilVert, seuilOrange)
	const tonCout = tonEfficience(v?.EfficienceCout, seuilVert, seuilOrange)
	const reel = sansPaie ? "Paie à importer" : undefined
	const sansReel = "text-base text-muted-foreground"

	return (
		<div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 2xl:grid-cols-6">
			<Carte
				titre="Efficience"
				formule={optiprod ? "source OPTIPROD" : "HS / HR"}
				icone={Gauge}
				accent="bg-blue-100 text-blue-600 dark:bg-blue-500/15"
				valeur={fmtPct(efficience)}
				valeurClasse={TON_TEXTE[ton]}
				detail={
					optiprod
						? `${efficienceOptiprod ? "Tableau de bord OPTIPROD" : "En cours"} · HS / HR ${fmtPct(v?.Efficience)}`
						: `${fmtHeures(v?.HS)} std · ${fmtHeures(v?.HR)} réelles`
				}
				aide={
					optiprod
						? "Efficience du mois du tableau de bord global OPTIPROD (heures standards ÷ heures de présence)"
						: "Heures standards produites (Syspro) divisées par les heures travaillées dans les cellules"
				}
			/>
			<Carte
				titre="Efficience coût"
				formule="HS×TS / HR×TR"
				icone={Scale}
				accent="bg-violet-100 text-violet-600 dark:bg-violet-500/15"
				valeur={reel ?? fmtPct(v?.EfficienceCout)}
				valeurClasse={reel ? sansReel : TON_TEXTE[tonCout]}
				detail={`${fmtEuros(v?.CoutStd)} std · ${fmtEuros(v?.CoutReel)} réel`}
				aide="Coût standard des heures produites divisé par le coût réel des heures travaillées"
			/>
			<Carte
				titre="Écart total"
				formule="HR×TR − HS×TS"
				icone={(v?.EcartTotal ?? 0) > 0 ? TrendingUp : TrendingDown}
				accent="bg-rose-100 text-rose-600 dark:bg-rose-500/15"
				valeur={reel ?? fmtEcart(v?.EcartTotal)}
				valeurClasse={reel ? sansReel : tonEcart(v?.EcartTotal)}
				pastille={
					!reel && v?.EcartTotalPct !== undefined ? (
						<span
							className={cn(
								"rounded px-1.5 text-[11px] font-medium ring-1 ring-inset",
								TON_PASTILLE[(v.EcartTotal ?? 0) > 0 ? "rouge" : "vert"]
							)}
						>
							{fmtEcartPct(v.EcartTotalPct)}
						</span>
					) : undefined
				}
				detail="Positif : défavorable (D) · négatif : favorable (F)"
				aide="Coût réel des heures travaillées moins coût standard des heures produites ; % rapporté à HR × TS"
			/>
			<Carte
				titre="Écart sur taux"
				formule="HR×TR − HR×TS"
				icone={Coins}
				accent="bg-amber-100 text-amber-600 dark:bg-amber-500/15"
				valeur={reel ?? fmtEcart(v?.EcartTaux)}
				valeurClasse={reel ? sansReel : tonEcart(v?.EcartTaux)}
				detail={`${fmtEcartPct(v?.EcartTauxPct)} · TR ${fmtTaux(v?.TauxReel)} · TS ${fmtTaux(v?.TauxStd)}`}
				aide="Différence entre le coût horaire réel (paie) et le taux standard (Syspro), sur les heures travaillées"
			/>
			<Carte
				titre="Écart sur temps"
				formule="HR×TS − HS×TS"
				icone={Clock}
				accent="bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15"
				valeur={fmtEcart(v?.EcartTemps)}
				valeurClasse={tonEcart(v?.EcartTemps)}
				detail={`${fmtEcartPct(v?.EcartTempsPct)} · ${fmtHeures(v?.HR !== undefined && v?.HS !== undefined ? v.HR - v.HS : undefined)} d'écart`}
				aide="Heures travaillées au-delà (ou en deçà) des heures standards, valorisées au taux standard"
			/>
			<Carte
				titre="Effectif"
				formule="opérateurs · pièces"
				icone={Users}
				accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15"
				valeur={fmtNombre(v?.Effectif)}
				detail={`${fmtNombre(v?.Pieces)} pièces · ${fmtNombre(v?.OperateursEstimes)} hors paie`}
				aide="Opérateurs ayant travaillé dans les cellules ; pièces déclarées dans Syspro ; opérateurs absents du fichier RH (coût au taux moyen de la zone)"
			/>
		</div>
	)
}
