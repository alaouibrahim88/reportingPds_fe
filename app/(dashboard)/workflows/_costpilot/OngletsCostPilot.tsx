"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"

// Zone ouverte par l'onglet 2 quand aucune n'est choisie
export const ZONE_PAR_DEFAUT = "HEADREST"

export const lienZone = (code: string, annee: number, mois: number) => `/workflows/details/${code}?annee=${annee}&mois=${mois}`

// Les deux pages de CostPilot : 1 synthèse mensuelle, 2 détail par zone (choix de la zone dans la page)
export function OngletsCostPilot({ actif, annee, mois, zone }: { actif: "synthese" | "detail"; annee: number; mois: number; zone?: string }) {
	const onglets = [
		{ cle: "synthese", libelle: "1 · Synthèse mensuelle", href: `/workflows?annee=${annee}&mois=${mois}` },
		{ cle: "detail", libelle: "2 · Détail des coûts par zone", href: lienZone(zone ?? ZONE_PAR_DEFAUT, annee, mois) },
	] as const
	return (
		<nav aria-label="Pages CostPilot" className="flex gap-1 rounded-lg bg-muted p-1">
			{onglets.map((o) => (
				<Link
					key={o.cle}
					href={o.href}
					aria-current={actif === o.cle ? "page" : undefined}
					className={cn(
						"rounded-md px-3 py-1 text-xs transition-colors",
						actif === o.cle ? "bg-background font-semibold text-foreground shadow-sm" : "font-medium text-muted-foreground hover:text-foreground"
					)}
				>
					{o.libelle}
				</Link>
			))}
		</nav>
	)
}
