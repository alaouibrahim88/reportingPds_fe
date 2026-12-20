"use client"

import { AlertTriangle, Coins, Database, FileSpreadsheet, UserCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import type { Sources } from "./types"
import { fmtDate, fmtDateHeure, fmtDecimal, fmtNombre, nomMois } from "./format"

interface SourcesStripProps {
	sources?: Sources
	annee: number
	mois: number
	onOuvrirPaie: () => void
}

function Puce({ icone: Icone, titre, valeur, alerte, onClick, aide }: {
	icone: typeof Database
	titre: string
	valeur: string
	alerte?: boolean
	onClick?: () => void
	aide?: string
}) {
	const Balise = onClick ? "button" : "div"
	return (
		<Balise
			type={onClick ? "button" : undefined}
			onClick={onClick}
			title={aide}
			className={cn(
				"flex min-w-0 items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs",
				alerte
					? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
					: "border-border bg-background",
				onClick && "transition-colors hover:border-primary/40 hover:bg-primary/5"
			)}
		>
			{alerte ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : <Icone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
			<span className="min-w-0">
				<span className="block text-[10px] uppercase tracking-wide text-muted-foreground">{titre}</span>
				<span className="block truncate font-medium">{valeur}</span>
			</span>
		</Balise>
	)
}

// D'où viennent les chiffres du mois, et à quelle date ; alerte si la paie du mois manque
export function SourcesStrip({ sources: s, annee, mois, onOuvrirPaie }: SourcesStripProps) {
	const paieDuMois = s?.PaieAnnee === annee && s?.PaieMois === mois
	const paieValeur = !s?.PaieMois
		? "Aucune : importez le fichier RH"
		: paieDuMois
			? `${fmtNombre(s.PaieEmployes)} employés · ${s.PaieImportePar ?? ""} le ${fmtDate(s.PaieImporteLe)}`
			: `Paie de ${nomMois(s.PaieAnnee!, s.PaieMois)} utilisée`
	const erreurs = (s?.DerniereSynchro ?? []).filter((e) => e.Statut === "ERREUR")

	return (
		<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
			<Puce
				icone={Database}
				titre="Syspro (heures standards, taux)"
				valeur={erreurs.length > 0 ? `Erreur : ${erreurs.map((e) => e.Etape).join(", ")}` : `Synchronisé le ${fmtDateHeure(s?.SysproLe)}`}
				alerte={erreurs.length > 0}
				aide={erreurs.map((e) => `${e.Etape} : ${e.Message}`).join("\n") || "Synchronisation chaque matin et à la demande"}
			/>
			<Puce
				icone={UserCheck}
				titre="Heures travaillées (primes)"
				valeur={s?.PresenceJusquau ? `Jusqu'au ${fmtDate(s.PresenceJusquau)}` : "Aucune heure ce mois"}
				alerte={!s?.PresenceJusquau}
			/>
			<Puce
				icone={FileSpreadsheet}
				titre={`Fichier RH de ${nomMois(annee, mois).toLowerCase()}`}
				valeur={paieValeur}
				alerte={!paieDuMois}
				onClick={onOuvrirPaie}
				aide="Importer le fichier RH dans la page Paramétrage"
			/>
			<Puce
				icone={Coins}
				titre="Taux de change (Syspro)"
				valeur={s?.TauxMAD ? `1 € = ${fmtDecimal(s.TauxMAD, 2)} MAD` : "—"}
			/>
		</div>
	)
}
