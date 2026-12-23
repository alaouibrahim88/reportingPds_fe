"use client"

import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { cn } from "@/lib/utils"
import type { PointEvolution } from "./types"
import { fmtEcart, fmtEuros, fmtPct, moisAbrege, nomMois } from "../format"
import { enPct, fmtK, fmtPoints, fmtVariation } from "./format"
import { evolutionAvecOptiprod } from "./efficienceOptiprod"

interface Props {
	points: PointEvolution[]
	// Efficience usine OPTIPROD par mois (clé « annee-mois », en %) : remplace l'efficience opérationnelle de chaque mois
	usineParMois: Record<string, number | null>
	annee: number
	mois: number
	seuilVert: number
}

const BLEU = "#1d4ed8"
const CYAN = "#0e7490"
const GRIS = "#cbd5e1"
const AMBRE = "#f59e0b"

const moyenne = (valeurs: (number | null | undefined)[]) => {
	const v = valeurs.filter((x): x is number => typeof x === "number" && Number.isFinite(x))
	return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined
}

// Une tuile : valeur du mois, variation contre le mois précédent et contre la moyenne des mois précédents
function Variation({
	titre,
	valeur,
	vsPrecedent,
	vsMoyenne,
	favorableSiHausse,
	format,
}: {
	titre: string
	valeur: string
	vsPrecedent?: number
	vsMoyenne?: number
	favorableSiHausse: boolean
	format: (v?: number) => string
}) {
	const ton = (v?: number) =>
		v === undefined || v === 0 ? "text-muted-foreground" : v > 0 === favorableSiHausse ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
	const fleche = (v?: number) => (v === undefined || v === 0 ? "" : v > 0 ? "▲ " : "▼ ")
	return (
		<div className="flex flex-col gap-1 rounded-lg border bg-background p-3">
			<span className="text-xs text-muted-foreground">{titre}</span>
			<span className="text-xl font-semibold tabular-nums">{valeur}</span>
			<div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums">
				<span className={ton(vsPrecedent)}>
					{fleche(vsPrecedent)}
					{format(vsPrecedent)} <span className="text-muted-foreground">vs mois préc.</span>
				</span>
				<span className={ton(vsMoyenne)}>
					{fleche(vsMoyenne)}
					{format(vsMoyenne)} <span className="text-muted-foreground">vs moyenne</span>
				</span>
			</div>
		</div>
	)
}

function Carte({ titre, sousTitre, children }: { titre: string; sousTitre: string; children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-1 rounded-lg border bg-background p-3">
			<span className="text-sm font-semibold">{titre}</span>
			<span className="text-[11px] text-muted-foreground">{sousTitre}</span>
			<div className="mt-1 h-[220px]">{children}</div>
		</div>
	)
}

const axe = { fontSize: 11, fill: "hsl(var(--muted-foreground))" }

// Évolution des mois validés (le mois affiché et les 3 précédents)
// Valeurs de test pour les mois précédents sans fichier validé : tirées du mois affiché, remplacées dès que le vrai mois est validé
const FACTEURS: [number, number, number][] = [
	[0.95, 0.94, 1.03],
	[0.97, 0.97, 1.01],
	[0.99, 1.02, 0.98],
]
function avecMoisDeTest(points: PointEvolution[], annee: number, mois: number) {
	const courant = points.find((p) => p.Annee === annee && p.Mois === mois)
	if (!courant) return { points, exemples: new Set<number>() }
	const exemples = new Set<number>()
	const complets = [...points]
	for (let i = 3; i >= 1; i--) {
		const d = new Date(annee, mois - 1 - i, 1)
		const a = d.getFullYear()
		const m = d.getMonth() + 1
		if (complets.some((p) => p.Annee === a && p.Mois === m)) continue
		const [fEff, fFin, fCout] = FACTEURS[3 - i]
		const coutReel = (courant.CoutReel ?? 0) * fCout
		const coutStd = (courant.CoutStd ?? 0) * fCout * fFin
		const ecartTaux = (courant.EcartTaux ?? 0) * fCout
		const ecartTotal = coutReel - coutStd - ((courant.CoutReel ?? 0) - (courant.CoutStd ?? 0) - (courant.EcartTotal ?? 0)) * fCout
		complets.push({
			...courant,
			Annee: a,
			Mois: m,
			PH: (courant.PH ?? 0) * fCout,
			WH: (courant.WH ?? 0) * fCout * fEff,
			Efficience: courant.Efficience === null ? null : courant.Efficience * fEff,
			EfficienceFin: courant.EfficienceFin === null ? null : courant.EfficienceFin * fFin,
			CoutReel: coutReel,
			CoutStd: coutStd,
			EcartTaux: ecartTaux,
			EcartTemps: ecartTotal - ecartTaux,
			EcartTotal: ecartTotal,
		})
		exemples.add(a * 12 + m)
	}
	complets.sort((x, y) => x.Annee * 12 + x.Mois - (y.Annee * 12 + y.Mois))
	return { points: complets, exemples }
}

export function EvolutionEfficience({ points: reels, usineParMois, annee, mois, seuilVert }: Props) {
	const avecTest = avecMoisDeTest(reels, annee, mois)
	const exemples = avecTest.exemples
	const points = evolutionAvecOptiprod(avecTest.points, usineParMois)
	const courant = points.find((p) => p.Annee === annee && p.Mois === mois)
	const precedents = points.filter((p) => p.Annee * 12 + p.Mois < annee * 12 + mois)
	const precedent = precedents[precedents.length - 1]

	if (!courant || precedents.length === 0) {
		return (
			<section className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-sm sm:p-4">
				<h3 className="text-[15px] font-semibold">Évolution : les 3 derniers mois et {nomMois(annee, mois).toLowerCase()}</h3>
				<p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
					L&apos;évolution s&apos;affiche dès qu&apos;un mois précédent est aussi importé et validé.
				</p>
			</section>
		)
	}

	const donnees = points.map((p) => ({
		nom: moisAbrege(p.Annee, p.Mois) + (exemples.has(p.Annee * 12 + p.Mois) ? "*" : ""),
		courant: p.Annee === annee && p.Mois === mois,
		efficience: enPct(p.Efficience),
		efficienceFin: enPct(p.EfficienceFin),
		coutReel: p.CoutReel ?? undefined,
		coutStd: p.CoutStd ?? undefined,
		ecartTaux: p.EcartTaux ?? undefined,
		ecartTemps: p.EcartTemps ?? undefined,
		ecartTotal: p.EcartTotal ?? undefined,
	}))

	const diff = (a?: number | null, b?: number | null) => (typeof a === "number" && typeof b === "number" ? a - b : undefined)
	const rel = (a?: number | null, b?: number | null) => (typeof a === "number" && typeof b === "number" && b !== 0 ? ((a - b) / Math.abs(b)) * 100 : undefined)
	const moyEff = moyenne(precedents.map((p) => p.Efficience))
	const moyEffFin = moyenne(precedents.map((p) => p.EfficienceFin))
	const moyCout = moyenne(precedents.map((p) => p.CoutReel))
	const moyEcart = moyenne(precedents.map((p) => p.EcartTotal))

	return (
		<section className="flex flex-col gap-3 rounded-lg border bg-card p-3 shadow-sm sm:p-4">
			<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
				<h3 className="text-[15px] font-semibold">Évolution : les {precedents.length} derniers mois et {nomMois(annee, mois).toLowerCase()}</h3>
				<span className="text-xs text-muted-foreground">Le mois affiché est surligné</span>
			</div>
			{exemples.size > 0 && (
				<p className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
					Mois marqués * : valeurs de test (aucun fichier validé pour ces mois). Elles sont remplacées automatiquement dès que le fichier du mois est importé et
					validé.
				</p>
			)}

			<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
				<Variation
					titre="Efficience opérationnelle"
					valeur={fmtPct(enPct(courant.Efficience))}
					vsPrecedent={diff(enPct(courant.Efficience), enPct(precedent?.Efficience))}
					vsMoyenne={diff(enPct(courant.Efficience), enPct(moyEff))}
					favorableSiHausse
					format={fmtPoints}
				/>
				<Variation
					titre="Efficience financière"
					valeur={fmtPct(enPct(courant.EfficienceFin))}
					vsPrecedent={diff(enPct(courant.EfficienceFin), enPct(precedent?.EfficienceFin))}
					vsMoyenne={diff(enPct(courant.EfficienceFin), enPct(moyEffFin))}
					favorableSiHausse
					format={fmtPoints}
				/>
				<Variation
					titre="Coût réel"
					valeur={fmtEuros(courant.CoutReel)}
					vsPrecedent={rel(courant.CoutReel, precedent?.CoutReel)}
					vsMoyenne={rel(courant.CoutReel, moyCout)}
					favorableSiHausse={false}
					format={fmtVariation}
				/>
				<Variation
					titre="Écart total"
					valeur={fmtEcart(courant.EcartTotal)}
					vsPrecedent={diff(courant.EcartTotal, precedent?.EcartTotal)}
					vsMoyenne={diff(courant.EcartTotal, moyEcart)}
					favorableSiHausse={false}
					format={(v) => fmtEcart(v)}
				/>
			</div>

			<div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
				<Carte titre="Efficience opérationnelle et financière" sousTitre={`% · objectif ${seuilVert} %`}>
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={donnees} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
							<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
							<XAxis dataKey="nom" tick={axe} tickLine={false} axisLine={false} />
							<YAxis tick={axe} tickLine={false} axisLine={false} domain={[0, (max: number) => Math.max(100, Math.ceil(max / 10) * 10)]} unit="%" />
							<ReferenceLine y={seuilVert} stroke="#10b981" strokeDasharray="4 4" label={{ value: `objectif ${seuilVert} %`, position: "insideTopRight", fontSize: 10, fill: "#047857" }} />
							<Tooltip formatter={(v: number) => fmtPct(v)} />
							<Legend iconType="plainline" wrapperStyle={{ fontSize: 11 }} />
							<Line type="monotone" dataKey="efficience" name="Opérationnelle" stroke={CYAN} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
							<Line type="monotone" dataKey="efficienceFin" name="Financière" stroke={BLEU} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
						</LineChart>
					</ResponsiveContainer>
				</Carte>

				<Carte titre="Coût réel face au coût standard" sousTitre="€ par mois">
					<ResponsiveContainer width="100%" height="100%">
						<BarChart data={donnees} margin={{ top: 10, right: 8, left: -4, bottom: 0 }} barGap={2}>
							<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
							<XAxis dataKey="nom" tick={axe} tickLine={false} axisLine={false} />
							<YAxis tick={axe} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtK(v)} width={60} />
							<Tooltip formatter={(v: number) => fmtEuros(v)} />
							<Legend wrapperStyle={{ fontSize: 11 }} />
							<Bar dataKey="coutReel" name="Coût réel" radius={[3, 3, 0, 0]} fill={BLEU}>
								{donnees.map((d, i) => (
									<Cell key={i} fill={d.courant ? BLEU : "#93a5d8"} />
								))}
							</Bar>
							<Bar dataKey="coutStd" name="Coût standard" radius={[3, 3, 0, 0]} fill={CYAN}>
								{donnees.map((d, i) => (
									<Cell key={i} fill={d.courant ? CYAN : GRIS} />
								))}
							</Bar>
						</BarChart>
					</ResponsiveContainer>
				</Carte>

				<Carte titre="Écart total : taux et temps" sousTitre="€ · positif = défavorable">
					<ResponsiveContainer width="100%" height="100%">
						<ComposedChart data={donnees} margin={{ top: 10, right: 8, left: -4, bottom: 0 }} stackOffset="sign">
							<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
							<XAxis dataKey="nom" tick={axe} tickLine={false} axisLine={false} />
							<YAxis tick={axe} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtK(v)} width={60} />
							<ReferenceLine y={0} stroke="hsl(var(--border))" />
							<Tooltip formatter={(v: number) => fmtEcart(v)} />
							<Legend wrapperStyle={{ fontSize: 11 }} />
							<Bar dataKey="ecartTaux" name="Écart sur taux" stackId="e" fill={BLEU} />
							<Bar dataKey="ecartTemps" name="Écart sur temps" stackId="e" fill={AMBRE} radius={[3, 3, 0, 0]} />
							<Line type="monotone" dataKey="ecartTotal" name="Écart total" stroke="#0f172a" strokeWidth={2} dot={{ r: 3 }} />
						</ComposedChart>
					</ResponsiveContainer>
				</Carte>
			</div>
			<p className={cn("text-[11px] text-muted-foreground")}>
				Les mois précédents viennent des fichiers validés dans CostPilot ; un mois non importé n&apos;apparaît pas.
			</p>
		</section>
	)
}
