"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, BarChart3, Loader2, Settings2, ShieldCheck, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { SyntheseMois } from "./types"
import { ErreurCostPilot, getCostPilot } from "../api"
import { fmtDateHeure, fmtDecimal, nomMois } from "../format"
import { PeriodBar } from "../PeriodBar"
import { IndicateursEfficience } from "./IndicateursEfficience"
import { RapportCentres } from "./RapportCentres"
import { EvolutionEfficience } from "./EvolutionEfficience"
import { OrigineEcarts } from "./OrigineEcarts"

interface Props {
	annee: number
	mois: number
	choisir: (annee: number, mois: number) => void
	onglets: React.ReactNode
}

// Page 1 : Monthly Efficiency Report du mois (fichier RH validé + heures et taux standards Syspro).
// Consultation seule : import, validation, synchronisation et réglages sont dans la page Paramétrage.
export function SyntheseMensuelle({ annee, mois, choisir, onglets }: Props) {
	const [donnees, setDonnees] = useState<SyntheseMois>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const lienParametrage = `/parametrage?annee=${annee}&mois=${mois}`

	const charger = useCallback(() => {
		setChargement(true)
		getCostPilot<SyntheseMois>("Synthese", { annee, mois })
			.then((d) => {
				setDonnees(d)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot ? e.message : "CostPilot est indisponible pour le moment."))
			.finally(() => setChargement(false))
	}, [annee, mois])

	useEffect(() => {
		charger()
	}, [charger])

	const d = donnees?.Annee === annee && donnees?.Mois === mois ? donnees : undefined
	const s = d?.Synthese ?? undefined
	const seuilVert = d?.SeuilVert ?? 90
	const seuilOrange = d?.SeuilOrange ?? 85
	const alertes = [
		...((s?.HeuresNonAffectees ?? 0) > 0 ? [`${fmtDecimal(s?.HeuresNonAffectees, 1)} h standards Syspro ne sont affectées à aucun centre de coûts (paramétrage).`] : []),
		...(s?.Avertissements ?? []),
	]

	return (
		<div className="min-h-screen">
			<div className="mx-auto flex max-w-[2000px] flex-col gap-3 p-2 sm:p-3">
				{/* En-tête compact sur une ligne : titre, pages, mois ; les chiffres du mois tiennent dans le premier écran */}
				<div className="rounded-lg border bg-card px-3 py-2 shadow-sm sm:px-4">
					<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
						<div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
							<BarChart3 className="h-4 w-4" />
						</div>
						<div className="min-w-0 flex-1">
							<h2 className="text-sm font-semibold sm:text-base">Monthly Efficiency Report · {nomMois(annee, mois)}</h2>
							<p className="truncate text-xs text-muted-foreground">
								{chargement ? (
									<span className="inline-flex items-center gap-1.5">
										<Loader2 className="h-3 w-3 animate-spin" />
										Chargement…
									</span>
								) : s ? (
									<>Fichier du mois validé{s.ValidePar ? ` par ${s.ValidePar}` : ""} · efficience de la main-d&apos;oeuvre directe, en heures et en euros</>
								) : (
									<>Efficience de la main-d&apos;oeuvre directe, en heures et en euros, par centre de coût</>
								)}
							</p>
						</div>
						{onglets}
						<PeriodBar annee={annee} mois={mois} onChange={choisir} className="border-0 bg-none p-0 shadow-none" />
					</div>
					{erreur && (
						<p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
							{erreur}
						</p>
					)}
				</div>

				{d?.AValider && (
					<div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
						<ShieldCheck className="h-4 w-4 shrink-0" />
						<span className="flex-1">
							Le fichier « {d.AValider.Fichier} » importé le {fmtDateHeure(d.AValider.ImporteLe)}
							{d.AValider.ImportePar ? ` par ${d.AValider.ImportePar}` : ""} est calculé et attend la validation dans la page Paramétrage
							{s ? " ; la page montre encore le fichier validé avant." : "."}
						</span>
						<Button size="sm" variant="outline" className="h-8 bg-background text-xs" asChild>
							<Link href={lienParametrage}>
								<Settings2 className="mr-1.5 h-3.5 w-3.5" />
								Paramétrage
							</Link>
						</Button>
					</div>
				)}

				{/* Points relevés : une ligne, le détail se déplie */}
				{alertes.length > 0 && (
					<details className="group rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
						<summary className="flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
							<AlertTriangle className="h-3.5 w-3.5 shrink-0" />
							<span className="font-semibold">Points relevés au calcul ({alertes.length})</span>
							<span className="min-w-0 flex-1 truncate opacity-80 group-open:hidden">· {alertes[0]}</span>
							<span className="shrink-0 underline-offset-2 group-open:hidden hover:underline">Voir</span>
						</summary>
						<div className="mt-1 flex flex-col gap-1">
							{alertes.map((a, i) => (
								<span key={i}>{a}</span>
							))}
						</div>
					</details>
				)}

				{!chargement && d && !s && (
					<div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card px-4 py-12 text-center">
						<Upload className="h-8 w-8 text-muted-foreground" />
						<div className="text-sm font-medium">Aucun fichier validé pour {nomMois(annee, mois).toLowerCase()}</div>
						<p className="max-w-lg text-xs text-muted-foreground">
							Les chiffres du mois s&apos;afficheront ici dès que le fichier du mois aura été importé et validé dans la page Paramétrage.
						</p>
						<Button size="sm" variant="outline" asChild>
							<Link href={lienParametrage}>
								<Settings2 className="mr-1.5 h-4 w-4" />
								Aller au paramétrage
							</Link>
						</Button>
					</div>
				)}

				{s && (
					<>
						<IndicateursEfficience total={s.Total} groupes={s.Groupes} seuilVert={seuilVert} seuilOrange={seuilOrange} />
						<RapportCentres groupes={s.Groupes} total={s.Total} annee={annee} mois={mois} seuilVert={seuilVert} seuilOrange={seuilOrange} />
						<EvolutionEfficience points={d?.Evolution ?? []} annee={annee} mois={mois} seuilVert={seuilVert} />
						<OrigineEcarts groupes={s.Groupes} />
					</>
				)}
			</div>
		</div>
	)
}
