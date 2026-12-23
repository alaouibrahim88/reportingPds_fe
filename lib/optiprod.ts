// Efficience du tableau de bord OPTIPROD (serveur .110, joint par sa 2e carte réseau 192.168.98.47, kpi_engine) : lue telle quelle, jamais recalculée.
// Utilisé par le relais serveur (app/api/optiprod-efficience) et, en secours, directement par le navigateur
// (l'API OPTIPROD autorise les appels d'un autre site : Access-Control-Allow-Origin *).

export const OPTIPROD_KPI_URL = process.env.NEXT_PUBLIC_OPTIPROD_KPI_URL ?? 'http://192.168.98.47/kpi_engine/api/get-kpi-rqp.php'

export interface EfficienceOptiprod {
	ok: boolean
	annee: number
	mois: number
	usine: number | null
	// Statut calculé par OPTIPROD avec ses propres seuils : good (Bon), moyen (À surveiller), bad (Critique)
	signeUsine?: string | null
	projets: { nom: string; efficience: number | null; signe?: string | null }[]
	zones: { projet: string; zone: string; efficience: number | null }[]
	// Cellules OPTIPROD avec leur projet et leur zone (une cellule peut être dans deux zones du projet)
	cellules: { projet: string; zone: string; nom: string; efficience: number | null; signe?: string | null }[]
	message?: string
	source?: 'serveur' | 'navigateur'
}

type Ligne = Record<string, unknown>
const nombre = (v: unknown) => {
	const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
	return Number.isFinite(n) ? n : null
}

// Adresse de l'API OPTIPROD pour un mois (période « Mois », comme le tableau de bord global)
export function urlOptiprod(annee: number, mois: number, base = OPTIPROD_KPI_URL) {
	const url = new URL(base)
	url.searchParams.set('filter_type', 'month')
	url.searchParams.set('filter_date', `${annee}-${String(mois).padStart(2, '0')}-01`)
	return url.toString()
}

// Appel avec délai maximal, sans AbortSignal.timeout (absent des anciennes versions de Node)
export async function lireOptiprod(annee: number, mois: number, base = OPTIPROD_KPI_URL, delaiMs = 20000): Promise<EfficienceOptiprod> {
	const controle = new AbortController()
	const minuterie = setTimeout(() => controle.abort(), delaiMs)
	try {
		const reponse = await fetch(urlOptiprod(annee, mois, base), { cache: 'no-store', signal: controle.signal })
		if (!reponse.ok) throw new Error(`OPTIPROD a répondu ${reponse.status}`)
		const json = (await reponse.json()) as {
			success?: boolean
			error?: string
			data?: { global_project_kpi?: Ligne; project_kpi?: Ligne[]; global_zone_kpi?: Ligne[]; cellule_kpi?: Ligne[] }
		}
		if (!json.success || !json.data) throw new Error(json.error ?? 'réponse OPTIPROD invalide')
		const d = json.data
		const zoneParId = new Map((d.global_zone_kpi ?? []).map((z) => [String(z.zone_id), z]))
		return {
			ok: true,
			annee,
			mois,
			usine: nombre(d.global_project_kpi?.efficience),
			signeUsine: typeof d.global_project_kpi?.signe_efficience === 'string' ? (d.global_project_kpi.signe_efficience as string) : null,
			projets: (d.project_kpi ?? []).map((p) => ({
				nom: String(p.project_name ?? ''),
				efficience: nombre(p.efficience),
				signe: typeof p.signe_efficience === 'string' ? p.signe_efficience : null,
			})),
			zones: (d.global_zone_kpi ?? []).map((z) => ({ projet: String(z.project_name ?? ''), zone: String(z.zone_name ?? ''), efficience: nombre(z.efficience) })),
			cellules: (d.cellule_kpi ?? []).map((c) => {
				const z = zoneParId.get(String(c.zone_id))
				return {
					projet: String(z?.project_name ?? ''),
					zone: String(z?.zone_name ?? ''),
					nom: String(c.cellule_name ?? ''),
					efficience: nombre(c.efficience),
					signe: typeof c.signe_efficience === 'string' ? c.signe_efficience : null,
				}
			}),
		}
	} finally {
		clearTimeout(minuterie)
	}
}
