"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Download, Loader2, Plus, Save, Settings2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import type { CentreParametre, ParametrageEfficience as Parametrage, RegleEfficience, StatutFichier } from "./types"
import { CATEGORIES } from "./types"
import { lienFichierEfficience } from "./api"
import { ErreurCostPilot, getCostPilot, postCostPilot } from "../api"
import { fmtDateHeure, fmtDecimal, fmtEuros, fmtNombre, fmtTaux, nomMois } from "../format"

interface Props {
	open: boolean
	onOpenChange: (open: boolean) => void
	annee: number
	mois: number
	// Après une modification : la synthèse est recalculée
	onModifie: () => void
}

const STATUTS: Record<StatutFichier, { libelle: string; classe: string }> = {
	EN_COURS: { libelle: "En cours", classe: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
	A_VALIDER: { libelle: "À valider", classe: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
	VALIDE: { libelle: "Validé", classe: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
	REMPLACE: { libelle: "Remplacé depuis", classe: "bg-muted text-muted-foreground" },
	ABANDONNE: { libelle: "Annulé", classe: "bg-muted text-muted-foreground" },
	REFUSE: { libelle: "Refusé", classe: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
}

const nombre = (v: string) => {
	const t = v.trim().replace(/\s/g, "").replace(",", ".")
	if (t === "") return null
	const n = Number(t)
	return Number.isFinite(n) ? n : NaN
}

// Paramétrage de la Monthly Efficiency : saisies Finance du mois, rubriques de paie, centres et postes Syspro, fichiers
export function ParametrageEfficience({ open, onOpenChange, annee, mois, onModifie }: Props) {
	const [p, setP] = useState<Parametrage>()
	const [erreur, setErreur] = useState<string>()
	const [occupe, setOccupe] = useState<string>()

	const charger = useCallback(() => {
		getCostPilot<Parametrage>("Parametrage")
			.then((r) => {
				setP(r)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot ? e.message : "Paramétrage indisponible."))
	}, [])

	useEffect(() => {
		if (open) charger()
	}, [open, charger])

	// Enregistre puis recharge ; la synthèse de la page est recalculée par SQL
	const enregistrer = async (cle: string, action: string, corps: unknown, succes: string) => {
		setOccupe(cle)
		try {
			await postCostPilot(action, corps)
			toast.success(succes)
			charger()
			onModifie()
			return true
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Enregistrement impossible")
			return false
		} finally {
			setOccupe(undefined)
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto overflow-x-hidden">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Settings2 className="h-5 w-5 text-primary" />
						Paramétrage · Monthly Efficiency
					</DialogTitle>
					<DialogDescription>
						Valeurs utilisées par le calcul automatique à l&apos;import du fichier du mois. Une modification recalcule aussitôt les mois concernés.
					</DialogDescription>
				</DialogHeader>
				{erreur && <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{erreur}</p>}
				{!p && !erreur && (
					<div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
						<Loader2 className="h-4 w-4 animate-spin" />
						Chargement…
					</div>
				)}
				{p && (
					<Tabs defaultValue="mois">
						<TabsList className="flex h-auto flex-wrap justify-start">
							<TabsTrigger value="mois">Saisies du mois</TabsTrigger>
							<TabsTrigger value="rubriques">Rubriques de paie</TabsTrigger>
							<TabsTrigger value="centres">Centres et postes Syspro</TabsTrigger>
							<TabsTrigger value="fichiers">Fichiers importés</TabsTrigger>
						</TabsList>
						<TabsContent value="mois">
							<OngletMois p={p} annee={annee} mois={mois} occupe={occupe} enregistrer={enregistrer} />
						</TabsContent>
						<TabsContent value="rubriques">
							<OngletRubriques p={p} occupe={occupe} enregistrer={enregistrer} />
						</TabsContent>
						<TabsContent value="centres">
							<OngletCentres p={p} occupe={occupe} enregistrer={enregistrer} />
						</TabsContent>
						<TabsContent value="fichiers">
							<OngletFichiers p={p} />
						</TabsContent>
					</Tabs>
				)}
			</DialogContent>
		</Dialog>
	)
}

type Enregistrer = (cle: string, action: string, corps: unknown, succes: string) => Promise<boolean>

function Section({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-2 rounded-lg border p-3">
			<div>
				<h4 className="text-sm font-semibold">{titre}</h4>
				{aide && <p className="text-xs text-muted-foreground">{aide}</p>}
			</div>
			{children}
		</section>
	)
}

/* ---------------------------------------- Saisies du mois ---------------------------------------- */

function OngletMois({ p, annee, mois, occupe, enregistrer }: { p: Parametrage; annee: number; mois: number; occupe?: string; enregistrer: Enregistrer }) {
	const [choix, setChoix] = useState(`${annee}-${mois}`)
	const [a, m] = choix.split("-").map(Number)
	const saisie = p.Mois.find((x) => x.Annee === a && x.Mois === m)
	const [taux, setTaux] = useState("")
	const [transport, setTransport] = useState("")
	const valeur = (cle: string) => p.Parametres.find((x) => x.Cle === cle)?.Valeur ?? ""
	const [heuresRepas, setHeuresRepas] = useState(valeur("HEURES_REPAS"))
	const [prixRepas, setPrixRepas] = useState(valeur("PRIX_REPAS_MAD"))
	const [centreInterim, setCentreInterim] = useState(valeur("CENTRE_INTERIM"))

	useEffect(() => {
		setTaux(saisie?.TauxMAD != null ? String(saisie.TauxMAD).replace(".", ",") : "")
		setTransport(saisie?.Transport != null ? String(saisie.Transport).replace(".", ",") : "")
	}, [saisie?.TauxMAD, saisie?.Transport, choix])

	const moisProposes = Array.from({ length: 12 }, (_, i) => {
		const d = new Date(annee, mois - 1 - i + 1, 1)
		return { valeur: `${d.getFullYear()}-${d.getMonth() + 1}`, libelle: nomMois(d.getFullYear(), d.getMonth() + 1) }
	})

	const enregistrerMois = () => {
		const t = nombre(taux)
		const tr = nombre(transport)
		if (Number.isNaN(t) || Number.isNaN(tr)) {
			toast.error("Taux et transport : nombres attendus (ou vide)")
			return
		}
		enregistrer("mois", "MoisEfficience", { annee: a, mois: m, tauxMAD: t, transport: tr }, `Saisies de ${nomMois(a, m).toLowerCase()} enregistrées ; mois recalculé`)
	}

	return (
		<div className="flex flex-col gap-3 pt-2">
			<Section
				titre="Taux de change et transport du mois"
				aide="Prioritaires sur les valeurs lues dans le fichier (taux au-dessus de « total cout EURO », compte 6142-001-CC) et sur le taux Syspro. Vide : valeur du fichier."
			>
				<div className="flex flex-wrap items-end gap-3">
					<label className="flex flex-col gap-1 text-xs">
						Mois
						<Select value={choix} onValueChange={setChoix}>
							<SelectTrigger className="h-9 w-[180px] text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{moisProposes.map((x) => (
									<SelectItem key={x.valeur} value={x.valeur} className="text-xs">
										{x.libelle}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</label>
					<label className="flex flex-col gap-1 text-xs">
						Taux MAD pour 1 EUR
						<Input className="h-9 w-[150px]" value={taux} onChange={(e) => setTaux(e.target.value)} placeholder={p.TauxSyspro ? `Syspro ${fmtDecimal(p.TauxSyspro, 2)}` : "ex. 10,9791"} />
					</label>
					<label className="flex flex-col gap-1 text-xs">
						Transport du mois (EUR)
						<Input className="h-9 w-[170px]" value={transport} onChange={(e) => setTransport(e.target.value)} placeholder="ex. 74 182,42" />
					</label>
					<Button size="sm" onClick={enregistrerMois} disabled={occupe === "mois"}>
						{occupe === "mois" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
						Enregistrer
					</Button>
				</div>
				{saisie?.MajLe && (
					<p className="text-[11px] text-muted-foreground">
						Modifié le {fmtDateHeure(saisie.MajLe)}
						{saisie.MajPar ? ` par ${saisie.MajPar}` : ""}
					</p>
				)}
			</Section>

			<Section titre="Cantine et intérim" aide="Cantine = (heures normales + heures sup. demandées) ÷ heures par repas × prix du repas ÷ taux. Appliqué aux 12 derniers mois.">
				<div className="flex flex-wrap items-end gap-3">
					<label className="flex flex-col gap-1 text-xs">
						Heures par repas
						<Input className="h-9 w-[120px]" value={heuresRepas} onChange={(e) => setHeuresRepas(e.target.value)} />
					</label>
					<Button
						size="sm"
						variant="outline"
						disabled={occupe === "HEURES_REPAS"}
						onClick={() => enregistrer("HEURES_REPAS", "ParametreEfficience", { cle: "HEURES_REPAS", valeur: heuresRepas }, "Heures par repas enregistrées")}
					>
						<Save className="h-4 w-4" />
					</Button>
					<label className="flex flex-col gap-1 text-xs">
						Prix du repas (MAD)
						<Input className="h-9 w-[120px]" value={prixRepas} onChange={(e) => setPrixRepas(e.target.value)} />
					</label>
					<Button
						size="sm"
						variant="outline"
						disabled={occupe === "PRIX_REPAS_MAD"}
						onClick={() => enregistrer("PRIX_REPAS_MAD", "ParametreEfficience", { cle: "PRIX_REPAS_MAD", valeur: prixRepas }, "Prix du repas enregistré")}
					>
						<Save className="h-4 w-4" />
					</Button>
					<label className="flex flex-col gap-1 text-xs">
						Centre de l&apos;intérim sans centre de coûts
						<Select value={centreInterim} onValueChange={setCentreInterim}>
							<SelectTrigger className="h-9 w-[230px] text-xs">
								<SelectValue placeholder="Choisir" />
							</SelectTrigger>
							<SelectContent>
								{p.Centres.map((c) => (
									<SelectItem key={c.Centre} value={c.Centre} className="text-xs">
										{c.Centre}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</label>
					<Button
						size="sm"
						variant="outline"
						disabled={occupe === "CENTRE_INTERIM"}
						onClick={() => enregistrer("CENTRE_INTERIM", "ParametreEfficience", { cle: "CENTRE_INTERIM", valeur: centreInterim }, "Centre de l'intérim enregistré")}
					>
						<Save className="h-4 w-4" />
					</Button>
				</div>
			</Section>
		</div>
	)
}

/* ---------------------------------------- Rubriques ---------------------------------------- */

function OngletRubriques({ p, occupe, enregistrer }: { p: Parametrage; occupe?: string; enregistrer: Enregistrer }) {
	const [titre, setTitre] = useState("")
	const [categorie, setCategorie] = useState("SALAIRE_HORAIRE")
	const [filtre, setFiltre] = useState("")
	const lignes = p.Rubriques.filter((r) => r.Titre.toLowerCase().includes(filtre.trim().toLowerCase()))
	const libelle = (code: string) => CATEGORIES.find((c) => c.code === code)?.libelle ?? code

	return (
		<div className="flex flex-col gap-3 pt-2">
			<Section
				titre="Rubriques de la feuille Vérification horaire"
				aide="Chaque titre de colonne de la Vérification horaire est rangé dans une des 12 colonnes de HR PAID (sal : 8 premières, cot : 4 dernières). Une rubrique inconnue est signalée à l'import et n'est pas comptée. S'applique au prochain import."
			>
				<div className="flex flex-wrap items-end gap-2">
					<label className="flex flex-col gap-1 text-xs">
						Titre de la colonne (comme dans le fichier)
						<Input className="h-9 w-[240px]" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="ex. prime nuit" />
					</label>
					<label className="flex flex-col gap-1 text-xs">
						Colonne HR PAID
						<Select value={categorie} onValueChange={setCategorie}>
							<SelectTrigger className="h-9 w-[210px] text-xs">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{CATEGORIES.map((c) => (
									<SelectItem key={c.code} value={c.code} className="text-xs">
										{c.libelle} {c.famille === "sal" ? "· sal" : c.famille === "cot" ? "· cot" : ""}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</label>
					<Button
						size="sm"
						disabled={!titre.trim() || occupe === "rubrique"}
						onClick={async () => {
							if (await enregistrer("rubrique", "Rubrique", { titre: titre.trim(), categorie }, `Rubrique « ${titre.trim()} » enregistrée`)) setTitre("")
						}}
					>
						<Plus className="mr-1.5 h-4 w-4" />
						Ajouter
					</Button>
					<Input className="ml-auto h-9 w-[200px]" value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Rechercher…" />
				</div>
				<div className="max-h-[420px] overflow-y-auto rounded-md border">
					<table className="w-full text-xs">
						<thead className="sticky top-0 bg-muted/80 backdrop-blur">
							<tr>
								<th className="px-2 py-1.5 text-left font-semibold">Titre de la rubrique</th>
								<th className="px-2 py-1.5 text-left font-semibold">Colonne HR PAID</th>
								<th className="px-2 py-1.5 text-left font-semibold">Modifié</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{lignes.map((r) => (
								<tr key={r.Titre} className="border-t">
									<td className="px-2 py-1">{r.Titre}</td>
									<td className="px-2 py-1">
										<Select
											value={r.Categorie}
											onValueChange={(v) => enregistrer(`r-${r.Titre}`, "Rubrique", { titre: r.Titre, categorie: v }, `« ${r.Titre} » → ${libelle(v)}`)}
										>
											<SelectTrigger className="h-7 w-[200px] text-xs">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{CATEGORIES.map((c) => (
													<SelectItem key={c.code} value={c.code} className="text-xs">
														{c.libelle}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</td>
									<td className="px-2 py-1 text-muted-foreground">{r.MajPar ? `${fmtDateHeure(r.MajLe)} · ${r.MajPar}` : "—"}</td>
									<td className="px-2 py-1 text-right">
										<Button
											variant="ghost"
											size="icon"
											className="h-7 w-7"
											aria-label={`Supprimer ${r.Titre}`}
											disabled={occupe === `r-${r.Titre}`}
											onClick={() => enregistrer(`r-${r.Titre}`, "Rubrique", { titre: r.Titre, categorie: null }, `Rubrique « ${r.Titre} » supprimée`)}
										>
											<Trash2 className="h-3.5 w-3.5" />
										</Button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Section>
		</div>
	)
}

/* ---------------------------------------- Centres et postes ---------------------------------------- */

function OngletCentres({ p, occupe, enregistrer }: { p: Parametrage; occupe?: string; enregistrer: Enregistrer }) {
	const [nouveau, setNouveau] = useState("")
	const [groupeNouveau, setGroupeNouveau] = useState("PRODUCTION")
	const groupes = p.Groupes.filter((g) => g.Code !== "AUTRE")
	const parGroupe = useMemo(() => groupes.map((g) => ({ ...g, centres: p.Centres.filter((c) => c.Groupe === g.Code) })), [groupes, p.Centres])

	return (
		<div className="flex flex-col gap-3 pt-2">
			<p className="text-xs text-muted-foreground">
				Le nom du centre doit être celui de la colonne « Centre de coûts » de HR PAID. Ses heures standards (WH) sont celles des postes Syspro de ses
				règles (motif : WC01* = tous les postes WC01…, classes de produit pour séparer les postes PCKG) ; le taux standard est celui du poste du taux.
			</p>
			<div className="flex flex-wrap items-end gap-2 rounded-lg border p-3">
				<label className="flex flex-col gap-1 text-xs">
					Nouveau centre de coûts
					<Input className="h-9 w-[240px]" value={nouveau} onChange={(e) => setNouveau(e.target.value)} placeholder="ex. Work Cells Foaming" />
				</label>
				<label className="flex flex-col gap-1 text-xs">
					Activité
					<Select value={groupeNouveau} onValueChange={setGroupeNouveau}>
						<SelectTrigger className="h-9 w-[190px] text-xs">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{groupes.map((g) => (
								<SelectItem key={g.Code} value={g.Code} className="text-xs">
									{g.Libelle}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</label>
				<Button
					size="sm"
					disabled={!nouveau.trim() || occupe === "centre"}
					onClick={async () => {
						if (await enregistrer("centre", "Centre", { centre: nouveau.trim(), groupe: groupeNouveau }, `Centre « ${nouveau.trim()} » ajouté`)) setNouveau("")
					}}
				>
					<Plus className="mr-1.5 h-4 w-4" />
					Ajouter
				</Button>
			</div>
			{parGroupe.map((g) => (
				<Section key={g.Code} titre={g.Libelle}>
					<div className="flex flex-col divide-y rounded-md border">
						{g.centres.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">Aucun centre.</p>}
						{g.centres.map((c) => (
							<CentreLigne key={c.Centre} c={c} p={p} occupe={occupe} enregistrer={enregistrer} />
						))}
					</div>
				</Section>
			))}
		</div>
	)
}

function CentreLigne({ c, p, occupe, enregistrer }: { c: CentreParametre; p: Parametrage; occupe?: string; enregistrer: Enregistrer }) {
	const [ajout, setAjout] = useState({ workCentre: "", classes: "", posteTaux: "" })
	const autres = p.Centres.filter((x) => x.Centre !== c.Centre)
	const majCentre = (champs: Partial<{ groupe: string; efficienceAvec: string | null }>) =>
		enregistrer(`c-${c.Centre}`, "Centre", { centre: c.Centre, groupe: c.Groupe, ordre: c.Ordre, efficienceAvec: c.EfficienceAvec, ...champs }, `Centre « ${c.Centre} » enregistré`)

	return (
		<div className="flex flex-col gap-2 px-3 py-2.5">
			<div className="flex flex-wrap items-center gap-2">
				<span className="min-w-[200px] flex-1 text-sm font-medium">{c.Centre}</span>
				<Select value={c.Groupe} onValueChange={(v) => majCentre({ groupe: v })}>
					<SelectTrigger className="h-7 w-[170px] text-xs" aria-label="Activité">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{p.Groupes.filter((g) => g.Code !== "AUTRE").map((g) => (
							<SelectItem key={g.Code} value={g.Code} className="text-xs">
								{g.Libelle}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select value={c.EfficienceAvec ?? "-"} onValueChange={(v) => majCentre({ efficienceAvec: v === "-" ? null : v })}>
					<SelectTrigger className="h-7 w-[230px] text-xs" aria-label="Efficience comptée avec">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="-" className="text-xs">
							Efficience propre
						</SelectItem>
						{autres.map((x) => (
							<SelectItem key={x.Centre} value={x.Centre} className="text-xs">
								Heures comptées dans {x.Centre}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Button
					variant="ghost"
					size="icon"
					className="h-7 w-7"
					aria-label={`Supprimer ${c.Centre}`}
					disabled={occupe === `c-${c.Centre}`}
					onClick={() => {
						if (window.confirm(`Supprimer le centre « ${c.Centre} » et ses règles ? Ses employés passeront dans « Centres non paramétrés ».`))
							enregistrer(`c-${c.Centre}`, "Centre", { centre: c.Centre, groupe: null }, `Centre « ${c.Centre} » supprimé`)
					}}
				>
					<Trash2 className="h-3.5 w-3.5" />
				</Button>
			</div>
			<table className="w-full text-xs">
				<thead className="text-muted-foreground">
					<tr>
						<th className="py-1 pr-2 text-left font-medium">Postes Syspro (motif)</th>
						<th className="py-1 pr-2 text-left font-medium">Classes de produit</th>
						<th className="py-1 pr-2 text-left font-medium">Poste du taux</th>
						<th className="py-1 pr-2 text-right font-medium">Taux std</th>
						<th className="py-1 pr-2 text-right font-medium">Var over rate</th>
						<th />
					</tr>
				</thead>
				<tbody>
					{c.Regles.map((r) => (
						<RegleLigne key={r.Id} r={r} centre={c.Centre} occupe={occupe} enregistrer={enregistrer} />
					))}
					<tr>
						<td className="py-1 pr-2">
							<Input className="h-7 text-xs" value={ajout.workCentre} onChange={(e) => setAjout({ ...ajout, workCentre: e.target.value })} placeholder="ex. FIP* (vide : taux seul)" />
						</td>
						<td className="py-1 pr-2">
							<Input className="h-7 text-xs" value={ajout.classes} onChange={(e) => setAjout({ ...ajout, classes: e.target.value })} placeholder="ex. AUTO,BOOT (vide : toutes)" />
						</td>
						<td className="py-1 pr-2">
							<Input className="h-7 text-xs" value={ajout.posteTaux} onChange={(e) => setAjout({ ...ajout, posteTaux: e.target.value })} placeholder="ex. FIP" />
						</td>
						<td colSpan={2} />
						<td className="py-1 text-right">
							<Button
								size="sm"
								variant="outline"
								className="h-7"
								disabled={!ajout.posteTaux.trim() || occupe === `n-${c.Centre}`}
								onClick={async () => {
									const ok = await enregistrer(
										`n-${c.Centre}`,
										"Regle",
										{ centre: c.Centre, workCentre: ajout.workCentre || null, classes: ajout.classes || null, posteTaux: ajout.posteTaux },
										"Règle ajoutée ; mois recalculés"
									)
									if (ok) setAjout({ workCentre: "", classes: "", posteTaux: "" })
								}}
							>
								<Plus className="h-3.5 w-3.5" />
							</Button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	)
}

function RegleLigne({ r, centre, occupe, enregistrer }: { r: RegleEfficience; centre: string; occupe?: string; enregistrer: Enregistrer }) {
	return (
		<tr className="border-t">
			<td className="py-1 pr-2 font-mono">{r.WorkCentre ? r.WorkCentre.replace(/%/g, "*") : <span className="font-sans text-muted-foreground">taux seul</span>}</td>
			<td className="py-1 pr-2 font-mono">{r.Classes ?? <span className="font-sans text-muted-foreground">toutes</span>}</td>
			<td className="py-1 pr-2">
				<span className="font-mono">{r.PosteTaux}</span>
				{r.Description && <span className="ml-1 text-muted-foreground">{r.Description}</span>}
			</td>
			<td className={cn("py-1 pr-2 text-right tabular-nums", r.TauxStd == null && "text-rose-600")}>{r.TauxStd == null ? "absent de Syspro" : fmtTaux(r.TauxStd)}</td>
			<td className="py-1 pr-2 text-right tabular-nums">{fmtTaux(r.TauxFraisVar)}</td>
			<td className="py-1 text-right">
				<Button
					variant="ghost"
					size="icon"
					className="h-7 w-7"
					aria-label="Supprimer la règle"
					disabled={occupe === `g-${r.Id}`}
					onClick={() => enregistrer(`g-${r.Id}`, "Regle", { id: r.Id, centre, supprimer: true }, "Règle supprimée ; mois recalculés")}
				>
					<Trash2 className="h-3.5 w-3.5" />
				</Button>
			</td>
		</tr>
	)
}

/* ---------------------------------------- Fichiers ---------------------------------------- */

function OngletFichiers({ p }: { p: Parametrage }) {
	return (
		<div className="pt-2">
			<div className="max-h-[480px] overflow-y-auto rounded-md border">
				<table className="w-full text-xs">
					<thead className="sticky top-0 bg-muted/80 backdrop-blur">
						<tr>
							<th className="px-2 py-1.5 text-left font-semibold">Mois</th>
							<th className="px-2 py-1.5 text-left font-semibold">Fichier</th>
							<th className="px-2 py-1.5 text-left font-semibold">Statut</th>
							<th className="px-2 py-1.5 text-left font-semibold">Importé</th>
							<th className="px-2 py-1.5 text-right font-semibold">Employés</th>
							<th className="px-2 py-1.5 text-right font-semibold">TOTAL</th>
							<th className="px-2 py-1.5 text-right font-semibold">Taux</th>
							<th />
						</tr>
					</thead>
					<tbody>
						{p.Fichiers.length === 0 && (
							<tr>
								<td colSpan={8} className="px-2 py-4 text-center text-muted-foreground">
									Aucun fichier importé.
								</td>
							</tr>
						)}
						{p.Fichiers.map((f) => (
							<tr key={f.Id} className="border-t align-top">
								<td className="px-2 py-1.5 whitespace-nowrap">{f.Annee && f.Mois ? nomMois(f.Annee, f.Mois) : "—"}</td>
								<td className="px-2 py-1.5">
									<span className="break-all">{f.Fichier}</span>
									{f.Message && <span className="block text-[11px] text-muted-foreground">{f.Message}</span>}
								</td>
								<td className="px-2 py-1.5">
									<span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", STATUTS[f.Statut]?.classe)}>{STATUTS[f.Statut]?.libelle ?? f.Statut}</span>
									{f.ValideLe && <span className="block text-[11px] text-muted-foreground">validé {fmtDateHeure(f.ValideLe)}{f.ValidePar ? ` · ${f.ValidePar}` : ""}</span>}
								</td>
								<td className="px-2 py-1.5 whitespace-nowrap text-muted-foreground">
									{fmtDateHeure(f.ImporteLe)}
									{f.ImportePar && <span className="block">{f.ImportePar}</span>}
								</td>
								<td className="px-2 py-1.5 text-right tabular-nums">{fmtNombre(f.NbEmployes)}</td>
								<td className="px-2 py-1.5 text-right tabular-nums">{fmtEuros(f.TotalEUR)}</td>
								<td className="px-2 py-1.5 text-right tabular-nums">{fmtDecimal(f.TauxMAD, 4)}</td>
								<td className="px-2 py-1.5 text-right">
									{f.Taille ? (
										<Button variant="ghost" size="icon" className="h-7 w-7" asChild>
											<a href={lienFichierEfficience(f.Id)} aria-label={`Télécharger ${f.Fichier}`}>
												<Download className="h-3.5 w-3.5" />
											</a>
										</Button>
									) : null}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	)
}
