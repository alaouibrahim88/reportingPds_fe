import { Suspense } from "react"
import { ZoneDetailView } from "../../_costpilot/ZoneDetailView"

export default function CostPilotZonePage({ params }: { params: { id: string } }) {
	return (
		<div className="flex h-full w-full justify-center bg-muted/40">
			<Suspense>
				<ZoneDetailView code={decodeURIComponent(params.id).toUpperCase()} />
			</Suspense>
		</div>
	)
}
