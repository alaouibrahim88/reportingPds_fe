"use client"

import { Fragment, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight, ExternalLink, Table2 } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Indicateurs, Poste, Volume, ZoneResume } from "./types"
import {
	TON_PASTILLE,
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

interface ZonesTableProps {
	zones: ZoneResume[]
	annee: number
	mois: number
	seuilVert?: number
	seuilOrange?: number
}

const ENTETES = [
	{ libelle: "HS", aide: "Heures standards produites (Syspro)" },
	{ libelle: "HR", aide: "Heures travaillées dans les cellules (primes)" },
	{ libelle: "Efficience", aide: "HS / HR" },
	{ libelle: "TS", aide: "Taux standard (Syspro)" },
	{ libelle: "TR", aide: "Coût réel par heure (fichier RH)" },
	{ libelle: "HR × TR", aide: "Coût réel" },
	{ libelle: "HR × TS", aide: "Heures réelles au taux standard" },
	{ libelle: "HS × TS", aide: "Coût standard" },
	{ libelle: "Écart taux", aide: "HR×TR − HR×TS" },
	{ libelle: "Écart temps", aide: "HR×TS − HS×TS" },
	{ libelle: "Écart total", aide: "HR×TR − HS×TS (% de HR×TS)" },
	{ libelle: "Effectif", aide: "Opérateurs" },
]

export function Cellules({ v, seuilVert, seuilOrange }: { v: Indicateurs & Volume; seuilVert: number; seuilOrange: number }) {
	const ton = tonEfficience(v.Efficience, seuilVert, seuilOrange)
	return (
		<>
			<td className="px-2 py-2 text-right">{fmtHeures(v.HS)}</td>
			<td className="px-2 py-2 text-right">{fmtHeures(v.HR)}</td>
			<td className="px-2 py-2 text-right">
				{v.Efficience !== undefined ? (
					<span className={cn("inline-block min-w-[58px] rounded px-1.5 py-0.5 text-center text-[11px] font-semibold ring-1 ring-inset", TON_PASTILLE[ton])}>
						{fmtPct(v.Efficience)}
					</span>
				) : (
					<span className="text-muted-foreground">—</span>
				)}
			</td>
			<td className="px-2 py-2 text-right">{fmtTaux(v.TauxStd)}</td>
			<td className="px-2 py-2 text-right">{fmtTaux(v.TauxReel)}</td>
			<td className="px-2 py-2 text-right">{fmtEuros(v.CoutReel)}</td>
			<td className="px-2 py-2 text-right">{fmtEuros(v.CoutHRTS)}</td>
			<td className="px-2 py-2 text-right">{fmtEuros(v.CoutStd)}</td>
			<td className={cn("px-2 py-2 text-right", tonEcart(v.EcartTaux))}>{fmtEcart(v.EcartTaux)}</td>
			<td className={cn("px-2 py-2 text-right", tonEcart(v.EcartTemps))}>{fmtEcart(v.EcartTemps)}</td>
			<td className={cn("px-2 py-2 text-right", tonEcart(v.EcartTotal))}>
				<div>{fmtEcart(v.EcartTotal)}</div>
				{v.EcartTotalPct !== undefined && <div className="text-[10px] opacity-80">{fmtEcartPct(v.EcartTotalPct)}</div>}
			</td>
			<td className="px-2 py-2 text-right">{fmtNombre(v.Effectif)}</td>
		</>
	)
}

export function EnTetesIndicateurs() {
	return (
		<>
			{ENTETES.map((e) => (
				<th key={e.libelle} title={e.aide} className="whitespace-nowrap px-2 py-2 text-right font-medium">
					{e.libelle}
				</th>
			))}
		</>
	)
}

// Synthèse du mois par activité et zone (comme le fichier Excel du contrôle de gestion) ; une zone se déplie en postes Syspro
export function ZonesTable({ zones, annee, mois, seuilVert = 90, seuilOrange = 85 }: ZonesTableProps) {
	const [ouvertes, setOuvertes] = useState<Set<string>>(new Set())
	const activites = Array.from(new Set(zones.map((z) => z.ActiviteLibelle)))

	const basculer = (code: string) =>
		setOuvertes((avant) => {
			const suivant = new Set(avant)
			if (suivant.has(code)) suivant.delete(code)
			else suivant.add(code)
			return suivant
		})

	return (
		<div className="p-2 sm:p-3">
			<div className="mb-2 flex flex-wrap items-center gap-2.5">
				<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<Table2 className="h-4 w-4" />
				</div>
				<div className="min-w-0 flex-1">
					<h3 className="text-sm font-semibold text-foreground">Synthèse par activité et zone</h3>
					<p className="text-xs text-muted-foreground">
						Cliquez une zone pour voir ses postes Syspro ; écart positif = défavorable (D), négatif = favorable (F)
					</p>
				</div>
				<button
					type="button"
					className="text-xs font-medium text-primary hover:underline"
					onClick={() => setOuvertes(ouvertes.size > 0 ? new Set() : new Set(zones.map((z) => z.Code)))}
				>
					{ouvertes.size > 0 ? "Tout replier" : "Tout déplier"}
				</button>
			</div>
			<div className="overflow-x-auto rounded-md border">
				<table className="w-full min-w-[1100px] text-xs tabular-nums">
					<thead className="sticky top-0 bg-muted/70 text-muted-foreground">
						<tr>
							<th className="px-2 py-2 text-left font-medium">Zone · poste Syspro</th>
							<EnTetesIndicateurs />
							<th className="w-8" />
						</tr>
					</thead>
					<tbody>
						{activites.map((activite) => (
							<Fragment key={activite}>
								<tr className="border-t bg-blue-50/60 dark:bg-blue-950/20">
									<td colSpan={14} className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
										{activite}
									</td>
								</tr>
								{zones
									.filter((z) => z.ActiviteLibelle === activite)
									.map((z) => {
										const ouverte = ouvertes.has(z.Code)
										const vide = !(z.HS ?? 0) && !(z.HR ?? 0)
										return (
											<Fragment key={z.Code}>
												<tr
													className={cn("cursor-pointer border-t transition-colors hover:bg-muted/40", vide && "text-muted-foreground")}
													onClick={() => basculer(z.Code)}
												>
													<td className="px-2 py-2 text-left">
														<span className="flex items-center gap-1.5 font-medium text-foreground">
															{ouverte ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
															{z.Libelle}
															{(z.HR ?? 0) === 0 && (z.HS ?? 0) > 0 && (
																<span className="rounded bg-muted px-1 text-[10px] font-normal text-muted-foreground">sans présence</span>
															)}
														</span>
													</td>
													<Cellules v={z} seuilVert={seuilVert} seuilOrange={seuilOrange} />
													<td className="px-1">
														<Link
															href={`/workflows/details/${z.Code}?annee=${annee}&mois=${mois}`}
															onClick={(e) => e.stopPropagation()}
															className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-primary"
															aria-label={`Détail ${z.Libelle}`}
														>
															<ExternalLink className="h-3.5 w-3.5" />
														</Link>
													</td>
												</tr>
												{ouverte &&
													(z.Postes.length === 0 ? (
														<tr className="border-t bg-muted/20">
															<td colSpan={14} className="px-8 py-2 text-muted-foreground">
																Aucune donnée pour ce mois.
															</td>
														</tr>
													) : (
														z.Postes.map((p: Poste) => (
															<tr key={p.WorkCentre || "general"} className="border-t bg-muted/20 text-muted-foreground">
																<td className="py-1.5 pl-8 pr-2 text-left">
																	<span className="font-medium text-foreground/80">{p.WorkCentre || "Sans poste"}</span>
																	{p.Cellule && p.Cellule !== p.WorkCentre && <span className="ml-1.5">{p.Cellule}</span>}
																</td>
																<Cellules v={p} seuilVert={seuilVert} seuilOrange={seuilOrange} />
																<td />
															</tr>
														))
													))}
											</Fragment>
										)
									})}
							</Fragment>
						))}
					</tbody>
				</table>
			</div>
		</div>
	)
}
