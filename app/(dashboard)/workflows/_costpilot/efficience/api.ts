// Import du classeur Monthly Efficiency avec la progression de l'envoi (XMLHttpRequest : fetch ne donne pas la progression)
import type { ResultatImportEfficience } from "./types"

export function envoyerClasseur(
	fichier: File,
	annee: number,
	mois: number,
	onEnvoi: (pourcentage: number) => void,
	onEnvoye: () => void
): Promise<ResultatImportEfficience> {
	return new Promise((resolve) => {
		const form = new FormData()
		form.append("file", fichier, fichier.name)
		form.append("annee", String(annee))
		form.append("mois", String(mois))

		const xhr = new XMLHttpRequest()
		xhr.open("POST", "/api/costpilot?action=ImporterEfficience")
		xhr.upload.onprogress = (e) => {
			if (e.lengthComputable) onEnvoi(Math.round((e.loaded / e.total) * 100))
		}
		xhr.upload.onload = () => onEnvoye()
		xhr.onload = () => {
			try {
				const json = JSON.parse(xhr.responseText) as ResultatImportEfficience & { title?: string }
				resolve(json.message ? json : { ok: false, message: json.title ?? `Erreur ${xhr.status}` })
			} catch {
				resolve({
					ok: false,
					message: xhr.status === 413 ? "Le fichier est trop volumineux (60 Mo au plus)." : `Erreur ${xhr.status} : le serveur CostPilot n'a pas répondu correctement.`,
				})
			}
		}
		xhr.onerror = () => resolve({ ok: false, message: "Le serveur CostPilot ne répond pas. Réessayez dans un instant." })
		xhr.send(form)
	})
}

export const lienFichierEfficience = (id: number) => `/api/costpilot?action=EfficienceFichier&id=${id}`
