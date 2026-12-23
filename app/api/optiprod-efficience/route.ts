import { NextRequest, NextResponse } from 'next/server'
import { lireOptiprod } from '@/lib/optiprod'

// Efficience du mois lue dans le tableau de bord OPTIPROD (kpi_engine, serveur .110 joint par 192.168.98.47) : usine, projets et zones.
// Lecture seule, valeurs reprises telles quelles. Échec : ok = false avec la cause (le navigateur tente alors l'appel direct).
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
	const annee = Number(request.nextUrl.searchParams.get('annee'))
	const mois = Number(request.nextUrl.searchParams.get('mois'))
	if (!(annee >= 2000 && annee <= 2100 && mois >= 1 && mois <= 12)) {
		return NextResponse.json({ ok: false, message: 'Mois invalide.' }, { status: 400 })
	}
	try {
		const d = await lireOptiprod(annee, mois, process.env.OPTIPROD_KPI_URL || undefined)
		return NextResponse.json({ ...d, source: 'serveur' })
	} catch (e) {
		const cause = e instanceof Error ? (e.name === 'AbortError' ? 'délai dépassé' : e.message) : 'erreur inconnue'
		return NextResponse.json({ ok: false, annee, mois, usine: null, projets: [], zones: [], message: `OPTIPROD injoignable depuis le serveur Vizora : ${cause}` })
	}
}
