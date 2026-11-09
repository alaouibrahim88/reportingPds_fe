// Appels CostPilot par le relais /api/costpilot (jeton de l'utilisateur ajouté côté serveur)

export class ErreurCostPilot extends Error {
	constructor(message: string, public status: number) {
		super(message)
	}
}

async function lire<T>(res: Response): Promise<T> {
	const texte = await res.text()
	let json: unknown = undefined
	try {
		json = texte ? JSON.parse(texte) : undefined
	} catch {
		// réponse non JSON
	}
	if (!res.ok) {
		const corps = json as { message?: string; title?: string } | undefined
		throw new ErreurCostPilot(corps?.message ?? corps?.title ?? `Erreur ${res.status}`, res.status)
	}
	return json as T
}

export async function getCostPilot<T>(action: string, params: Record<string, string | number> = {}): Promise<T> {
	const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
	const res = await fetch(`/api/costpilot?action=${action}&${query}`, { cache: 'no-store' })
	return lire<T>(res)
}

export async function postCostPilot<T>(action: string, body?: unknown, params: Record<string, string | number> = {}): Promise<T> {
	const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
	const res = await fetch(`/api/costpilot?action=${action}&${query}`, {
		method: 'POST',
		headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
	})
	return lire<T>(res)
}

export async function envoyerFichierRH<T>(fichier: File, annee?: number, mois?: number): Promise<T> {
	const form = new FormData()
	form.append('file', fichier, fichier.name)
	if (annee && mois) {
		form.append('annee', String(annee))
		form.append('mois', String(mois))
	}
	const res = await fetch('/api/costpilot?action=ImporterPaie', { method: 'POST', body: form })
	const texte = await res.text()
	try {
		return JSON.parse(texte) as T
	} catch {
		throw new ErreurCostPilot(res.status === 413 ? 'Le fichier est trop volumineux.' : `Erreur ${res.status}`, res.status)
	}
}

// Liens de téléchargement (le navigateur suit le relais, jeton compris)
export const lienExport = (annee: number, mois: number) => `/api/costpilot?action=Export&annee=${annee}&mois=${mois}`
export const lienModeleRH = () => '/api/costpilot?action=ModelePaie'
export const lienFichierRH = (id: number) => `/api/costpilot?action=PaieFichier&id=${id}`
