"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, BarChart3, FileSpreadsheet, Loader2, RefreshCw, Settings2, ShieldCheck, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { EtapeSynchro } from "../types"
import type { SyntheseMois } from "./types"
import { ErreurCostPilot, getCostPilot, postCostPilot } from "../api"
import { fmtDateHeure, fmtDecimal, fmtEuros, nomMois } from "../format"
import { PeriodBar } from "../PeriodBar"
import { SOURCES } from "./format"
import { IndicateursEfficience } from "./IndicateursEfficience"
import { RapportCentres } from "./RapportCentres"
import { EvolutionEfficience } from "./EvolutionEfficience"
import { OrigineEcarts } from "./OrigineEcarts"
import { ImportEfficienceDialog } from "./ImportEfficienceDialog"
import { ParametrageEfficience } from "./ParametrageEfficience"

interface Props {
	annee: number
	mois: number
	choisir: (annee: number, mois: number) => void
	onglets: React.ReactNode
}

// Page 1 : Monthly Efficiency Report du mois (fichier RH validé + heures et taux standards Syspro)
export function SyntheseMensuelle({ annee, mois, choisir, onglets }: Props) {
	const [donnees, setDonnees] = useState<SyntheseMois>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const [synchro, setSynchro] = useState(false)
	const [import_, setImport] = useState<{ ouvert: boolean; fichier?: number }>({ ouvert: false })
	const [parametrage, setParametrage] = useState(false)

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

	const synchroniser = async () => {
		setSynchro(true)
		try {
			const journal = await postCostPilot<EtapeSynchro[]>("Synchroniser")
			const erreurs = journal.filter((j) => j.Statut === "ERREUR")
			if (erreurs.length > 0) toast.error(erreurs.map((e) => `${e.Etape} : ${e.Message}`).join("\n"))
			else toast.success("Syspro synchronisé : heures standards et taux à jour")
			charger()
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Synchronisation impossible")
		} finally {
			setSynchro(false)
		}
	}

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
				<div className="rounded-lg border bg-card p-3 shadow-sm sm:px-4">
					<div className="flex flex-wrap items-center gap-3">
						<div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
							<BarChart3 className="h-[18px] w-[18px]" />
						</div>
						<div className="min-w-0 flex-1">
							<h2 className="text-sm font-semibold sm:text-base">Monthly Efficiency Report · {nomMois(annee, mois)}</h2>
							<p className="text-xs text-muted-foreground">
								Efficience mensuelle de la main-d&apos;oeuvre directe, opérationnelle (heures) et en valeur (€), par centre de coût
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-1.5">
							<Button variant="outline" size="sm" className="h-8 text-xs" onClick={synchroniser} disabled={synchro}>
								{synchro ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
								Synchroniser Syspro
							</Button>
							<Button size="sm" className="h-8 text-xs" onClick={() => setImport({ ouvert: true })}>
								<FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
								Fichier du mois (HR PAID)
							</Button>
							<Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setParametrage(true)}>
								<Settings2 className="mr-1.5 h-3.5 w-3.5" />
								Paramétrage
							</Button>
						</div>
					</div>
					<div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">{onglets}</div>
					<PeriodBar annee={annee} mois={mois} onChange={choisir} className="mt-2">
						<span className="ml-auto text-xs text-muted-foreground">
							{chargement ? (
								<span className="inline-flex items-center gap-1.5">
									<Loader2 className="h-3.5 w-3.5 animate-spin" />
									Chargement…
								</span>
							) : s ? (
								<>
									Fichier validé {fmtDateHeure(s.ValideLe)}
									{s.ValidePar ? ` par ${s.ValidePar}` : ""} · taux {fmtDecimal(s.TauxMAD, 4)} MAD/€ ({SOURCES[s.SourceTaux ?? ""] ?? "—"}) · transport{" "}
									{fmtEuros(s.Transport)}
								</>
							) : null}
						</span>
					</PeriodBar>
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
							{d.AValider.ImportePar ? ` par ${d.AValider.ImportePar}` : ""} est calculé et attend la validation
							{s ? " ; la page montre encore le fichier validé avant." : "."}
						</span>
						<Button size="sm" className="h-8 text-xs" onClick={() => setImport({ ouvert: true, fichier: d.AValider?.Id })}>
							Vérifier et valider
						</Button>
					</div>
				)}

				{alertes.length > 0 && (
					<div className="flex flex-col gap-1 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
						<span className="flex items-center gap-1.5 font-semibold">
							<AlertTriangle className="h-3.5 w-3.5" />
							Points relevés au calcul
						</span>
						{alertes.map((a, i) => (
							<span key={i}>{a}</span>
						))}
					</div>
				)}

				{!chargement && d && !s && (
					<div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card px-4 py-12 text-center">
						<Upload className="h-8 w-8 text-muted-foreground" />
						<div className="text-sm font-medium">Aucun fichier validé pour {nomMois(annee, mois).toLowerCase()}</div>
						<p className="max-w-lg text-xs text-muted-foreground">
							Importez le classeur du mois (feuilles HR PAID et Vérification horaire, sans les colonnes calculées) : CostPilot calcule le coût de chaque
							employé et la Monthly Efficiency, puis vous validez le mois.
						</p>
						<Button size="sm" onClick={() => setImport({ ouvert: true })}>
							<FileSpreadsheet className="mr-1.5 h-4 w-4" />
							Importer le fichier du mois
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

			<ImportEfficienceDialog
				open={import_.ouvert}
				onOpenChange={(o) => setImport((x) => ({ ...x, ouvert: o }))}
				annee={annee}
				mois={mois}
				fichierAValider={import_.fichier}
				onImporte={charger}
				onValide={charger}
			/>
			<ParametrageEfficience open={parametrage} onOpenChange={setParametrage} annee={annee} mois={mois} onModifie={charger} />
		</div>
	)
}
