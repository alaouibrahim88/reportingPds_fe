"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AlertTriangle, CheckCircle2, Circle, Download, FileSpreadsheet, Loader2, ShieldCheck, Upload, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { ResultatImportEfficience, SyntheseFichier } from "./types"
import { envoyerClasseur, lienFichierEfficience } from "./api"
import { ErreurCostPilot, getCostPilot, postCostPilot } from "../api"
import { fmtDateHeure, fmtDecimal, fmtEuros, fmtHeures, fmtMAD, fmtNombre, fmtPct, nomMois } from "../format"
import { SOURCES, enPct } from "./format"

interface Props {
	open: boolean
	onOpenChange: (open: boolean) => void
	annee: number
	mois: number
	// Fichier déjà importé, à valider (bandeau de la page)
	fichierAValider?: number
	onValide: () => void
	onImporte: () => void
}

type Etat = "choix" | "envoi" | "traitement" | "resultat" | "valide"

const ETAPES = [
	{ code: "ENVOI", libelle: "Envoi du fichier" },
	{ code: "LECTURE", libelle: "Lecture des feuilles HR PAID et Vérification horaire" },
	{ code: "COPIE", libelle: "Copie des employés et de l'intérim" },
	{ code: "EMPLOYES", libelle: "Calcul du coût de chaque employé" },
	{ code: "SYNTHESE", libelle: "Monthly Efficiency par centre de coûts" },
]

const duree = (ms?: number) => (ms === undefined ? "" : ms < 1000 ? `${ms} ms` : `${fmtDecimal(ms / 1000, 1)} s`)

// Import du classeur du mois : envoi, lecture et calcul avec progression, aperçu, puis validation du mois
export function ImportEfficienceDialog({ open, onOpenChange, annee, mois, fichierAValider, onValide, onImporte }: Props) {
	const [choixMois, setChoixMois] = useState(`${annee}-${mois}`)
	const [etat, setEtat] = useState<Etat>("choix")
	const [envoi, setEnvoi] = useState(0)
	const [etapeActive, setEtapeActive] = useState(0)
	const [debut, setDebut] = useState(0)
	const [ecoule, setEcoule] = useState(0)
	const [resultat, setResultat] = useState<ResultatImportEfficience>()
	const [apercu, setApercu] = useState<SyntheseFichier>()
	const [action, setAction] = useState<"valider" | "abandonner">()
	const [survol, setSurvol] = useState(false)
	const input = useRef<HTMLInputElement>(null)
	const taille = useRef(0)

	const chargerApercu = useCallback(async (id: number) => {
		try {
			setApercu(await getCostPilot<SyntheseFichier>("Apercu", { id }))
		} catch (e) {
			setApercu(undefined)
			toast.error(e instanceof ErreurCostPilot ? e.message : "Aperçu indisponible")
		}
	}, [])

	useEffect(() => {
		if (!open) return
		setChoixMois(`${annee}-${mois}`)
		setResultat(undefined)
		setApercu(undefined)
		setEnvoi(0)
		setEtapeActive(0)
		if (fichierAValider) {
			setEtat("resultat")
			setResultat({ ok: true, message: "Fichier importé et calculé : vérifiez puis validez le mois.", fichierId: fichierAValider })
			chargerApercu(fichierAValider)
		} else setEtat("choix")
	}, [open, annee, mois, fichierAValider, chargerApercu])

	// Pendant le calcul côté serveur : les étapes avancent avec le temps (la lecture dure environ 1,5 s par Mo)
	useEffect(() => {
		if (etat !== "traitement") return
		const lecture = Math.max(3000, (taille.current / 1048576) * 1600)
		const id = window.setInterval(() => {
			const t = Date.now() - debut
			setEcoule(t)
			setEtapeActive(t < lecture ? 1 : t < lecture + 1500 ? 2 : t < lecture + 3000 ? 3 : 4)
		}, 250)
		return () => window.clearInterval(id)
	}, [etat, debut])

	const importer = async (fichier: File | undefined) => {
		if (!fichier) return
		const nom = fichier.name.toLowerCase()
		if (!nom.endsWith(".xlsx") && !nom.endsWith(".xlsm")) {
			setResultat({ ok: false, message: "Le fichier doit être un classeur Excel (.xlsx ou .xlsm)." })
			setEtat("resultat")
			return
		}
		const [a, m] = choixMois.split("-").map(Number)
		taille.current = fichier.size
		setResultat(undefined)
		setApercu(undefined)
		setEnvoi(0)
		setEtapeActive(0)
		setEtat("envoi")
		const res = await envoyerClasseur(fichier, a, m, setEnvoi, () => {
			setEnvoi(100)
			setDebut(Date.now())
			setEcoule(0)
			setEtapeActive(1)
			setEtat("traitement")
		})
		setResultat(res)
		setEtat("resultat")
		if (input.current) input.current.value = ""
		if (res.ok && res.fichierId) {
			await chargerApercu(res.fichierId)
			onImporte()
		}
	}

	const valider = async () => {
		if (!resultat?.fichierId) return
		setAction("valider")
		try {
			await postCostPilot("Valider", undefined, { id: resultat.fichierId })
			setEtat("valide")
			onValide()
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Validation impossible")
		} finally {
			setAction(undefined)
		}
	}

	const abandonner = async () => {
		if (!resultat?.fichierId) return
		setAction("abandonner")
		try {
			await postCostPilot("Abandonner", undefined, { id: resultat.fichierId })
			toast.success("Import annulé : le mois garde le fichier validé avant")
			onImporte()
			onOpenChange(false)
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Annulation impossible")
		} finally {
			setAction(undefined)
		}
	}

	const moisProposes = Array.from({ length: 12 }, (_, i) => {
		const d = new Date(annee, mois - 1 - i + 1, 1)
		return { valeur: `${d.getFullYear()}-${d.getMonth() + 1}`, libelle: nomMois(d.getFullYear(), d.getMonth() + 1) }
	}).filter((m) => {
		const [a, mm] = m.valeur.split("-").map(Number)
		const auj = new Date()
		return a * 12 + mm <= auj.getFullYear() * 12 + auj.getMonth() + 1
	})

	// Progression globale : envoi 0-30 %, calcul 30-95 % (approche), fin 100 %
	const progression =
		etat === "envoi"
			? Math.round(envoi * 0.3)
			: etat === "traitement"
				? Math.round(30 + 65 * (1 - Math.exp(-ecoule / Math.max(4000, (taille.current / 1048576) * 1800))))
				: etat === "resultat" || etat === "valide"
					? 100
					: 0
	const etapesServeur = new Map((resultat?.etapes ?? []).map((e) => [e.code, e]))
	// Après la réponse : l'envoi est fait si le serveur a répondu sur le fichier, les autres étapes si le serveur les a faites
	const faite = (code: string) => (code === "ENVOI" ? !!resultat && (resultat.ok || etapesServeur.size > 0 || !!resultat.fichierId) : etapesServeur.has(code))
	const premiereNonFaite = ETAPES.findIndex((e) => !faite(e.code))
	const enCours = etat === "envoi" || etat === "traitement"
	// Fichier à valider ouvert depuis la page : pas d'étapes à montrer
	const montrerEtapes = enCours || (etat === "resultat" && (etapesServeur.size > 0 || !resultat?.ok))
	const c = apercu?.Composition
	const t = apercu?.Total

	return (
		<Dialog open={open} onOpenChange={(o) => !enCours && onOpenChange(o)}>
			<DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto overflow-x-hidden">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<FileSpreadsheet className="h-5 w-5 text-primary" />
						Fichier du mois · HR PAID
					</DialogTitle>
					<DialogDescription>
						Classeur du mois avec les feuilles HR PAID et Vérification horaire, sans les colonnes calculées. CostPilot calcule les 12 rubriques,
						le coût de chaque employé, puis la Monthly Efficiency par centre de coûts.
					</DialogDescription>
				</DialogHeader>

				{etat === "choix" && (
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
						className={cn("flex flex-col items-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors", survol ? "border-primary bg-primary/5" : "border-border")}
					>
						<Upload className="h-7 w-7 text-muted-foreground" />
						<div className="text-sm">Glissez le classeur ici, ou</div>
						<div className="flex flex-wrap items-center justify-center gap-2">
							<Select value={choixMois} onValueChange={setChoixMois}>
								<SelectTrigger className="h-9 w-[190px] text-xs" aria-label="Mois du fichier">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{moisProposes.map((m) => (
										<SelectItem key={m.valeur} value={m.valeur} className="text-xs">
											{m.libelle}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Button size="sm" onClick={() => input.current?.click()}>
								<Upload className="mr-1.5 h-4 w-4" />
								Choisir le fichier
							</Button>
						</div>
						<p className="text-[11px] text-muted-foreground">.xlsx ou .xlsm · 60 Mo au plus · le fichier reste à valider après le calcul</p>
						<input ref={input} type="file" accept=".xlsx,.xlsm" className="hidden" onChange={(e) => importer(e.target.files?.[0])} />
					</div>
				)}

				{montrerEtapes && (
					<div className="flex flex-col gap-3 rounded-lg border p-4">
						<div className="flex items-center justify-between gap-3 text-sm">
							<span className="flex items-center gap-2 font-medium">
								{enCours ? (
									<Loader2 className="h-4 w-4 animate-spin text-primary" />
								) : resultat?.ok ? (
									<CheckCircle2 className="h-4 w-4 text-emerald-600" />
								) : (
									<XCircle className="h-4 w-4 text-rose-600" />
								)}
								{etat === "envoi"
									? `Envoi du fichier… ${envoi} %`
									: etat === "traitement"
										? `Fichier en cours d'importation et de calcul… ${Math.floor(ecoule / 1000)} s`
										: resultat?.ok
											? "Fichier importé et calculé"
											: "Fichier refusé"}
							</span>
							<span className="tabular-nums text-xs text-muted-foreground">{progression} %</span>
						</div>
						<Progress value={progression} className={cn("h-2", !enCours && !resultat?.ok && "[&>div]:bg-rose-500")} />
						<ol className="flex flex-col gap-1.5 text-sm">
							{ETAPES.map((e, i) => {
								const serveur = etapesServeur.get(e.code)
								const fait = etat === "resultat" ? faite(e.code) : i < etapeActive
								const actif = enCours && i === etapeActive
								const echec = etat === "resultat" && !resultat?.ok && i === premiereNonFaite
								return (
									<li key={e.code} className={cn("flex items-start gap-2 transition-opacity", !fait && !actif && !echec && "opacity-50")}>
										{echec ? (
											<XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
										) : fait ? (
											<CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
										) : actif ? (
											<Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" />
										) : (
											<Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
										)}
										<span className="min-w-0 flex-1">
											{e.libelle}
											{serveur?.detail && <span className="block text-[11px] text-muted-foreground">{serveur.detail}</span>}
										</span>
										{serveur && <span className="tabular-nums text-[11px] text-muted-foreground">{duree(serveur.dureeMs)}</span>}
									</li>
								)
							})}
						</ol>
						{etat === "resultat" && resultat && !resultat.ok && (
							<p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
								{resultat.message}
							</p>
						)}
					</div>
				)}

				{etat === "resultat" && resultat?.ok && !apercu && (
					<div className="flex items-center gap-2 text-sm text-muted-foreground">
						<Loader2 className="h-4 w-4 animate-spin" />
						Chargement de l&apos;aperçu…
					</div>
				)}

				{etat === "resultat" && resultat?.ok && apercu && (
					<div className="flex flex-col gap-3">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
							<span className="font-medium text-foreground">{nomMois(apercu.Annee, apercu.Mois)}</span>
							<span>{apercu.Fichier}</span>
							<span>
								importé le {fmtDateHeure(apercu.ImporteLe)}
								{apercu.ImportePar ? ` par ${apercu.ImportePar}` : ""}
							</span>
						</div>

						<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
							{[
								["Employés", fmtNombre(apercu.NbEmployes)],
								["Heures payées (PH)", fmtHeures(t?.PH)],
								["Heures std (WH)", fmtHeures(t?.WH)],
								["Eff. opérationnelle", fmtPct(enPct(t?.Efficience))],
								["Coût réel", fmtEuros(t?.CoutReel)],
								["Coût std MO", fmtEuros(t?.CoutStd)],
								["Eff. financière", fmtPct(enPct(t?.EfficienceFin))],
								["Écart total", fmtEuros(t?.EcartTotal)],
							].map(([l, v]) => (
								<div key={l} className="rounded-md border bg-muted/30 px-2.5 py-2">
									<div className="text-[11px] text-muted-foreground">{l}</div>
									<div className="text-sm font-semibold tabular-nums">{v}</div>
								</div>
							))}
						</div>

						{c && (
							<div className="rounded-md border px-3 py-2 text-xs">
								<div className="mb-1 font-semibold">Contrôle du coût (comparer au TOTAL du classeur)</div>
								<div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
									<Ligne l="sal + cot (12 rubriques)" v={`${fmtMAD(c.SalMAD)} + ${fmtMAD(c.CotMAD)}`} />
									<Ligne l={`= total coût MAD ÷ ${fmtDecimal(apercu.TauxMAD, 4)} (${SOURCES[apercu.SourceTaux ?? ""] ?? "taux"})`} v={fmtEuros(c.PaieEUR)} />
									<Ligne l={`+ transport (${SOURCES[apercu.SourceTransport ?? ""] ?? "absent"})`} v={fmtEuros(c.Transport)} />
									<Ligne l="+ provisions 5 jours" v={fmtEuros(c.Provision5J)} />
									<Ligne l="+ provisions congé" v={fmtEuros(c.ProvisionConge)} />
									<Ligne l="+ provisions prime Aïd" v={fmtEuros(c.ProvisionPrime)} />
									<Ligne l={`+ cantine (HN + HS) ÷ ${fmtDecimal(apercu.HeuresRepas)} × ${fmtDecimal(apercu.PrixRepasMAD)} MAD`} v={fmtEuros(c.Cantine)} />
									<Ligne l="= TOTAL (HR PAID)" v={fmtEuros(c.Total)} fort />
									<Ligne l="+ intérim" v={fmtEuros(c.Interim)} />
									<Ligne l="= coût réel du mois" v={fmtEuros(t?.CoutReel)} fort />
								</div>
							</div>
						)}

						{((apercu.Avertissements?.length ?? 0) > 0 || (apercu.HeuresNonAffectees ?? 0) > 0) && (
							<div className="flex flex-col gap-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
								<span className="flex items-center gap-1.5 font-semibold">
									<AlertTriangle className="h-3.5 w-3.5" />À vérifier avant de valider
								</span>
								{(apercu.HeuresNonAffectees ?? 0) > 0 && (
									<span>
										{fmtHeures(apercu.HeuresNonAffectees)} standards Syspro du mois ne sont affectées à aucun centre : ajoutez la règle dans le paramétrage.
									</span>
								)}
								{apercu.Avertissements?.map((a, i) => (
									<span key={i}>{a}</span>
								))}
							</div>
						)}

						<div className="flex flex-wrap items-center justify-end gap-2">
							<Button variant="ghost" size="sm" asChild>
								<a href={lienFichierEfficience(apercu.Id)}>
									<Download className="mr-1.5 h-4 w-4" />
									Fichier
								</a>
							</Button>
							<Button variant="outline" size="sm" onClick={abandonner} disabled={!!action}>
								{action === "abandonner" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
								Annuler l&apos;import
							</Button>
							<Button size="sm" onClick={valider} disabled={!!action}>
								{action === "valider" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-1.5 h-4 w-4" />}
								Valider {nomMois(apercu.Annee, apercu.Mois).toLowerCase()}
							</Button>
						</div>
					</div>
				)}

				{etat === "resultat" && !resultat?.ok && (
					<div className="flex justify-end">
						<Button size="sm" variant="outline" onClick={() => setEtat("choix")}>
							Choisir un autre fichier
						</Button>
					</div>
				)}

				{etat === "valide" && (
					<div className="flex flex-col items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
						<CheckCircle2 className="h-9 w-9 text-emerald-600" />
						<div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Mois validé : la synthèse mensuelle est à jour</div>
						<Button size="sm" onClick={() => onOpenChange(false)}>
							Voir la synthèse
						</Button>
					</div>
				)}
			</DialogContent>
		</Dialog>
	)
}

function Ligne({ l, v, fort }: { l: string; v: string; fort?: boolean }) {
	return (
		<div className={cn("flex items-baseline justify-between gap-3 py-0.5", fort && "font-semibold")}>
			<span className={cn(!fort && "text-muted-foreground")}>{l}</span>
			<span className="whitespace-nowrap tabular-nums">{v}</span>
		</div>
	)
}
