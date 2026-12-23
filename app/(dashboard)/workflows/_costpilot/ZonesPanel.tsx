"use client"

import Link from "next/link"
import { ChevronRight, Factory } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ZoneResume } from "./types"
import { TON_BARRE, TON_PASTILLE, fmtEcart, fmtHeures, fmtPct, tonEcart, tonEfficience } from "./format"

interface ZonesPanelProps {
	zones: ZoneResume[]
	annee: number
	mois: number
	seuilVert?: number
	seuilOrange?: number
	loading?: boolean
	// Efficience OPTIPROD de la zone (0 : suivi en cours) ; absente : efficience HS / HR
	efficienceZone?: (code: string, libelle: string) => number
}

// Efficience par zone, du plus faible au plus fort (les zones à surveiller en premier) ; clic : détail de la zone
export function ZonesPanel({ zones, annee, mois, seuilVert = 90, seuilOrange = 85, loading, efficienceZone }: ZonesPanelProps) {
	const eff = (z: ZoneResume) => (efficienceZone ? efficienceZone(z.Code, z.Libelle) : z.Efficience)
	const suivies = zones.filter((z) => (z.HR ?? 0) > 0).sort((a, b) => (eff(a) ?? 0) - (eff(b) ?? 0))
	const machines = zones.filter((z) => !((z.HR ?? 0) > 0) && (z.HS ?? 0) > 0)
	const echelle = Math.max(120, ...suivies.map((z) => eff(z) ?? 0))

	return (
		<div className="flex flex-col rounded-lg border border-border bg-card p-2 shadow-sm sm:p-3">
			<div className="mb-2 flex items-center gap-2.5">
				<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-500/15">
					<Factory className="h-4 w-4" />
				</div>
				<div className="min-w-0">
					<h3 className="text-sm font-semibold text-foreground">Efficience par zone</h3>
					<p className="truncate text-xs text-muted-foreground">
						Vert ≥ {seuilVert} % · orange ≥ {seuilOrange} % · rouge en dessous
					</p>
				</div>
			</div>

			{loading && suivies.length === 0 ? (
				<div className="space-y-2">
					{Array.from({ length: 5 }, (_, i) => (
						<div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
					))}
				</div>
			) : suivies.length === 0 ? (
				<p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
					Aucune heure travaillée pour ce mois.
				</p>
			) : (
				<ul className="space-y-1">
					{suivies.map((z) => {
						const e = eff(z)
						const enCours = efficienceZone !== undefined && !e
						const ton = tonEfficience(e, seuilVert, seuilOrange)
						return (
							<li key={z.Code}>
								<Link
									href={`/workflows/details/${z.Code}?annee=${annee}&mois=${mois}`}
									className="group block rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60"
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="truncate font-medium text-foreground">{z.Libelle}</span>
										<span className="flex items-center gap-1">
											<span className={cn("rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset", TON_PASTILLE[ton])}>
												{enCours ? "0 % · en cours" : fmtPct(e)}
											</span>
											<ChevronRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
										</span>
									</div>
									<div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
										<div
											className={cn("h-full rounded-full", TON_BARRE[ton])}
											style={{ width: `${Math.min(100, ((e ?? 0) / echelle) * 100)}%` }}
										/>
										<div className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: `${(seuilVert / echelle) * 100}%` }} />
									</div>
									<div className="mt-1 flex justify-between text-[11px] text-muted-foreground tabular-nums">
										<span>
											{fmtHeures(z.HS)} std · {fmtHeures(z.HR)} réelles
										</span>
										<span className={tonEcart(z.EcartTotal)}>{fmtEcart(z.EcartTotal)}</span>
									</div>
								</Link>
							</li>
						)
					})}
				</ul>
			)}

			{machines.length > 0 && (
				<div className="mt-3 border-t pt-2">
					<p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
						Sans heures de présence
					</p>
					<ul className="space-y-0.5">
						{machines.map((z) => (
							<li key={z.Code}>
								<Link
									href={`/workflows/details/${z.Code}?annee=${annee}&mois=${mois}`}
									className="flex items-center justify-between rounded-md px-2 py-1 text-xs hover:bg-muted/60"
									title="Opérateurs hors primes : ajoutez la colonne Zone dans le fichier RH pour suivre leurs heures"
								>
									<span className="truncate text-muted-foreground">{z.Libelle}</span>
									<span className="tabular-nums text-muted-foreground">{fmtHeures(z.HS)} std</span>
								</Link>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	)
}
