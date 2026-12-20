"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

// Dernier mois terminé (le mois en cours n'est pas encore clos) : le plus récent qu'on peut afficher
export function dernierMoisClos(aujourdhui = new Date()) {
	const d = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth() - 1, 1)
	return { annee: d.getFullYear(), mois: d.getMonth() + 1 }
}

// Mois affiché, gardé dans l'adresse (?annee=&mois=) : le détail d'une zone et le retour gardent le même mois.
// Par défaut, et au plus tard, le dernier mois terminé.
export function useMoisCostPilot() {
	const params = useSearchParams()
	const router = useRouter()
	const pathname = usePathname()
	const limite = dernierMoisClos()

	const a = Number(params.get("annee"))
	const m = Number(params.get("mois"))
	const valide = a >= 2000 && a <= 2100 && m >= 1 && m <= 12 && a * 12 + m <= limite.annee * 12 + limite.mois
	const annee = valide ? a : limite.annee
	const mois = valide ? m : limite.mois

	const choisir = useCallback(
		(nouvelleAnnee: number, nouveauMois: number) => {
			const suivant = new URLSearchParams(params.toString())
			suivant.set("annee", String(nouvelleAnnee))
			suivant.set("mois", String(nouveauMois))
			router.replace(`${pathname}?${suivant.toString()}`, { scroll: false })
		},
		[params, router, pathname]
	)

	return { annee, mois, choisir }
}
