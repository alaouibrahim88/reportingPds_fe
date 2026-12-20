"use client"

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { nomMois } from "./format"
import { dernierMoisClos } from "./useMoisCostPilot"

interface PeriodBarProps {
	annee: number
	mois: number
	onChange: (annee: number, mois: number) => void
	enCours?: boolean
	children?: React.ReactNode
	className?: string
}

// Mois affiché (CostPilot est mensuel, phase 1 du cahier des charges) : précédent / suivant, mois, année
export function PeriodBar({ annee, mois, onChange, enCours, children, className }: PeriodBarProps) {
	// Le mois en cours et les mois à venir ne sont pas encore clos : grisés
	const limite = dernierMoisClos()
	const ouvert = (a: number, m: number) => a * 12 + m <= limite.annee * 12 + limite.mois
	const dernier = !ouvert(annee, mois + 1)
	const annees = Array.from({ length: 4 }, (_, i) => limite.annee - i)

	const decaler = (delta: number) => {
		const d = new Date(annee, mois - 1 + delta, 1)
		onChange(d.getFullYear(), d.getMonth() + 1)
	}

	return (
		<div
			className={cn(
				"flex flex-wrap items-center gap-2 rounded-lg border bg-gradient-to-r from-blue-50/80 via-background to-background p-2 shadow-sm dark:from-blue-950/30",
				className
			)}
		>
			<div className="flex items-center gap-1">
				<Button variant="outline" size="icon" className="h-8 w-8" onClick={() => decaler(-1)} aria-label="Mois précédent">
					<ChevronLeft className="h-4 w-4" />
				</Button>
				<CalendarDays className="ml-1 h-3.5 w-3.5 text-muted-foreground" />
				<Select value={String(mois)} onValueChange={(v) => onChange(annee, Number(v))}>
					<SelectTrigger className="h-8 w-[118px] bg-background text-xs" aria-label="Mois">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
							<SelectItem key={m} value={String(m)} disabled={!ouvert(annee, m)} className="text-xs">
								{nomMois(annee, m).split(" ")[0]}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					value={String(annee)}
					onValueChange={(v) => {
						const a = Number(v)
						onChange(a, ouvert(a, mois) ? mois : limite.mois)
					}}
				>
					<SelectTrigger className="h-8 w-[84px] bg-background text-xs" aria-label="Année">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{annees.map((a) => (
							<SelectItem key={a} value={String(a)} className="text-xs">
								{a}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Button
					variant="outline"
					size="icon"
					className="h-8 w-8"
					onClick={() => decaler(1)}
					disabled={dernier}
					aria-label="Mois suivant"
				>
					<ChevronRight className="h-4 w-4" />
				</Button>
			</div>
			{enCours && (
				<span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
					Mois en cours
				</span>
			)}
			{children}
		</div>
	)
}
