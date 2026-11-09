"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2, Search, Settings2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { Parametres } from "./types"
import { getCostPilot, postCostPilot } from "./api"
import { fmtDateHeure, fmtDecimal, fmtHeures, nomMois } from "./format"

interface ParametresDialogProps {
	open: boolean
	onOpenChange: (open: boolean) => void
	// Paramètre ou correspondance enregistré : les mois sont recalculés, recharger le tableau de bord
	onModifie: () => void
}

const NUMERIQUES = new Set(["SEUIL_VERT", "SEUIL_ORANGE", "HEURES_PAR_JOUR", "TAUX_MAD_EUR"])

// Seuils du management visuel, heures par jour, taux MAD ; poste Syspro de chaque cellule ; journal des synchronisations
export function ParametresDialog({ open, onOpenChange, onModifie }: ParametresDialogProps) {
	const [data, setData] = useState<Parametres>()
	const [valeurs, setValeurs] = useState<Record<string, string>>({})
	const [enCours, setEnCours] = useState<string | null>(null)
	const [recherche, setRecherche] = useState("")
	const [zone, setZone] = useState("toutes")

	const charger = useCallback(() => {
		getCostPilot<Parametres>("Parametres")
			.then((d) => {
				setData(d)
				setValeurs(Object.fromEntries(d.Parametres.map((p) => [p.Cle, p.Valeur ?? ""])))
			})
			.catch((e) => toast.error(e instanceof Error ? e.message : "Paramètres indisponibles"))
	}, [])

	useEffect(() => {
		if (open) charger()
	}, [open, charger])

	const enregistrer = async (cle: string) => {
		setEnCours(cle)
		try {
			await postCostPilot("Parametre", { cle, valeur: valeurs[cle] })
			toast.success("Paramètre enregistré")
			charger()
			onModifie()
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Enregistrement impossible")
		} finally {
			setEnCours(null)
		}
	}

	const changerPoste = async (region: string, cellule: string, workCentre: string) => {
		setEnCours(`${region}|${cellule}`)
		try {
			await postCostPilot("Correspondance", { region, cellule, workCentre })
			toast.success(`${cellule} → ${workCentre} ; les 12 derniers mois sont recalculés`)
			charger()
			onModifie()
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Enregistrement impossible")
		} finally {
			setEnCours(null)
		}
	}

	const correspondances = useMemo(() => {
		const q = recherche.trim().toLowerCase()
		return (data?.Correspondances ?? []).filter(
			(c) =>
				(zone === "toutes" || c.ZoneCode === zone) &&
				(!q || c.CellulePrimes.toLowerCase().includes(q) || (c.WorkCentre ?? "").toLowerCase().includes(q))
		)
	}, [data, recherche, zone])

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto overflow-x-hidden">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Settings2 className="h-5 w-5 text-primary" />
						Paramètres CostPilot
					</DialogTitle>
					<DialogDescription>
						Les changements s&apos;appliquent aux 12 derniers mois, recalculés aussitôt.
					</DialogDescription>
				</DialogHeader>

				{!data ? (
					<div className="flex justify-center py-10">
						<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
					</div>
				) : (
					<>
						<section className="grid gap-2 sm:grid-cols-2">
							{data.Parametres.map((p) => (
								<div key={p.Cle} className="rounded-md border p-2.5">
									<label htmlFor={p.Cle} className="text-xs font-medium">
										{p.Libelle}
									</label>
									<div className="mt-1.5 flex gap-2">
										<Input
											id={p.Cle}
											value={valeurs[p.Cle] ?? ""}
											inputMode={NUMERIQUES.has(p.Cle) ? "decimal" : undefined}
											placeholder={p.Cle === "TAUX_MAD_EUR" && data.TauxSyspro ? `Syspro : ${fmtDecimal(data.TauxSyspro, 2)}` : undefined}
											onChange={(e) => setValeurs((v) => ({ ...v, [p.Cle]: e.target.value }))}
											className="h-8 text-sm"
										/>
										<Button
											size="sm"
											className="h-8"
											disabled={enCours !== null || (valeurs[p.Cle] ?? "") === (p.Valeur ?? "")}
											onClick={() => enregistrer(p.Cle)}
										>
											{enCours === p.Cle ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
										</Button>
									</div>
									<p className="mt-1 text-[11px] text-muted-foreground">
										{p.MajPar ? `Modifié par ${p.MajPar} le ${fmtDateHeure(p.MajLe)}` : `Depuis le ${fmtDateHeure(p.MajLe)}`}
										{p.Cle === "TAUX_MAD_EUR" && data.TauxSyspro && ` · Syspro : 1 € = ${fmtDecimal(data.TauxSyspro, 4)} MAD`}
									</p>
								</div>
							))}
						</section>

						<section>
							<h4 className="text-sm font-semibold">Cellules et postes Syspro</h4>
							<p className="mb-2 text-xs text-muted-foreground">
								Les heures d&apos;une cellule de primes vont au poste Syspro choisi (rapprochement automatique par le nom, sinon
								poste général de la zone). Heures de {data.DernierMois ? nomMois(data.DernierMoisAnnee!, data.DernierMois).toLowerCase() : "—"}.
							</p>
							<div className="mb-2 flex flex-wrap gap-2">
								<div className="relative min-w-[200px] flex-1">
									<Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
									<Input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Cellule ou poste…" className="h-8 pl-8 text-sm" />
								</div>
								<Select value={zone} onValueChange={setZone}>
									<SelectTrigger className="h-8 w-[180px] text-xs">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="toutes" className="text-xs">
											Toutes les zones
										</SelectItem>
										{data.Zones.map((z) => (
											<SelectItem key={z.Code} value={z.Code} className="text-xs">
												{z.Libelle}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="max-h-80 overflow-auto rounded-md border">
								<table className="w-full text-xs">
									<thead className="sticky top-0 bg-muted/80 text-muted-foreground">
										<tr>
											<th className="px-2 py-1.5 text-left font-medium">Zone</th>
											<th className="px-2 py-1.5 text-left font-medium">Cellule (primes)</th>
											<th className="px-2 py-1.5 text-right font-medium">Heures</th>
											<th className="px-2 py-1.5 text-left font-medium">Poste Syspro</th>
										</tr>
									</thead>
									<tbody>
										{correspondances.map((c) => {
											const cle = `${c.Region}|${c.CellulePrimes}`
											const postes = data.Postes.filter((p) => p.ZoneCode === c.ZoneCode)
											return (
												<tr key={cle} className="border-t">
													<td className="px-2 py-1 text-muted-foreground">
														{data.Zones.find((z) => z.Code === c.ZoneCode)?.Libelle ?? "Non classée"}
													</td>
													<td className="px-2 py-1 font-medium">{c.CellulePrimes}</td>
													<td className="px-2 py-1 text-right tabular-nums text-muted-foreground">{fmtHeures(c.HeuresDernierMois)}</td>
													<td className="px-2 py-1">
														<div className="flex items-center gap-1.5">
															<Select
																value={c.WorkCentre ?? ""}
																onValueChange={(wc) => changerPoste(c.Region, c.CellulePrimes, wc)}
																disabled={enCours !== null || postes.length === 0}
															>
																<SelectTrigger className="h-7 w-[220px] text-xs">
																	<SelectValue placeholder="—" />
																</SelectTrigger>
																<SelectContent>
																	{postes.map((p) => (
																		<SelectItem key={p.WorkCentre} value={p.WorkCentre} className="text-xs">
																			{p.WorkCentre}
																			{p.Cellule && !p.WorkCentre.includes("_") ? ` · ${p.Cellule}` : ""}
																		</SelectItem>
																	))}
																</SelectContent>
															</Select>
															{enCours === cle ? (
																<Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
															) : (
																<span
																	className={cn(
																		"rounded px-1 text-[10px]",
																		c.Manuel ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" : "bg-muted text-muted-foreground"
																	)}
																	title={c.Manuel ? `Choisi par ${c.MajPar ?? "?"} le ${fmtDateHeure(c.MajLe)}` : "Rapprochement automatique"}
																>
																	{c.Manuel ? "manuel" : "auto"}
																</span>
															)}
														</div>
													</td>
												</tr>
											)
										})}
									</tbody>
								</table>
							</div>
						</section>

						<section>
							<h4 className="mb-2 text-sm font-semibold">Dernières synchronisations</h4>
							<ul className="max-h-48 divide-y overflow-y-auto rounded-md border text-xs">
								{data.Journal.map((j, i) => (
									<li key={i} className="flex gap-2 px-2 py-1.5">
										<span
											className={cn(
												"shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium",
												j.Statut === "OK" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
											)}
										>
											{j.Etape}
										</span>
										<span className="shrink-0 text-muted-foreground">{fmtDateHeure(j.Le)}</span>
										<span className="min-w-0 flex-1 truncate" title={j.Message}>
											{j.Message}
										</span>
										{j.Par && <span className="shrink-0 text-muted-foreground">{j.Par}</span>}
									</li>
								))}
							</ul>
						</section>
					</>
				)}
			</DialogContent>
		</Dialog>
	)
}
