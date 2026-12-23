"use client"

import { useEffect, useState } from "react"
import { type EfficienceOptiprod, lireOptiprod } from "@/lib/optiprod"

export interface CelluleOptiprod {
	nom: string
	// Efficience OPTIPROD en % ; null : cellule absente d'OPTIPROD ce mois
	efficience: number | null
	signe: string | null
}

const norm = (s?: string) =>
	(s ?? "")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "")

// Efficience du mois du tableau de bord OPTIPROD (serveur .110 joint par 192.168.98.47), reprise telle quelle.
// 1) par le serveur Vizora ; 2) en secours, directement par le navigateur.
export async function chargerOptiprod(annee: number, mois: number): Promise<EfficienceOptiprod> {
	let causeServeur = ""
	try {
		const r = await fetch(`/api/optiprod-efficience?annee=${annee}&mois=${mois}`, { cache: "no-store" })
		const d = (await r.json()) as EfficienceOptiprod
		if (d.ok) return d
		causeServeur = d.message ?? ""
	} catch {
		causeServeur = "relais Vizora indisponible"
	}
	try {
		return { ...(await lireOptiprod(annee, mois)), source: "navigateur" }
	} catch (e) {
		throw new Error(`${causeServeur || "OPTIPROD injoignable"} ; depuis ce poste : ${e instanceof Error ? e.message : "échec"}`)
	}
}

// Usine, projets et zones OPTIPROD du mois.
// Une zone CostPilot correspond à un projet OPTIPROD (Head Rest, Boot, Gainage, Net) ou à une zone OPTIPROD du même nom ;
// sans correspondance : 0 (suivi en cours).
export function useEfficienceOptiprod(annee: number, mois: number) {
	const [donnees, setDonnees] = useState<EfficienceOptiprod>()
	const [chargement, setChargement] = useState(true)
	const [erreur, setErreur] = useState<string>()

	useEffect(() => {
		let actif = true
		setChargement(true)
		chargerOptiprod(annee, mois)
			.then((d) => {
				if (!actif) return
				setDonnees(d)
				setErreur(undefined)
			})
			.catch((e) => {
				if (!actif) return
				setDonnees(undefined)
				setErreur(e instanceof Error ? e.message : "OPTIPROD injoignable")
			})
			.finally(() => actif && setChargement(false))
		return () => {
			actif = false
		}
	}, [annee, mois])

	const d = donnees?.ok && donnees.annee === annee && donnees.mois === mois ? donnees : undefined

	// Efficience d'un projet OPTIPROD (code ou nom) et son statut OPTIPROD ; null : projet absent d'OPTIPROD
	const parProjet = (nom: string): { efficience: number; signe: string | null } | null => {
		const projet = d?.projets.find((p) => norm(p.nom) === norm(nom))
		return projet && projet.efficience !== null ? { efficience: projet.efficience, signe: projet.signe ?? null } : null
	}

	const parZone = (code: string, libelle?: string): number => {
		if (!d) return 0
		const cles = [norm(code), norm(libelle)].filter(Boolean)
		const projet = d.projets.find((p) => cles.includes(norm(p.nom)))
		if (projet?.efficience !== null && projet?.efficience !== undefined) return projet.efficience
		const zone = d.zones.find((z) => cles.includes(norm(z.zone)))
		return zone?.efficience ?? 0
	}

	// Cellules OPTIPROD d'un poste : noms de cellules du poste (« AUDI1, MHS3 ») cherchés dans le projet de la zone.
	// Même nom (sans espaces ni ponctuation), sinon la seule cellule OPTIPROD qui commence par ce nom (« MFA2 » -> « MFA2-MMA »).
	// Cellule présente dans deux zones du projet : celle d'une zone de série plutôt que « PROJET ».
	const parCellules = (projet: string, noms?: string | null): CelluleOptiprod[] => {
		if (!d || !noms) return []
		const duProjet = d.cellules
			.filter((c) => norm(c.projet) === norm(projet))
			.sort((a, b) => Number(/projet/i.test(a.zone)) - Number(/projet/i.test(b.zone)))
		const trouvees: CelluleOptiprod[] = []
		for (const nom of noms.split(",")) {
			const n = norm(nom)
			if (!n) continue
			const exacte = duProjet.find((c) => norm(c.nom) === n)
			const prefixe = duProjet.filter((c) => norm(c.nom).startsWith(n))
			const c = exacte ?? (new Set(prefixe.map((x) => norm(x.nom))).size === 1 ? prefixe[0] : undefined)
			trouvees.push(c ? { nom: c.nom, efficience: c.efficience, signe: c.signe ?? null } : { nom: nom.trim(), efficience: null, signe: null })
		}
		return trouvees
	}

	return { disponible: !!d, chargement, erreur, usine: d ? (d.usine ?? 0) : 0, signeUsine: d?.signeUsine ?? null, parZone, parProjet, parCellules }
}

// Efficience usine OPTIPROD de plusieurs mois (clé « annee-mois », en %) ; null : OPTIPROD n'a pas répondu pour ce mois
export function useUsineOptiprodParMois(moisDemandes: { Annee: number; Mois: number }[]) {
	const cle = moisDemandes.map((m) => `${m.Annee}-${m.Mois}`).join(",")
	const [usineParMois, setUsineParMois] = useState<Record<string, number | null>>({})

	useEffect(() => {
		let actif = true
		const liste = cle ? cle.split(",") : []
		Promise.all(
			liste.map((k) => {
				const [a, m] = k.split("-").map(Number)
				return chargerOptiprod(a, m)
					.then((d) => [k, d.usine] as const)
					.catch(() => [k, null] as const)
			})
		).then((res) => actif && setUsineParMois(Object.fromEntries(res)))
		return () => {
			actif = false
		}
	}, [cle])

	return usineParMois
}
