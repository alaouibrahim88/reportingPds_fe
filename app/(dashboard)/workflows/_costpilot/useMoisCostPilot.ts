"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

// Mois affiché, gardé dans l'adresse (?annee=&mois=) : le détail d'une zone et le retour gardent le même mois
export function useMoisCostPilot() {
	const params = useSearchParams()
	const router = useRouter()
	const pathname = usePathname()
	const aujourdhui = new Date()

	const a = Number(params.get("annee"))
	const m = Number(params.get("mois"))
	const valide = a >= 2000 && a <= 2100 && m >= 1 && m <= 12
	const annee = valide ? a : aujourdhui.getFullYear()
	const mois = valide ? m : aujourdhui.getMonth() + 1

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
