"use client"

import { useState } from "react"
import Link from "next/link"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import type { GroupeEfficience, LigneEfficience } from "./types"
import { tonOptiprod } from "./efficienceOptiprod"
import { TON_PASTILLE, VIDE, fmtEcart, fmtEcartPct, fmtEuros, fmtHeures, fmtPct, fmtTaux, tonEcart, tonEfficience } from "../format"
import { basePH, enPct, pctEcart, zoneDuCentre } from "./format"

interface Props {
	groupes: GroupeEfficience[]
	total?: LigneEfficience | null
	annee: number
	mois: number
	seuilVert: number
	seuilOrange: number
}

const COLONNES = ["18%", "9%", "8%", "7%", "10%", "9%", "7%", "8%", "8%", "10%", "6%"]
const ENTETES: [string, string][] = [
	["Centre de coût", "+ pour détailler"],
	["Heures payées", ""],
	["Heures std", ""],
	["Eff. opé.", ""],
	["Coût réel", ""],
	["Coût std MO", ""],
	["Eff. fin.", ""],
	["Écart taux", ""],
	["Écart temps", ""],
	["Écart total", ""],
	["", ""],
]

function Colonnes() {
	return (
		<colgroup>
			{COLONNES.map((w, i) => (
				<col key={i} style={{ width: w }} />
			))}
		</colgroup>
	)
}

function Eff({ v, seuilVert, seuilOrange, signe }: { v?: number | null; seuilVert: number; seuilOrange: number; signe?: string | null }) {
	const p = enPct(v)
	if (p === undefined) return <span className="text-[11px] text-muted-foreground">{VIDE}</span>
	const ton = tonOptiprod(signe) ?? tonEfficience(p, seuilVert, seuilOrange)
	return <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TON_PASTILLE[ton])}>{fmtPct(p)}</span>
}

function Ecart({ v, base }: { v?: number | null; base?: number }) {
	if (v === null || v === undefined) return <span className="text-[11px] text-muted-foreground">{VIDE}</span>
	return (
		<span className={tonEcart(v)}>
			{fmtEcart(v)}
			{base !== undefined && <span className="block text-[11px] font-normal text-muted-foreground">{fmtEcartPct(pctEcart(v, base))}</span>}
		</span>
	)
}

function Cellules({ l, seuilVert, seuilOrange }: { l: LigneEfficience; seuilVert: number; seuilOrange: number }) {
	const base = basePH(l)
	return (
		<>
			<td>{fmtHeures(l.PH)}</td>
			<td>{fmtHeures(l.WH)}</td>
			<td>
				{l.SourceEfficience === "EN_COURS" ? (
					<span className="whitespace-nowrap text-[11px] font-medium text-muted-foreground">0 % · en cours</span>
				) : (
					<Eff v={l.Efficience} seuilVert={seuilVert} seuilOrange={seuilOrange} signe={l.SigneOptiprod} />
				)}
				{l.ProjetOptiprod && <span className="block whitespace-nowrap text-[10px] text-muted-foreground">OPTIPROD · {l.ProjetOptiprod}</span>}
				{l.EfficienceAvec && <span className="block text-[10px] text-muted-foreground">dans {l.EfficienceAvec}</span>}
			</td>
			<td>{fmtEuros(l.CoutReel)}</td>
			<td>{fmtEuros(l.CoutStd)}</td>
			<td>
				<Eff v={l.EfficienceFin} seuilVert={seuilVert} seuilOrange={seuilOrange} />
			</td>
			<td>
				<Ecart v={l.EcartTaux} base={base} />
			</td>
			<td>
				<Ecart v={l.EcartTemps} base={base} />
			</td>
			<td>
				<Ecart v={l.EcartTotal} base={l.CoutStd ?? undefined} />
			</td>
		</>
	)
}

function LigneBase({ libelle, valeur, resultat }: { libelle: string; valeur: string; resultat?: boolean }) {
	return (
		<div className={cn("flex items-baseline justify-between gap-2 py-0.5", resultat && "mt-1 border-t border-blue-100 pt-1 font-semibold text-foreground dark:border-blue-500/20")}>
			<span className={cn(!resultat && "text-muted-foreground")}>{libelle}</span>
			<span className="whitespace-nowrap tabular-nums">{valeur}</span>
		</div>
	)
}

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
	return (
		<div className="flex flex-col rounded-md border bg-card px-2.5 py-2 text-xs">
			<span className="mb-1 text-[11px] font-semibold tracking-wide text-blue-700 dark:text-blue-300">{titre}</span>
			{children}
		</div>
	)
}

// Base de calcul d'un total : heures, coût réel, standard Syspro, écarts
function BaseCalcul({ l, titre }: { l: LigneEfficience; titre: string }) {
	const phTaux = basePH(l)
	return (
		<div className="flex flex-col gap-2 border-t bg-slate-50 px-3 py-2.5 dark:bg-slate-900/40">
			<span className="text-xs font-semibold">Base de calcul · {titre}</span>
			<div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
				<Bloc titre="HEURES">
					<LigneBase libelle="Heures normales (HN)" valeur={fmtHeures(l.HN)} />
					<LigneBase libelle="+ heures sup. (HS)" valeur={fmtHeures(l.HS)} />
					<LigneBase libelle="= heures payées (PH)" valeur={fmtHeures(l.PH)} resultat />
					<LigneBase libelle="Heures std produites (WH)" valeur={fmtHeures(l.WH)} />
					<LigneBase
						libelle={l.SourceEfficience ? `Eff. opé. · OPTIPROD ${l.ProjetOptiprod ?? ""}` : "Eff. opé. = WH ÷ PH"}
						valeur={l.SourceEfficience === "EN_COURS" ? "0 % · en cours" : fmtPct(enPct(l.Efficience))}
						resultat
					/>
				</Bloc>
				<Bloc titre="COÛT RÉEL">
					<LigneBase libelle="Paie (HR PAID)" valeur={fmtEuros(l.CoutPaie)} />
					<LigneBase libelle="+ intérim" valeur={fmtEuros(l.Interim)} />
					<LigneBase libelle="= coût réel" valeur={fmtEuros(l.CoutReel)} resultat />
					<LigneBase libelle="Coût horaire = coût ÷ PH" valeur={fmtTaux(l.CoutHoraire)} />
				</Bloc>
				<Bloc titre="STANDARD SYSPRO">
					<LigneBase libelle="Taux std (run time rate)" valeur={fmtTaux(l.TauxStd)} />
					<LigneBase libelle="Coût std MO = WH × taux" valeur={fmtEuros(l.CoutStd)} resultat />
					<LigneBase libelle="OH = WH × var over rate" valeur={fmtEuros(l.CoutOH)} />
					<LigneBase libelle="Eff. fin. = std ÷ réel" valeur={fmtPct(enPct(l.EfficienceFin))} resultat />
				</Bloc>
				<Bloc titre="ÉCARTS (SUR LA PAIE)">
					<LigneBase libelle="PH × taux std" valeur={fmtEuros(phTaux)} />
					<LigneBase libelle="Taux = paie − PH × taux" valeur={fmtEcart(l.EcartTaux)} />
					<LigneBase libelle="Temps = (PH − WH) × taux" valeur={fmtEcart(l.EcartTemps)} />
					<LigneBase libelle="Total = taux + temps" valeur={fmtEcart(l.EcartTotal)} resultat />
				</Bloc>
			</div>
		</div>
	)
}

function Groupe({
	titre,
	sousTitre,
	totaux,
	centres,
	usine,
	annee,
	mois,
	seuilVert,
	seuilOrange,
}: {
	titre: string
	sousTitre: string
	totaux: LigneEfficience
	centres?: LigneEfficience[]
	usine?: boolean
	annee: number
	mois: number
	seuilVert: number
	seuilOrange: number
}) {
	const [ouvert, setOuvert] = useState(false)
	return (
		<div className="overflow-hidden rounded-lg border bg-card">
			<table className="w-full table-fixed border-separate border-spacing-0 text-[13px] [&_td]:px-2.5 [&_td]:py-2.5 [&_td]:text-right [&_td]:align-middle [&_td]:tabular-nums">
				<Colonnes />
				<tbody>
					<tr
						className={cn("cursor-pointer font-semibold hover:bg-blue-50/60 dark:hover:bg-blue-500/10", usine && "bg-blue-50/70 dark:bg-blue-500/10")}
						onClick={() => setOuvert((o) => !o)}
						aria-expanded={ouvert}
					>
						<th scope="row" className="px-2.5 py-2.5 text-left font-semibold">
							<span className="flex items-center gap-2.5">
								<span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
									{ouvert ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
								</span>
								<span className="min-w-0">
									{titre}
									<span className="block truncate text-[11px] font-normal text-muted-foreground">{sousTitre}</span>
								</span>
							</span>
						</th>
						<Cellules l={totaux} seuilVert={seuilVert} seuilOrange={seuilOrange} />
						<td />
					</tr>
				</tbody>
			</table>
			{ouvert && <BaseCalcul l={totaux} titre={titre} />}
			{ouvert && centres && centres.length > 0 && (
				<table className="w-full table-fixed border-separate border-spacing-0 text-[12.5px] [&_td]:border-t [&_td]:px-2.5 [&_td]:py-2 [&_td]:text-right [&_td]:align-top [&_td]:tabular-nums">
					<Colonnes />
					<tbody>
						{centres.map((c) => {
							const zone = zoneDuCentre(c.Centre)
							return (
								<tr key={c.Centre} className="hover:bg-muted/40">
									<th scope="row" className="border-t py-2 pl-[42px] pr-2.5 text-left font-medium">
										{c.Centre}
										<span className="block truncate text-[11px] font-normal text-muted-foreground">
											{c.Postes ? `Syspro ${c.Postes}` : "sans poste Syspro"} · {c.NbEmployes ?? 0} employés
										</span>
									</th>
									<Cellules l={c} seuilVert={seuilVert} seuilOrange={seuilOrange} />
									<td className="!text-left">
										<Link
											href={zone ? `/workflows/details/${zone}?annee=${annee}&mois=${mois}` : `/workflows/details/HEADREST?annee=${annee}&mois=${mois}`}
											className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300"
										>
											Détail ›
										</Link>
									</td>
								</tr>
							)
						})}
					</tbody>
				</table>
			)}
		</div>
	)
}

// Monthly Efficiency Report : une ligne par activité au départ ; + ouvre la base de calcul et les centres de coût
export function RapportCentres({ groupes, total, annee, mois, seuilVert, seuilOrange }: Props) {
	const actifs = groupes.filter((g) => (g.Totaux?.PH ?? 0) > 0 || (g.Totaux?.WH ?? 0) > 0 || (g.Totaux?.CoutReel ?? 0) !== 0)
	const vides = groupes.filter((g) => !actifs.includes(g))

	return (
		<section className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-sm sm:p-4">
			<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
				<h3 className="text-[15px] font-semibold">Monthly Efficiency Report</h3>
				<span className="text-xs text-muted-foreground">
					Cliquez sur + pour afficher la base de calcul et les centres de coût · le détail par zone et par opérateur est en page 2
				</span>
			</div>
			<div className="overflow-x-auto">
				<div className="flex min-w-[1120px] flex-col gap-1.5">
					<table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-lg border text-[11px]">
						<Colonnes />
						<thead>
							<tr className="bg-muted/50">
								{ENTETES.map(([t, s], i) => (
									<th key={i} scope="col" className={cn("px-2.5 py-2 font-semibold text-foreground/80", i === 0 || i === 10 ? "text-left" : "text-right")}>
										{t}
										{s && <span className="block font-normal text-muted-foreground">{s}</span>}
									</th>
								))}
							</tr>
						</thead>
					</table>

					{actifs.map((g) => (
						<Groupe
							key={g.Code}
							titre={g.Libelle}
							sousTitre={`${g.Centres.length} centres de coût`}
							totaux={g.Totaux}
							centres={g.Centres}
							annee={annee}
							mois={mois}
							seuilVert={seuilVert}
							seuilOrange={seuilOrange}
						/>
					))}

					{vides.length > 0 && (
						<div className="overflow-hidden rounded-lg border bg-muted/30">
							<table className="w-full table-fixed text-[13px]">
								<Colonnes />
								<tbody>
									{vides.map((g) => (
										<tr key={g.Code}>
											<th scope="row" className="px-2.5 py-2 text-left font-semibold text-muted-foreground">
												{g.Libelle}
												<span className="block text-[11px] font-normal">aucune heure ce mois</span>
											</th>
											{Array.from({ length: 9 }, (_, i) => (
												<td key={i} className="px-2.5 py-2 text-right text-[11px] text-muted-foreground">
													{VIDE}
												</td>
											))}
											<td />
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}

					{total && (
						<Groupe
							titre="Total usine"
							sousTitre={actifs.map((g) => g.Libelle).join(" + ")}
							totaux={total}
							usine
							annee={annee}
							mois={mois}
							seuilVert={seuilVert}
							seuilOrange={seuilOrange}
						/>
					)}
				</div>
			</div>
			<p className="text-xs text-muted-foreground">
				Vert ≥ {seuilVert} % · orange ≥ {seuilOrange} % · rouge en dessous · écart positif = défavorable (D), négatif = favorable (F) · écarts
				calculés sur la paie, hors intérim, comme le classeur Monthly Efficiency
			</p>
		</section>
	)
}
