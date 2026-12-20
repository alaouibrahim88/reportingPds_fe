"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
import { CostPilotDashboard } from "./CostPilotDashboard"
import { SyntheseMensuelle } from "./efficience/SyntheseMensuelle"
import { useMoisCostPilot } from "./useMoisCostPilot"

// CostPilot : page 1 « Synthèse mensuelle » (Monthly Efficiency) et page 2 « Détail des coûts par zone » (?vue=detail)
export function CostPilotPages() {
	const params = useSearchParams()
	const router = useRouter()
	const pathname = usePathname()
	const { annee, mois, choisir } = useMoisCostPilot()
	const vue = params.get("vue") === "detail" ? "detail" : "synthese"

	const aller = (v: "synthese" | "detail") => {
		const suivant = new URLSearchParams(params.toString())
		if (v === "detail") suivant.set("vue", "detail")
		else suivant.delete("vue")
		router.replace(`${pathname}?${suivant.toString()}`, { scroll: false })
	}

	const onglets = (
		<nav aria-label="Pages CostPilot" className="flex gap-1 rounded-lg bg-muted p-1">
			{(
				[
					["synthese", "1 · Synthèse mensuelle"],
					["detail", "2 · Détail des coûts par zone"],
				] as const
			).map(([v, libelle]) => (
				<button
					key={v}
					type="button"
					onClick={() => aller(v)}
					aria-current={vue === v ? "page" : undefined}
					className={cn(
						"rounded-md px-3 py-1 text-xs transition-colors",
						vue === v ? "bg-background font-semibold text-foreground shadow-sm" : "font-medium text-muted-foreground hover:text-foreground"
					)}
				>
					{libelle}
				</button>
			))}
		</nav>
	)

	return vue === "detail" ? <CostPilotDashboard onglets={onglets} /> : <SyntheseMensuelle annee={annee} mois={mois} choisir={choisir} onglets={onglets} />
}
