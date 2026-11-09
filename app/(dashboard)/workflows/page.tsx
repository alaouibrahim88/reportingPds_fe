import { Suspense } from "react"
import { CostPilotDashboard } from "./_costpilot/CostPilotDashboard"

export default function CostPilotPage() {
	return (
		<div className="flex h-full w-full justify-center bg-muted/40">
			<Suspense>
				<CostPilotDashboard />
			</Suspense>
		</div>
	)
}
