"use client"

import { Fragment, Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import type { Indicateurs, Tableau, Volume } from "@/app/(dashboard)/workflows/_costpilot/types"
import { getCostPilot } from "@/app/(dashboard)/workflows/_costpilot/api"
import {
	fmtDate,
	fmtDateHeure,
	fmtDecimal,
	fmtEcart,
	fmtEcartPct,
	fmtEuros,
	fmtHeures,
	fmtNombre,
	fmtPct,
	fmtTaux,
	moisAbrege,
	nomMois,
	tonEfficience,
} from "@/app/(dashboard)/workflows/_costpilot/format"

// Rapport CostPilot du mois à imprimer ou enregistrer en PDF (A4 paysage), hors du menu de Vizora
const COULEUR: Record<string, string> = { vert: "#dcfce7", orange: "#fef3c7", rouge: "#fee2e2", neutre: "transparent" }

function Ligne({ libelle, v, vert, orange, gras }: { libelle: React.ReactNode; v: Indicateurs & Volume; vert: number; orange: number; gras?: boolean }) {
	return (
		<tr className={gras ? "font-semibold" : undefined}>
			<td className="text-left">{libelle}</td>
			<td>{fmtHeures(v.HS)}</td>
			<td>{fmtHeures(v.HR)}</td>
			<td style={{ backgroundColor: COULEUR[tonEfficience(v.Efficience, vert, orange)] }}>{fmtPct(v.Efficience)}</td>
			<td>{fmtTaux(v.TauxStd)}</td>
			<td>{fmtTaux(v.TauxReel)}</td>
			<td>{fmtEuros(v.CoutReel)}</td>
			<td>{fmtEuros(v.CoutHRTS)}</td>
			<td>{fmtEuros(v.CoutStd)}</td>
			<td>{fmtEcart(v.EcartTaux)}</td>
			<td>{fmtEcart(v.EcartTemps)}</td>
			<td>{fmtEcart(v.EcartTotal)}</td>
			<td>{fmtEcartPct(v.EcartTotalPct)}</td>
		</tr>
	)
}

function EnTetes({ premier }: { premier: string }) {
	return (
		<thead>
			<tr>
				<th className="text-left">{premier}</th>
				<th>HS</th>
				<th>HR</th>
				<th>Efficience</th>
				<th>TS</th>
				<th>TR</th>
				<th>HR × TR</th>
				<th>HR × TS</th>
				<th>HS × TS</th>
				<th>Écart taux</th>
				<th>Écart temps</th>
				<th>Écart total</th>
				<th>%</th>
			</tr>
		</thead>
	)
}

function Rapport() {
	const params = useSearchParams()
	const annee = Number(params.get("annee")) || new Date().getFullYear()
	const mois = Number(params.get("mois")) || new Date().getMonth() + 1
	// ?impression=0 : afficher le rapport sans ouvrir la fenêtre d'impression
	const imprimer = params.get("impression") !== "0"
	const [t, setT] = useState<Tableau>()
	const [erreur, setErreur] = useState<string>()

	useEffect(() => {
		getCostPilot<Tableau>("Tableau", { annee, mois })
			.then(setT)
			.catch((e) => setErreur(e instanceof Error ? e.message : "Rapport indisponible"))
	}, [annee, mois])

	useEffect(() => {
		if (t) {
			document.title = `CostPilot ${annee}-${String(mois).padStart(2, "0")}`
			if (!imprimer) return
			const id = window.setTimeout(() => window.print(), 600)
			return () => window.clearTimeout(id)
		}
	}, [t, annee, mois, imprimer])

	if (erreur) return <p className="p-8 text-sm text-rose-700">{erreur}</p>
	if (!t) return <p className="p-8 text-sm text-slate-500">Préparation du rapport…</p>

	const vert = t.SeuilVert ?? 90
	const orange = t.SeuilOrange ?? 85
	const s = t.Sources

	return (
		<div className="rapport mx-auto max-w-[1400px] bg-white p-6 text-[11px] text-slate-900">
			<style>{`
				@page { size: A4 landscape; margin: 9mm; }
				@media print { .ecran { display: none !important; } body { background: white; } }
				.rapport table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
				.rapport th { background: #1e3a8a; color: white; font-weight: 600; padding: 4px 5px; text-align: right; }
				.rapport td { padding: 3px 5px; border-bottom: 1px solid #e2e8f0; text-align: right; }
				.rapport td.text-left, .rapport th.text-left { text-align: left; }
				.rapport tr { break-inside: avoid; }
				.rapport h2 { font-size: 13px; font-weight: 700; color: #1e3a8a; margin: 14px 0 6px; }
			`}</style>

			<div className="ecran mb-4 flex items-center justify-between rounded-md border bg-slate-50 p-3">
				<span>Rapport prêt : utilisez « Enregistrer au format PDF » dans la fenêtre d&apos;impression.</span>
				<button type="button" onClick={() => window.print()} className="rounded bg-blue-900 px-3 py-1.5 text-white">
					Imprimer / PDF
				</button>
			</div>

			<header className="flex items-start justify-between border-b-2 border-blue-900 pb-2">
				<div>
					<h1 className="text-lg font-bold text-blue-900">CostPilot · efficience de la main-d&apos;oeuvre directe</h1>
					<p className="text-xs text-slate-600">
						{nomMois(annee, mois)}
						{t.EnCours ? " (mois en cours)" : ""} · Polydesign Systems
					</p>
				</div>
				<div className="text-right text-[10px] text-slate-600">
					<div>Syspro synchronisé le {fmtDateHeure(s?.SysproLe)}</div>
					<div>Heures travaillées jusqu&apos;au {fmtDate(s?.PresenceJusquau)}</div>
					<div>
						Paie : {s?.PaieMois ? `${nomMois(s.PaieAnnee!, s.PaieMois)} (${fmtNombre(s.PaieEmployes)} employés)` : "aucune"} · 1 € ={" "}
						{fmtDecimal(s?.TauxMAD, 2)} MAD
					</div>
					<div>Calculé le {fmtDateHeure(s?.CalculeLe)}</div>
				</div>
			</header>

			<p className="mt-2 text-[10px] text-slate-600">
				HS : heures standards produites (Syspro) · HR : heures travaillées dans les cellules · TS : taux standard du poste · TR : coût
				employeur par heure payée (fichier RH). Écarts : taux = HR×TR − HR×TS ; temps = HR×TS − HS×TS ; total = HR×TR − HS×TS, en % de
				HR×TS ; positif = défavorable (D). Efficience : vert ≥ {vert} %, orange ≥ {orange} %, rouge en dessous.
			</p>

			<h2>Usine et activités</h2>
			<table>
				<EnTetes premier="Périmètre" />
				<tbody>
					{t.Usine && <Ligne libelle="Usine (zones suivies)" v={t.Usine} vert={vert} orange={orange} gras />}
					{t.Activites.map((a) => (
						<Ligne key={a.Code} libelle={a.Libelle} v={a} vert={vert} orange={orange} />
					))}
				</tbody>
			</table>

			<h2>Zones et postes Syspro</h2>
			<table>
				<EnTetes premier="Zone · poste" />
				<tbody>
					{t.Zones.filter((z) => (z.HS ?? 0) > 0 || (z.HR ?? 0) > 0).map((z) => (
						<Fragment key={z.Code}>
							<Ligne libelle={`${z.Libelle} (${z.ActiviteLibelle})`} v={z} vert={vert} orange={orange} gras />
							{z.Postes.filter((p) => (p.HS ?? 0) >= 50 || (p.HR ?? 0) >= 50).map((p) => (
								<Ligne
									key={`${z.Code}-${p.WorkCentre}`}
									libelle={<span className="pl-4 text-slate-600">{p.WorkCentre || "Sans poste"} {p.Cellule && p.Cellule !== p.WorkCentre ? `· ${p.Cellule}` : ""}</span>}
									v={p}
									vert={vert}
									orange={orange}
								/>
							))}
						</Fragment>
					))}
				</tbody>
			</table>
			<p className="mt-1 text-[10px] text-slate-500">Postes de moins de 50 heures non détaillés ; le détail complet est dans l&apos;export Excel.</p>

			<h2>Tendance sur 12 mois (usine)</h2>
			<table>
				<EnTetes premier="Mois" />
				<tbody>
					{t.Tendance.map((m) => (
						<Ligne key={`${m.Annee}-${m.Mois}`} libelle={moisAbrege(m.Annee, m.Mois)} v={m} vert={vert} orange={orange} />
					))}
				</tbody>
			</table>
		</div>
	)
}

export default function RapportCostPilotPage() {
	return (
		<Suspense>
			<Rapport />
		</Suspense>
	)
}
