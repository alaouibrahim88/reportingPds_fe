import { Suspense } from "react"
import { CostPilotPages } from "./_costpilot/CostPilotPages"

export default function CostPilotPage() {
	return (
		<div className="flex h-full w-full justify-center bg-muted/40">
			<Suspense>
				<CostPilotPages />
			</Suspense>
		</div>
	)
}
