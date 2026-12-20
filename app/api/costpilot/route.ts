import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

// CostPilot : relais vers l'API Reporting (/api/Polydesign/CostPilot/<action>), avec le jeton de l'utilisateur connecté.
// Les écritures portent le nom de l'utilisateur (historique des imports, paramètres).
// Route fixe, l'action en paramètre (?action=Tableau) : la réécriture /api/:path* de next.config passe avant les routes dynamiques.
export const dynamic = 'force-dynamic'

const API = process.env.COSTPILOT_API_URL ?? 'http://127.0.0.1:2222'
const ACTIONS = new Set([
	'Tableau',
	'Zone',
	'Paie',
	'Parametres',
	'Parametre',
	'Correspondance',
	'Synchroniser',
	'ImporterPaie',
	'PaieFichier',
	'ModelePaie',
	'Export',
	'Synthese',
	'ImporterEfficience',
	'Apercu',
	'Valider',
	'Abandonner',
	'EfficienceFichier',
	'Parametrage',
	'Rubrique',
	'Centre',
	'Regle',
	'ParametreEfficience',
	'MoisEfficience',
])

async function relayer(request: NextRequest) {
	const action = request.nextUrl.searchParams.get('action')
	if (!action || !ACTIONS.has(action)) {
		return NextResponse.json({ message: 'Action inconnue.' }, { status: 404 })
	}

	const store = cookies()
	const token = store.get('access_token')?.value
	const url = new URL(`${API}/api/Polydesign/CostPilot/${action}`)
	request.nextUrl.searchParams.forEach((value, key) => {
		if (key !== 'action') url.searchParams.set(key, value)
	})

	const headers: Record<string, string> = {}
	if (token) headers.Authorization = `Bearer ${token}`
	let body: ArrayBuffer | undefined
	if (request.method === 'POST') {
		const user = store.get('username')?.value
		if (user) url.searchParams.set('par', user)
		const contentType = request.headers.get('content-type')
		if (contentType) headers['Content-Type'] = contentType
		body = await request.arrayBuffer()
	}

	try {
		const res = await fetch(url, { method: request.method, headers, body, cache: 'no-store' })
		const out = new Headers()
		for (const name of ['content-type', 'content-disposition']) {
			const value = res.headers.get(name)
			if (value) out.set(name, value)
		}
		if (res.status === 401) {
			return NextResponse.json({ message: 'Session expirée : reconnectez-vous.' }, { status: 401 })
		}
		// 204 / 304 : réponse sans contenu
		if (res.status === 204 || res.status === 304) return new NextResponse(null, { status: res.status, headers: out })
		return new NextResponse(await res.arrayBuffer(), { status: res.status, headers: out })
	} catch {
		return NextResponse.json({ message: "Le serveur CostPilot ne répond pas. Réessayez dans un instant." }, { status: 502 })
	}
}

export { relayer as GET, relayer as POST }
