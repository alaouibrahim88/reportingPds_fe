"use client"

import { Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { MoisIndicateurs } from "./types"
import { TON_COULEUR, fmtEcart, fmtEuros, fmtHeures, fmtPct, moisAbrege, tonEfficience } from "./format"

interface CostTrendChartProps {
	data: MoisIndicateurs[]
	seuilVert?: number
	seuilOrange?: number
	annee: number
	mois: number
	hauteur?: string
}

interface Point {
	nom: string
	courant: boolean
	standard?: number
	reel?: number
	efficience?: number
	source: MoisIndicateurs
}

function Infobulle({ active, payload, seuilVert, seuilOrange }: { active?: boolean; payload?: { payload: Point }[]; seuilVert: number; seuilOrange: number }) {
	if (!active || !payload?.length) return null
	const p = payload[0].payload.source
	const ton = tonEfficience(p.Efficience, seuilVert, seuilOrange)
	return (
		<div className="min-w-[210px] rounded-lg border border-muted bg-card p-3 text-xs shadow-lg">
			<p className="mb-2 font-medium text-foreground">{payload[0].payload.nom}</p>
			<div className="space-y-1 tabular-nums">
				<Ligne libelle="Efficience" valeur={fmtPct(p.Efficience)} couleur={TON_COULEUR[ton]} />
				<Ligne libelle="Heures std / réelles" valeur={`${fmtHeures(p.HS)} / ${fmtHeures(p.HR)}`} />
				<Ligne libelle="Coût standard (HS×TS)" valeur={fmtEuros(p.CoutStd)} couleur="#3b82f6" />
				<Ligne libelle="Coût réel (HR×TR)" valeur={fmtEuros(p.CoutReel)} couleur="#8b5cf6" />
				<Ligne libelle="Écart total" valeur={fmtEcart(p.EcartTotal)} />
			</div>
		</div>
	)
}

function Ligne({ libelle, valeur, couleur }: { libelle: string; valeur: string; couleur?: string }) {
	return (
		<div className="flex items-center justify-between gap-4">
			<span className="flex items-center gap-1.5 text-muted-foreground">
				{couleur && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: couleur }} />}
				{libelle}
			</span>
			<span className="font-medium text-foreground">{valeur}</span>
		</div>
	)
}

// 12 derniers mois : coût standard et coût réel (barres), efficience (courbe) et seuils du management visuel
export function CostTrendChart({ data, seuilVert = 90, seuilOrange = 85, annee, mois, hauteur = "h-[260px] sm:h-[300px]" }: CostTrendChartProps) {
	const points: Point[] = data.map((m) => ({
		nom: moisAbrege(m.Annee, m.Mois),
		courant: m.Annee === annee && m.Mois === mois,
		standard: m.CoutStd,
		reel: m.CoutReel,
		efficience: m.Efficience,
		source: m,
	}))
	const vide = points.every((p) => p.standard === undefined && p.efficience === undefined)

	if (vide) {
		return (
			<div className={`flex items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground ${hauteur}`}>
				Aucune donnée sur les 12 derniers mois : lancez une synchronisation.
			</div>
		)
	}

	return (
		<div className={hauteur}>
			<ResponsiveContainer width="100%" height="100%">
				<ComposedChart data={points} margin={{ top: 10, right: 4, left: 4, bottom: 0 }} barGap={2}>
					<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
					<XAxis dataKey="nom" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
					<YAxis
						yAxisId="euros"
						tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
						tickLine={false}
						axisLine={false}
						width={56}
						tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)} k€` : `${v} €`)}
					/>
					<YAxis
						yAxisId="pct"
						orientation="right"
						tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
						tickLine={false}
						axisLine={false}
						width={40}
						domain={[0, (max: number) => Math.max(120, Math.ceil((max + 5) / 10) * 10)]}
						tickFormatter={(v: number) => `${v} %`}
					/>
					<Tooltip content={<Infobulle seuilVert={seuilVert} seuilOrange={seuilOrange} />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
					<Legend
						verticalAlign="top"
						height={28}
						iconType="circle"
						iconSize={8}
						wrapperStyle={{ fontSize: 11 }}
						formatter={(value: string) => <span className="text-muted-foreground">{value}</span>}
					/>
					<ReferenceLine yAxisId="pct" y={seuilVert} stroke={TON_COULEUR.vert} strokeDasharray="4 4" strokeOpacity={0.7} />
					<ReferenceLine yAxisId="pct" y={seuilOrange} stroke={TON_COULEUR.orange} strokeDasharray="4 4" strokeOpacity={0.7} />
					<Bar yAxisId="euros" dataKey="standard" name="Coût standard (HS×TS)" fill="#3b82f6" radius={[3, 3, 0, 0]} barSize={14} />
					<Bar yAxisId="euros" dataKey="reel" name="Coût réel (HR×TR)" fill="#8b5cf6" radius={[3, 3, 0, 0]} barSize={14} />
					<Line
						yAxisId="pct"
						type="monotone"
						dataKey="efficience"
						name="Efficience (%)"
						stroke="#0f172a"
						strokeWidth={2}
						connectNulls
						dot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => {
							const { cx, cy, payload, index } = props
							if (cx === undefined || cy === undefined || payload?.efficience === undefined) return <g key={index} />
							const couleur = TON_COULEUR[tonEfficience(payload.efficience, seuilVert, seuilOrange)]
							return (
								<circle
									key={index}
									cx={cx}
									cy={cy}
									r={payload.courant ? 6 : 4}
									fill={couleur}
									stroke="hsl(var(--background))"
									strokeWidth={2}
								/>
							)
						}}
						className="[&_path]:stroke-slate-800 dark:[&_path]:stroke-slate-200"
					/>
				</ComposedChart>
			</ResponsiveContainer>
		</div>
	)
}
