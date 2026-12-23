"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { SyntheseMensuelle } from "./efficience/SyntheseMensuelle"
import { OngletsCostPilot, ZONE_PAR_DEFAUT, lienZone } from "./OngletsCostPilot"
import { useMoisCostPilot } from "./useMoisCostPilot"

// CostPilot : page 1 « Synthèse mensuelle » ici ; page 2 « Détail des coûts par zone » = page de la zone (/workflows/details/<zone>).
// L'ancienne adresse ?vue=detail ouvre la page de la zone par défaut.
export function CostPilotPages() {
	const params = useSearchParams()
	const router = useRouter()
	const { annee, mois, choisir } = useMoisCostPilot()
	const ancienDetail = params.get("vue") === "detail"

	useEffect(() => {
		if (ancienDetail) router.replace(lienZone(ZONE_PAR_DEFAUT, annee, mois))
	}, [ancienDetail, router, annee, mois])

	if (ancienDetail) return null
	return <SyntheseMensuelle annee={annee} mois={mois} choisir={choisir} onglets={<OngletsCostPilot actif="synthese" annee={annee} mois={mois} />} />
}
