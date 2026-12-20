import { Suspense } from "react"
import { ParametrageCostPilot } from "./_parametrage/ParametrageCostPilot"

// Paramétrage : imports, synchronisations et réglages (les pages de données ne font qu'afficher)
export default function ParametragePage() {
	return (
		<div className="flex h-full w-full justify-center bg-muted/40">
			<Suspense>
				<ParametrageCostPilot />
			</Suspense>
		</div>
	)
}
