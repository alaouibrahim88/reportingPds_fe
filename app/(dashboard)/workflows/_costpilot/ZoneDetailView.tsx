"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Boxes, ChevronLeft, ChevronRight, Factory, Loader2, Search, Users, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { ZoneDetail } from "./types"
import { ErreurCostPilot, getCostPilot } from "./api"
import { fmtDecimal, fmtEuros, fmtHeures, fmtNombre, fmtPct, fmtTaux, nomMois } from "./format"
import { PeriodBar } from "./PeriodBar"
import { KpiCards } from "./KpiCards"
import { CostTrendChart } from "./CostTrendChart"
import { Cellules, EnTetesIndicateurs } from "./ZonesTable"
import { useMoisCostPilot } from "./useMoisCostPilot"

const PAR_PAGE = 15

const SOURCES: Record<string, { libelle: string; classe: string }> = {
	PAIE: { libelle: "Paie du mois", classe: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
	PAIE_PRECEDENTE: { libelle: "Paie précédente", classe: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
	MOYENNE: { libelle: "Hors paie : taux moyen", classe: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
}

function Carte({ icone: Icone, titre, sousTitre, children, accent = "bg-primary/10 text-primary" }: {
	icone: typeof Factory
	titre: string
	sousTitre?: string
	children: React.ReactNode
	accent?: string
}) {
	return (
		<div className="rounded-lg border border-border bg-card p-2 shadow-sm sm:p-3">
			<div className="mb-2 flex items-center gap-2.5">
				<div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", accent)}>
					<Icone className="h-4 w-4" />
				</div>
				<div className="min-w-0">
					<h3 className="text-sm font-semibold text-foreground">{titre}</h3>
					{sousTitre && <p className="text-xs text-muted-foreground">{sousTitre}</p>}
				</div>
			</div>
			{children}
		</div>
	)
}

// Détail d'une zone : indicateurs, tendance, postes Syspro et leurs cellules, opérateurs, articles produits
export function ZoneDetailView({ code }: { code: string }) {
	const { annee, mois, choisir } = useMoisCostPilot()
	const [zone, setZone] = useState<ZoneDetail>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()
	const [recherche, setRecherche] = useState("")
	const [page, setPage] = useState(0)

	useEffect(() => {
		setChargement(true)
		getCostPilot<ZoneDetail>("Zone", { annee, mois, zone: code })
			.then((z) => {
				setZone(z)
				setErreur(undefined)
			})
			.catch((e) => setErreur(e instanceof ErreurCostPilot && e.status === 404 ? "Zone inconnue." : e instanceof Error ? e.message : "Indisponible"))
			.finally(() => setChargement(false))
	}, [annee, mois, code])

	useEffect(() => setPage(0), [recherche, annee, mois])

	const operateurs = useMemo(() => {
		const q = recherche.trim().toLowerCase()
		return (zone?.Operateurs ?? []).filter(
			(o) =>
				!q ||
				o.Matricule.toLowerCase().includes(q) ||
				(o.Nom ?? "").toLowerCase().includes(q) ||
				(o.Cellules ?? "").toLowerCase().includes(q)
		)
	}, [zone, recherche])
	const pages = Math.max(1, Math.ceil(operateurs.length / PAR_PAGE))
	const vert = zone?.SeuilVert ?? 90
	const orange = zone?.SeuilOrange ?? 85
	const z = zone?.Annee === annee && zone?.Mois === mois ? zone : undefined
	const paieAbsente = z ? !z.PaieMois : false

	return (
		<div className="min-h-screen">
			<div className="mx-auto flex max-w-[2000px] flex-col gap-2 p-2 sm:gap-3 sm:p-3">
				<div className="rounded-lg border border-border bg-card p-3 shadow-sm sm:px-4 sm:py-3">
					<div className="flex flex-wrap items-center gap-3">
						<Button variant="outline" size="icon" className="h-9 w-9" asChild>
							<Link href={`/workflows?vue=detail&annee=${annee}&mois=${mois}`} aria-label="Retour à CostPilot">
								<ArrowLeft className="h-4 w-4" />
							</Link>
						</Button>
						<div className="min-w-0 flex-1">
							<h2 className="text-sm font-semibold sm:text-base">{zone?.Libelle ?? code}</h2>
							<p className="text-xs text-muted-foreground">
								{zone?.ActiviteLibelle ?? "Zone"} · {nomMois(annee, mois)}
								{z?.PaieMois && (z.PaieMois !== mois || z.PaieAnnee !== annee) && ` · coûts réels avec la paie de ${nomMois(z.PaieAnnee!, z.PaieMois).toLowerCase()}`}
							</p>
						</div>
						{chargement && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
					</div>
					<PeriodBar annee={annee} mois={mois} onChange={choisir} className="mt-2" />
					{erreur && <p className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{erreur}</p>}
					<div className="mt-3">
						<KpiCards valeurs={z?.Totaux} seuilVert={vert} seuilOrange={orange} sansPaie={paieAbsente} />
					</div>
					<div className="mt-3">
						<CostTrendChart data={z?.Tendance ?? []} seuilVert={vert} seuilOrange={orange} annee={annee} mois={mois} hauteur="h-[240px]" />
					</div>
				</div>

				<Carte icone={Wrench} titre="Postes Syspro" sousTitre="Heures standards par poste ; les cellules de primes rattachées à chaque poste (Paramètres)">
					<div className="overflow-x-auto rounded-md border">
						<table className="w-full min-w-[1100px] text-xs tabular-nums">
							<thead className="bg-muted/70 text-muted-foreground">
								<tr>
									<th className="px-2 py-2 text-left font-medium">Poste · cellules</th>
									<EnTetesIndicateurs />
								</tr>
							</thead>
							<tbody>
								{(z?.Postes ?? []).map((p) => (
									<tr key={p.WorkCentre || "general"} className="border-t hover:bg-muted/30">
										<td className="max-w-[320px] px-2 py-2 text-left">
											<div className="font-medium text-foreground">
												{p.WorkCentre || "Sans poste"}
												{p.Cellule && p.Cellule !== p.WorkCentre && <span className="ml-1.5 font-normal text-muted-foreground">{p.Cellule}</span>}
											</div>
											{p.CellulesPrimes && <div className="truncate text-[11px] text-muted-foreground" title={p.CellulesPrimes}>{p.CellulesPrimes}</div>}
										</td>
										<Cellules v={p} seuilVert={vert} seuilOrange={orange} />
									</tr>
								))}
								{z && z.Postes.length === 0 && (
									<tr>
										<td colSpan={13} className="p-4 text-center text-muted-foreground">
											Aucune donnée pour ce mois.
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				</Carte>

				<div className="grid grid-cols-1 gap-2 sm:gap-3 xl:grid-cols-5">
					<div className="xl:col-span-3">
						<Carte
							icone={Users}
							titre="Opérateurs"
							sousTitre="Heures travaillées (primes) × taux réel de la paie (coût total / heures payées)"
							accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15"
						>
							<div className="mb-2 flex items-center gap-2">
								<div className="relative flex-1">
									<Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
									<Input
										value={recherche}
										onChange={(e) => setRecherche(e.target.value)}
										placeholder="Matricule, nom ou cellule…"
										className="h-8 pl-8 text-sm"
									/>
								</div>
								<span className="text-xs text-muted-foreground">{fmtNombre(operateurs.length)} opérateurs</span>
							</div>
							<div className="overflow-x-auto rounded-md border">
								<table className="w-full min-w-[720px] text-xs tabular-nums">
									<thead className="bg-muted/70 text-muted-foreground">
										<tr>
											<th className="px-2 py-2 text-left font-medium">Matricule</th>
											<th className="px-2 py-2 text-left font-medium">Nom</th>
											<th className="px-2 py-2 text-left font-medium">Cellules</th>
											<th className="px-2 py-2 text-right font-medium">Heures</th>
											<th className="px-2 py-2 text-right font-medium">TR</th>
											<th className="px-2 py-2 text-right font-medium">Coût réel</th>
											<th className="px-2 py-2 text-right font-medium" title="Efficience moyenne des primes">Eff. primes</th>
											<th className="px-2 py-2 text-left font-medium">Taux</th>
										</tr>
									</thead>
									<tbody>
										{operateurs.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE).map((o) => {
											const source = o.SourceTaux ? SOURCES[o.SourceTaux] : undefined
											return (
												<tr key={o.Matricule} className="border-t hover:bg-muted/30">
													<td className="px-2 py-1.5 font-medium">{o.Matricule}</td>
													<td className="max-w-[160px] truncate px-2 py-1.5">{o.Nom}</td>
													<td className="max-w-[200px] truncate px-2 py-1.5 text-muted-foreground" title={o.Cellules}>
														{o.Cellules}
													</td>
													<td className="px-2 py-1.5 text-right">{fmtHeures(o.Heures)}</td>
													<td className="px-2 py-1.5 text-right" title={o.TauxReelMAD ? `${fmtDecimal(o.TauxReelMAD)} MAD/h` : undefined}>
														{fmtTaux(o.TauxReel)}
													</td>
													<td className="px-2 py-1.5 text-right">{fmtEuros(o.CoutReel)}</td>
													<td className="px-2 py-1.5 text-right">{fmtPct(o.EfficiencePrimes)}</td>
													<td className="px-2 py-1.5">
														{source ? (
															<span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", source.classe)}>{source.libelle}</span>
														) : (
															<span className="text-muted-foreground">Pas de paie</span>
														)}
													</td>
												</tr>
											)
										})}
										{z && operateurs.length === 0 && (
											<tr>
												<td colSpan={8} className="p-4 text-center text-muted-foreground">
													Aucun opérateur.
												</td>
											</tr>
										)}
									</tbody>
								</table>
							</div>
							{pages > 1 && (
								<div className="mt-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
									<span>
										Page {page + 1} / {pages}
									</span>
									<Button variant="outline" size="icon" className="h-7 w-7" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Page précédente">
										<ChevronLeft className="h-3.5 w-3.5" />
									</Button>
									<Button variant="outline" size="icon" className="h-7 w-7" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Page suivante">
										<ChevronRight className="h-3.5 w-3.5" />
									</Button>
								</div>
							)}
						</Carte>
					</div>

					<div className="xl:col-span-2">
						<Carte
							icone={Boxes}
							titre="Articles produits (Syspro)"
							sousTitre="60 premiers par heures standards ; coût standard unitaire de l'article"
							accent="bg-violet-100 text-violet-600 dark:bg-violet-500/15"
						>
							<div className="max-h-[560px] overflow-auto rounded-md border">
								<table className="w-full min-w-[520px] text-xs tabular-nums">
									<thead className="sticky top-0 bg-muted/90 text-muted-foreground">
										<tr>
											<th className="px-2 py-2 text-left font-medium">Article</th>
											<th className="px-2 py-2 text-right font-medium">Pièces</th>
											<th className="px-2 py-2 text-right font-medium">HS</th>
											<th className="px-2 py-2 text-right font-medium">Min/pièce</th>
											<th className="px-2 py-2 text-right font-medium">Coût std</th>
										</tr>
									</thead>
									<tbody>
										{(z?.Articles ?? []).map((a) => (
											<tr key={a.StockCode} className="border-t hover:bg-muted/30">
												<td className="max-w-[220px] px-2 py-1.5">
													<div className="font-medium">{a.StockCode}</div>
													<div className="truncate text-[11px] text-muted-foreground" title={a.Description}>
														{a.Description}
													</div>
												</td>
												<td className="px-2 py-1.5 text-right">{fmtNombre(a.Quantite)}</td>
												<td className="px-2 py-1.5 text-right">{fmtHeures(a.HS)}</td>
												<td className="px-2 py-1.5 text-right">{fmtDecimal(a.MinutesParPiece)}</td>
												<td className="px-2 py-1.5 text-right" title="Coût standard unitaire Syspro">
													{a.CoutStandard !== undefined ? `${fmtDecimal(a.CoutStandard)} €` : "—"}
												</td>
											</tr>
										))}
										{z && z.Articles.length === 0 && (
											<tr>
												<td colSpan={5} className="p-4 text-center text-muted-foreground">
													Aucune production déclarée.
												</td>
											</tr>
										)}
									</tbody>
								</table>
							</div>
						</Carte>
					</div>
				</div>
			</div>
		</div>
	)
}
