"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChartBar, FileDown, Loader2, Printer, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Tableau } from "./types"
import { ErreurCostPilot, getCostPilot, lienExport } from "./api"
import { nomMois } from "./format"
import { PeriodBar } from "./PeriodBar"
import { KpiCards } from "./KpiCards"
import { CostTrendChart } from "./CostTrendChart"
import { ZonesPanel } from "./ZonesPanel"
import { ZonesTable } from "./ZonesTable"
import { SourcesStrip } from "./SourcesStrip"
import { useMoisCostPilot } from "./useMoisCostPilot"
import { useEfficienceOptiprod } from "./useEfficienceOptiprod"

// CostPilot : efficience opérationnelle et financière de la main-d'oeuvre directe, du mois et sur 12 mois.
// Consultation seule : synchronisation, fichier RH et paramètres sont dans la page Paramétrage.
export function CostPilotDashboard({ onglets }: { onglets?: React.ReactNode } = {}) {
	const { annee, mois, choisir } = useMoisCostPilot()
	const optiprod = useEfficienceOptiprod(annee, mois)
	const router = useRouter()
	const [tableau, setTableau] = useState<Tableau>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const lienParametrage = `/parametrage?annee=${annee}&mois=${mois}`

	const charger = useCallback(() => {
		setChargement(true)
		getCostPilot<Tableau>("Tableau", { annee, mois })
			.then((t) => {
				setTableau(t)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot ? e.message : "CostPilot est indisponible pour le moment."))
			.finally(() => setChargement(false))
	}, [annee, mois])

	useEffect(() => {
		charger()
	}, [charger])

	const t = tableau?.Annee === annee && tableau?.Mois === mois ? tableau : undefined
	const sansPaie = t ? !t.Sources?.PaieMois : false

	return (
		<div className="min-h-screen">
			<div className="mx-auto flex max-w-[2000px] flex-col gap-2 p-2 sm:gap-3 sm:p-3">
				<div className="grid grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
					<div className="rounded-lg border border-border bg-card p-3 shadow-sm sm:px-4 sm:py-3 lg:col-span-3 xl:col-span-4">
						<div className="flex flex-wrap items-center gap-3">
							<div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
								<ChartBar className="h-[18px] w-[18px]" />
							</div>
							<div className="min-w-0 flex-1">
								<h2 className="text-sm font-semibold sm:text-base">Efficience de la main-d&apos;oeuvre directe (€)</h2>
								<p className="text-xs text-muted-foreground">
									Heures et coûts standards Syspro face aux heures travaillées et à la paie · {nomMois(annee, mois)}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-1.5">
								<Button variant="outline" size="sm" className="h-8 text-xs" asChild>
									<a href={lienExport(annee, mois)}>
										<FileDown className="mr-1.5 h-3.5 w-3.5" />
										Excel
									</a>
								</Button>
								<Button variant="outline" size="sm" className="h-8 text-xs" asChild>
									<a href={`/costpilot-rapport?annee=${annee}&mois=${mois}`} target="_blank" rel="noreferrer">
										<Printer className="mr-1.5 h-3.5 w-3.5" />
										PDF
									</a>
								</Button>
								<Button variant="outline" size="sm" className="h-8 text-xs" asChild>
									<Link href={lienParametrage}>
										<Settings2 className="mr-1.5 h-3.5 w-3.5" />
										Paramétrage
									</Link>
								</Button>
							</div>
						</div>

						{onglets && <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">{onglets}</div>}

						<PeriodBar annee={annee} mois={mois} onChange={choisir} enCours={t?.EnCours} className="mt-2">
							<span className="ml-auto text-xs text-muted-foreground">
								{chargement ? (
									<span className="inline-flex items-center gap-1.5">
										<Loader2 className="h-3.5 w-3.5 animate-spin" />
										Chargement…
									</span>
								) : t ? (
									<>
										Usine : zones dont les heures sont suivies · {t.Zones.filter((z) => (z.HR ?? 0) > 0).length} zones
									</>
								) : null}
							</span>
						</PeriodBar>

						{erreur && (
							<p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
								{erreur}
							</p>
						)}

						<div className="mt-3">
							<KpiCards valeurs={t?.Usine} seuilVert={t?.SeuilVert} seuilOrange={t?.SeuilOrange} sansPaie={sansPaie} efficienceOptiprod={optiprod.usine} />
						</div>
						<div className="mt-3">
							<SourcesStrip sources={t?.Sources} annee={annee} mois={mois} onOuvrirPaie={() => router.push(lienParametrage)} />
						</div>
						<div className="mt-3">
							<CostTrendChart data={t?.Tendance ?? []} seuilVert={t?.SeuilVert} seuilOrange={t?.SeuilOrange} annee={annee} mois={mois} />
						</div>
					</div>

					<ZonesPanel
						zones={t?.Zones ?? []}
						annee={annee}
						mois={mois}
						seuilVert={t?.SeuilVert}
						seuilOrange={t?.SeuilOrange}
						loading={chargement}
						efficienceZone={optiprod.parZone}
					/>
				</div>

				<div className="relative rounded-lg border border-border bg-card shadow-sm">
					<ZonesTable zones={t?.Zones ?? []} annee={annee} mois={mois} seuilVert={t?.SeuilVert} seuilOrange={t?.SeuilOrange} />
				</div>
			</div>

		</div>
	)
}
