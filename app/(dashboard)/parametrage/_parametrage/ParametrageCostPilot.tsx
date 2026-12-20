"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, CircleDashed, FileSpreadsheet, Loader2, RefreshCw, Settings2, ShieldCheck, SlidersHorizontal, Users } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { EtapeSynchro } from "@/app/(dashboard)/workflows/_costpilot/types"
import type { SyntheseMois } from "@/app/(dashboard)/workflows/_costpilot/efficience/types"
import { ErreurCostPilot, getCostPilot, postCostPilot } from "@/app/(dashboard)/workflows/_costpilot/api"
import { fmtDateHeure, fmtEuros, fmtNombre, nomMois } from "@/app/(dashboard)/workflows/_costpilot/format"
import { PeriodBar } from "@/app/(dashboard)/workflows/_costpilot/PeriodBar"
import { PaieDialog } from "@/app/(dashboard)/workflows/_costpilot/PaieDialog"
import { ParametresDialog } from "@/app/(dashboard)/workflows/_costpilot/ParametresDialog"
import { ImportEfficienceDialog } from "@/app/(dashboard)/workflows/_costpilot/efficience/ImportEfficienceDialog"
import { ParametrageEfficience } from "@/app/(dashboard)/workflows/_costpilot/efficience/ParametrageEfficience"
import { useMoisCostPilot } from "@/app/(dashboard)/workflows/_costpilot/useMoisCostPilot"

function Carte({
	icone: Icone,
	titre,
	description,
	etat,
	children,
}: {
	icone: typeof FileSpreadsheet
	titre: string
	description: string
	etat?: React.ReactNode
	children: React.ReactNode
}) {
	return (
		<section className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-sm">
			<div className="flex items-start gap-3">
				<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<Icone className="h-[18px] w-[18px]" />
				</div>
				<div className="min-w-0">
					<h3 className="text-sm font-semibold">{titre}</h3>
					<p className="text-xs text-muted-foreground">{description}</p>
				</div>
			</div>
			{etat && <div className="text-xs">{etat}</div>}
			<div className="mt-auto flex flex-wrap gap-2">{children}</div>
		</section>
	)
}

function Etat({ ok, children }: { ok: boolean; children: React.ReactNode }) {
	const Icone = ok ? CheckCircle2 : CircleDashed
	return (
		<span className={cn("inline-flex items-start gap-1.5", ok ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>
			<Icone className="mt-px h-3.5 w-3.5 shrink-0" />
			<span>{children}</span>
		</span>
	)
}

// Paramétrage CostPilot : imports et validation du mois, synchronisation Syspro, réglages du calcul.
// Les pages CostPilot (Synthèse mensuelle, Détail des coûts par zone) ne font qu'afficher les données.
export function ParametrageCostPilot() {
	const { annee, mois, choisir } = useMoisCostPilot()
	const [synthese, setSynthese] = useState<SyntheseMois>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const [synchro, setSynchro] = useState(false)
	const [import_, setImport] = useState<{ ouvert: boolean; fichier?: number }>({ ouvert: false })
	const [paie, setPaie] = useState(false)
	const [seuils, setSeuils] = useState(false)
	const [version, setVersion] = useState(0)

	const charger = useCallback(() => {
		setChargement(true)
		getCostPilot<SyntheseMois>("Synthese", { annee, mois })
			.then((d) => {
				setSynthese(d)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot ? e.message : "CostPilot est indisponible pour le moment."))
			.finally(() => setChargement(false))
	}, [annee, mois])

	useEffect(() => {
		charger()
	}, [charger])

	// Après un import, une validation ou une synchronisation : état du mois et réglages rechargés
	const apresModification = () => {
		charger()
		setVersion((v) => v + 1)
	}

	const synchroniser = async () => {
		setSynchro(true)
		try {
			const journal = await postCostPilot<EtapeSynchro[]>("Synchroniser")
			const erreurs = journal.filter((j) => j.Statut === "ERREUR")
			if (erreurs.length > 0) toast.error(erreurs.map((e) => `${e.Etape} : ${e.Message}`).join("\n"))
			else toast.success("Syspro et heures synchronisés ; les trois derniers mois sont recalculés")
			apresModification()
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Synchronisation impossible")
		} finally {
			setSynchro(false)
		}
	}

	const d = synthese?.Annee === annee && synthese?.Mois === mois ? synthese : undefined
	const valide = d?.Synthese ?? undefined
	const aValider = d?.AValider ?? undefined
	const lienDonnees = `/workflows?annee=${annee}&mois=${mois}`

	return (
		<div className="min-h-screen w-full">
			<div className="mx-auto flex max-w-[2000px] flex-col gap-3 p-2 sm:p-3">
				<div className="rounded-lg border bg-card p-3 shadow-sm sm:px-4">
					<div className="flex flex-wrap items-center gap-3">
						<div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
							<SlidersHorizontal className="h-[18px] w-[18px]" />
						</div>
						<div className="min-w-0 flex-1">
							<h2 className="text-sm font-semibold sm:text-base">Paramétrage · CostPilot</h2>
							<p className="text-xs text-muted-foreground">
								Fichiers du mois, synchronisation Syspro et réglages du calcul. Les pages CostPilot affichent seulement les données.
							</p>
						</div>
						<Button variant="outline" size="sm" className="h-8 text-xs" asChild>
							<Link href={lienDonnees}>Voir les données de {nomMois(annee, mois).toLowerCase()}</Link>
						</Button>
					</div>
					<PeriodBar annee={annee} mois={mois} onChange={choisir} className="mt-3">
						{chargement && (
							<span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
								<Loader2 className="h-3.5 w-3.5 animate-spin" />
								Chargement…
							</span>
						)}
					</PeriodBar>
					{erreur && (
						<p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
							{erreur}
						</p>
					)}
				</div>

				<div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
					<Carte
						icone={FileSpreadsheet}
						titre="Fichier du mois · Monthly Efficiency"
						description="Classeur RH du mois (HR PAID et Vérification horaire, sans les colonnes calculées). CostPilot calcule tout, puis vous validez le mois."
						etat={
							chargement ? null : aValider ? (
								<Etat ok={false}>
									« {aValider.Fichier} » importé le {fmtDateHeure(aValider.ImporteLe)}
									{aValider.ImportePar ? ` par ${aValider.ImportePar}` : ""} : calculé, en attente de validation.
								</Etat>
							) : valide ? (
								<Etat ok>
									{nomMois(annee, mois)} validé le {fmtDateHeure(valide.ValideLe)}
									{valide.ValidePar ? ` par ${valide.ValidePar}` : ""} · {fmtNombre(valide.NbEmployes)} employés · « {valide.Fichier} »
								</Etat>
							) : (
								<Etat ok={false}>Aucun fichier validé pour {nomMois(annee, mois).toLowerCase()}.</Etat>
							)
						}
					>
						{aValider && (
							<Button size="sm" className="h-8 text-xs" onClick={() => setImport({ ouvert: true, fichier: aValider.Id })}>
								<ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
								Vérifier et valider
							</Button>
						)}
						<Button size="sm" variant={aValider ? "outline" : "default"} className="h-8 text-xs" onClick={() => setImport({ ouvert: true })}>
							<FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
							{valide || aValider ? "Importer un nouveau fichier" : "Importer le fichier du mois"}
						</Button>
					</Carte>

					<Carte
						icone={RefreshCw}
						titre="Synchronisation Syspro"
						description="Heures standards, taux standards et taux de change lus dans Syspro ; les trois derniers mois sont recalculés."
						etat={
							d?.SysproLe ? <Etat ok>Dernière synchronisation le {fmtDateHeure(d.SysproLe)}</Etat> : chargement ? null : <Etat ok={false}>Pas encore synchronisé.</Etat>
						}
					>
						<Button variant="outline" size="sm" className="h-8 text-xs" onClick={synchroniser} disabled={synchro}>
							{synchro ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
							Synchroniser Syspro
						</Button>
					</Carte>

					<Carte
						icone={Users}
						titre="Page 2 · Détail des coûts par zone"
						description="Fichier RH de la paie par opérateur et seuils de couleur utilisés par la page « Détail des coûts par zone »."
						etat={valide ? <span className="text-muted-foreground">Coût réel du mois validé : {fmtEuros(valide.Total?.CoutReel)}</span> : null}
					>
						<Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setPaie(true)}>
							<FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
							Fichier RH (paie par opérateur)
						</Button>
						<Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setSeuils(true)}>
							<Settings2 className="mr-1.5 h-3.5 w-3.5" />
							Seuils et paramètres
						</Button>
					</Carte>
				</div>

				<section className="rounded-lg border bg-card p-3 shadow-sm sm:p-4">
					<div className="mb-3">
						<h3 className="text-sm font-semibold">Réglages du calcul · Monthly Efficiency</h3>
						<p className="text-xs text-muted-foreground">
							Valeurs utilisées par le calcul automatique à l&apos;import du fichier du mois. Une modification recalcule aussitôt les mois concernés.
						</p>
					</div>
					<ParametrageEfficience key={version} annee={annee} mois={mois} onModifie={charger} />
				</section>
			</div>

			<ImportEfficienceDialog
				open={import_.ouvert}
				onOpenChange={(o) => setImport((x) => ({ ...x, ouvert: o }))}
				annee={annee}
				mois={mois}
				fichierAValider={import_.fichier}
				onImporte={apresModification}
				onValide={apresModification}
			/>
			<PaieDialog open={paie} onOpenChange={setPaie} annee={annee} mois={mois} onImporte={apresModification} />
			<ParametresDialog open={seuils} onOpenChange={setSeuils} onModifie={apresModification} />
		</div>
	)
}
