"use client"

import type { GroupeEfficience } from "./types"
import { fmtEcart } from "../format"

interface Props {
	groupes: GroupeEfficience[]
}

// D'où vient l'écart total ? Les 10 centres aux plus gros écarts : écart sur taux et sur temps, de part et d'autre de l'axe
export function OrigineEcarts({ groupes }: Props) {
	const centres = groupes
		.flatMap((g) => g.Centres)
		.filter((c) => c.EcartTotal !== null && c.EcartTotal !== undefined)
		.sort((a, b) => Math.abs(b.EcartTotal ?? 0) - Math.abs(a.EcartTotal ?? 0))
		.slice(0, 10)
	if (centres.length === 0) return null

	// Échelle : la plus grande extension d'un côté de l'axe
	const etendue = Math.max(
		1,
		...centres.map((c) => Math.max(0, c.EcartTaux ?? 0) + Math.max(0, c.EcartTemps ?? 0)),
		...centres.map((c) => Math.abs(Math.min(0, c.EcartTaux ?? 0) + Math.min(0, c.EcartTemps ?? 0)))
	)

	return (
		<section className="flex flex-col gap-2.5 rounded-lg border bg-card p-3 shadow-sm sm:p-4">
			<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
				<h3 className="text-[15px] font-semibold">D&apos;où vient l&apos;écart total ?</h3>
				<span className="inline-flex items-center gap-1.5 text-xs">
					<span className="h-2.5 w-2.5 rounded-sm bg-blue-700" />
					Écart sur taux (coût horaire)
				</span>
				<span className="inline-flex items-center gap-1.5 text-xs">
					<span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
					Écart sur temps (heures non produites)
				</span>
			</div>
			<p className="text-xs text-muted-foreground">Les {centres.length} centres aux plus gros écarts · à gauche de l&apos;axe : favorable</p>
			<div className="flex flex-col gap-1.5">
				{centres.map((c) => {
					const taux = c.EcartTaux ?? 0
					const temps = c.EcartTemps ?? 0
					const negatifs = [taux, temps].filter((v) => v < 0)
					const positifs = [taux, temps].filter((v) => v > 0)
					return (
						<div key={c.Centre} className="grid grid-cols-[minmax(120px,220px)_1fr_90px] items-center gap-3 text-xs">
							<span className="truncate" title={c.Centre}>
								{c.Centre}
							</span>
							<div className="relative flex h-4 items-center">
								<div className="absolute inset-y-0 left-1/2 w-px bg-border" />
								<div className="flex h-3 w-1/2 justify-end">
									{negatifs.length > 0 && (
										<>
											{temps < 0 && <div className="h-full bg-amber-500" style={{ width: `${(Math.abs(temps) / etendue) * 100}%` }} title={`Temps ${fmtEcart(temps)}`} />}
											{taux < 0 && <div className="h-full rounded-l-sm bg-blue-700" style={{ width: `${(Math.abs(taux) / etendue) * 100}%` }} title={`Taux ${fmtEcart(taux)}`} />}
										</>
									)}
								</div>
								<div className="flex h-3 w-1/2">
									{positifs.length > 0 && (
										<>
											{taux > 0 && <div className="h-full bg-blue-700" style={{ width: `${(taux / etendue) * 100}%` }} title={`Taux ${fmtEcart(taux)}`} />}
											{temps > 0 && <div className="h-full rounded-r-sm bg-amber-500" style={{ width: `${(temps / etendue) * 100}%` }} title={`Temps ${fmtEcart(temps)}`} />}
										</>
									)}
								</div>
							</div>
							<span className={`text-right font-semibold tabular-nums ${(c.EcartTotal ?? 0) > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
								{fmtEcart(c.EcartTotal)}
							</span>
						</div>
					)
				})}
			</div>
		</section>
	)
}
