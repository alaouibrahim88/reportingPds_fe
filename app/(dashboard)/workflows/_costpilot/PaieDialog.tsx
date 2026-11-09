"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Download, FileSpreadsheet, FolderOpen, Loader2, Upload, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { Paie, ResultatImport } from "./types"
import { envoyerFichierRH, getCostPilot, lienFichierRH, lienModeleRH } from "./api"
import { fmtDateHeure, fmtDecimal, fmtEuros, fmtHeures, fmtMAD, fmtNombre, nomMois } from "./format"

interface PaieDialogProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	annee: number
	mois: number
	// Après un import réussi : recharger le tableau de bord
	onImporte: () => void
}

const STATUTS: Record<string, { libelle: string; classe: string }> = {
	IMPORTE: { libelle: "Importé", classe: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
	REMPLACE: { libelle: "Remplacé depuis", classe: "bg-muted text-muted-foreground" },
	REFUSE: { libelle: "Refusé", classe: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
}

// Fichier RH du mois : import (ou dépôt dans le dossier RH), contrôle, historique, chiffres de la paie
export function PaieDialog({ open, onOpenChange, annee, mois, onImporte }: PaieDialogProps) {
	const [paie, setPaie] = useState<Paie>()
	const [choixMois, setChoixMois] = useState<string>("fichier")
	const [envoi, setEnvoi] = useState(false)
	const [resultat, setResultat] = useState<ResultatImport>()
	const [survol, setSurvol] = useState(false)
	const input = useRef<HTMLInputElement>(null)

	const charger = useCallback(() => {
		getCostPilot<Paie>("Paie", { annee, mois }).then(setPaie).catch(() => setPaie(undefined))
	}, [annee, mois])

	useEffect(() => {
		if (open) {
			setResultat(undefined)
			setChoixMois("fichier")
			charger()
		}
	}, [open, charger])

	const importer = async (fichier: File | undefined) => {
		if (!fichier) return
		if (!fichier.name.toLowerCase().endsWith(".xlsx")) {
			setResultat({ ok: false, message: "Le fichier doit être un classeur Excel (.xlsx)." })
			return
		}
		setEnvoi(true)
		setResultat(undefined)
		try {
			const [a, m] = choixMois === "fichier" ? [undefined, undefined] : choixMois.split("-").map(Number)
			const res = await envoyerFichierRH<ResultatImport>(fichier, a, m)
			setResultat(res)
			if (res.ok) onImporte()
		} catch (e) {
			setResultat({ ok: false, message: e instanceof Error ? e.message : "Import impossible." })
		} finally {
			setEnvoi(false)
			charger()
			if (input.current) input.current.value = ""
		}
	}

	// Mois proposés : les 6 derniers
	const moisProposes = Array.from({ length: 6 }, (_, i) => {
		const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1)
		return { valeur: `${d.getFullYear()}-${d.getMonth() + 1}`, libelle: nomMois(d.getFullYear(), d.getMonth() + 1) }
	})
	const p = paie?.Paie
	const c = paie?.Couverture

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto overflow-x-hidden">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<FileSpreadsheet className="h-5 w-5 text-primary" />
						Fichier RH · coûts réels de la main-d&apos;oeuvre
					</DialogTitle>
					<DialogDescription>
						Une ligne par employé (matricule, heures payées, coût total en MAD). Le fichier remplace la paie du mois et les
						coûts réels sont recalculés aussitôt.
					</DialogDescription>
				</DialogHeader>

				<div
					onDragOver={(e) => {
						e.preventDefault()
						setSurvol(true)
					}}
					onDragLeave={() => setSurvol(false)}
					onDrop={(e) => {
						e.preventDefault()
						setSurvol(false)
						importer(e.dataTransfer.files?.[0])
					}}
					className={cn(
						"flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-5 text-center transition-colors",
						survol ? "border-primary bg-primary/5" : "border-border"
					)}
				>
					<Upload className="h-6 w-6 text-muted-foreground" />
					<div className="text-sm">Glissez le fichier RH ici, ou</div>
					<div className="flex flex-wrap items-center justify-center gap-2">
						<Button size="sm" onClick={() => input.current?.click()} disabled={envoi}>
							{envoi ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}
							Choisir le fichier
						</Button>
						<Select value={choixMois} onValueChange={setChoixMois}>
							<SelectTrigger className="h-9 w-[210px] text-xs" aria-label="Mois de paie">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="fichier" className="text-xs">
									Mois lu dans le fichier
								</SelectItem>
								{moisProposes.map((m) => (
									<SelectItem key={m.valeur} value={m.valeur} className="text-xs">
										Paie de {m.libelle.toLowerCase()}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<Button size="sm" variant="outline" asChild>
							<a href={lienModeleRH()}>
								<Download className="mr-1.5 h-4 w-4" />
								Modèle
							</a>
						</Button>
					</div>
					<input ref={input} type="file" accept=".xlsx" className="hidden" onChange={(e) => importer(e.target.files?.[0])} />
					{paie?.DossierRH && (
						<p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
							<FolderOpen className="h-3.5 w-3.5" />
							Ou déposez-le dans <code className="rounded bg-muted px-1">{paie.DossierRH}</code> : il est importé dans
							l&apos;heure.
						</p>
					)}
				</div>

				{resultat && (
					<div
						className={cn(
							"flex items-start gap-2 rounded-md border p-3 text-sm",
							resultat.ok
								? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
								: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
						)}
					>
						{resultat.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
						<div>
							<div className="font-medium">{resultat.ok ? "Fichier importé" : "Fichier refusé, rien n'a été modifié"}</div>
							<div>{resultat.message}</div>
						</div>
					</div>
				)}

				<section>
					<h4 className="mb-2 text-sm font-semibold">Paie de {nomMois(annee, mois).toLowerCase()}</h4>
					{p ? (
						<div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
							<Chiffre libelle="Employés" valeur={fmtNombre(p.Employes)} detail={`${fmtNombre(p.PayesALheure)} à l'heure · ${fmtNombre(p.PayesAuJour)} au jour`} />
							<Chiffre libelle="Coût total" valeur={fmtEuros(p.CoutTotal)} detail={fmtMAD(p.CoutTotalMAD)} />
							<Chiffre libelle="Heures payées" valeur={fmtHeures(p.HeuresPayees)} detail={`${fmtDecimal(paie?.HeuresParJour, 1)} h par jour payé`} />
							<Chiffre libelle="Coût moyen par heure" valeur={`${fmtDecimal(p.TauxMoyen)} €`} detail={`${fmtDecimal(p.TauxMoyenMAD)} MAD`} />
							{c && (
								<>
									<Chiffre
										libelle="Opérateurs des cellules"
										valeur={`${fmtNombre(c.AvecPaie)} / ${fmtNombre(c.OperateursSuivis)}`}
										detail="trouvés dans la paie"
									/>
									<Chiffre
										libelle="Absents de la paie"
										valeur={fmtNombre(c.SansPaie)}
										detail={`${fmtHeures(c.HeuresSansPaie)} au taux moyen de leur zone`}
									/>
									<Chiffre
										libelle="Hors cellules suivies"
										valeur={fmtNombre(c.EmployesHorsCellules)}
										detail={`${fmtMAD(c.CoutHorsCellulesMAD)} (structure, machines…)`}
									/>
									<Chiffre
										libelle="Heures en cellule / payées"
										valeur={
											c.HeuresPayeesSuivis
												? `${fmtDecimal(((c.HeuresTravailleesSuivis ?? 0) / c.HeuresPayeesSuivis) * 100, 1)} %`
												: "—"
										}
										detail={`${fmtHeures(c.HeuresTravailleesSuivis)} / ${fmtHeures(c.HeuresPayeesSuivis)}`}
									/>
								</>
							)}
						</div>
					) : (
						<p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
							Pas encore de fichier RH pour ce mois : les coûts réels utilisent la paie la plus récente des trois mois
							précédents, s&apos;il y en a une.
						</p>
					)}
				</section>

				<section>
					<h4 className="mb-2 text-sm font-semibold">Historique des fichiers</h4>
					<div className="max-h-64 overflow-y-auto rounded-md border">
						{(paie?.Fichiers ?? []).length === 0 ? (
							<p className="p-3 text-center text-xs text-muted-foreground">Aucun fichier importé.</p>
						) : (
							<ul className="divide-y text-xs">
								{paie!.Fichiers.map((f) => {
									const statut = STATUTS[f.Statut] ?? { libelle: f.Statut, classe: "bg-muted" }
									return (
										<li key={f.Id} className="flex items-start gap-2 px-3 py-2">
											<span className={cn("mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", statut.classe)}>
												{statut.libelle}
											</span>
											<div className="min-w-0 flex-1">
												<div className="truncate font-medium">
													{f.Annee && f.Mois ? `${nomMois(f.Annee, f.Mois)} · ` : ""}
													{f.Fichier}
												</div>
												<div className="text-muted-foreground">
													{fmtDateHeure(f.ImporteLe)} · {f.Source === "DOSSIER" ? "dossier RH" : f.ImportePar ?? "page"}
													{f.NbLignes ? ` · ${fmtNombre(f.NbLignes)} employés · ${fmtMAD(f.CoutTotal)}` : ""}
												</div>
												{f.Message && f.Statut === "REFUSE" && <div className="text-rose-700 dark:text-rose-300">{f.Message}</div>}
											</div>
											{f.AFichier && (
												<a
													href={lienFichierRH(f.Id)}
													className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary"
													aria-label="Télécharger le fichier"
												>
													<Download className="h-3.5 w-3.5" />
												</a>
											)}
										</li>
									)
								})}
							</ul>
						)}
					</div>
				</section>
			</DialogContent>
		</Dialog>
	)
}

function Chiffre({ libelle, valeur, detail }: { libelle: string; valeur: string; detail?: string }) {
	return (
		<div className="rounded-md border bg-muted/30 p-2">
			<div className="text-[10px] uppercase tracking-wide text-muted-foreground">{libelle}</div>
			<div className="text-sm font-semibold tabular-nums">{valeur}</div>
			{detail && <div className="truncate text-[11px] text-muted-foreground">{detail}</div>}
		</div>
	)
}
