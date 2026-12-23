import type { Ton } from "../format"
import type { GroupeEfficience, LigneEfficience, PointEvolution } from "./types"

// Efficience opérationnelle de la page 1 : reprise du tableau de bord OPTIPROD, jamais recalculée (WH ÷ PH n'est plus affiché)
//  - usine, total « Production » et évolution : efficience globale d'OPTIPROD du mois ;
//  - centres de production : efficience du projet OPTIPROD de leur poste Syspro ; projet absent d'OPTIPROD : 0 % (suivi en cours).
// Les autres activités (Quality, Machinery…) n'ont pas d'efficience dans OPTIPROD : leur valeur du fichier du mois reste affichée.

// Valeur affichée tant qu'OPTIPROD n'est pas joignable (statut d'OPTIPROD pour 83 % : à surveiller)
export const EFFICIENCE_USINE_PAR_DEFAUT = 83
export const SIGNE_USINE_PAR_DEFAUT = "moyen"

// Statut OPTIPROD -> couleur Vizora (la couleur suit OPTIPROD, pas les seuils CostPilot)
export const TON_SIGNE: Record<string, Ton> = { good: "vert", moyen: "orange", bad: "rouge" }
export const tonOptiprod = (signe?: string | null): Ton | undefined => (signe ? TON_SIGNE[signe] : undefined)

export const GROUPE_PRODUCTION = "PRODUCTION"

// Poste Syspro du centre de coûts -> projet OPTIPROD (code du projet dans OPTIPROD, libellé affiché)
export const PROJET_OPTIPROD_PAR_POSTE: Record<string, { code: string; libelle: string }> = {
	WC01: { code: "NET", libelle: "Net" },
	WC02: { code: "BOOT", libelle: "Boot" },
	WC03: { code: "HEADREST", libelle: "Head Rest" },
	WC04: { code: "GAINAGE", libelle: "Gainage" },
	WC05: { code: "GAINAGE", libelle: "Gainage" },
	WHL: { code: "VOLANT", libelle: "Volant" },
}

export interface EfficiencesOptiprod {
	disponible: boolean
	// Efficience usine en % (83,09) et son statut OPTIPROD (good, moyen, bad)
	usine: number
	signeUsine?: string | null
	// Efficience d'un projet OPTIPROD en % et son statut ; null : projet absent d'OPTIPROD
	parProjet: (code: string) => { efficience: number; signe: string | null } | null
}

function projetDuCentre(c: LigneEfficience) {
	for (const poste of (c.Postes ?? "").split(",")) {
		const projet = PROJET_OPTIPROD_PAR_POSTE[poste.trim().toUpperCase()]
		if (projet) return projet
	}
	return undefined
}

const usineFraction = (o: EfficiencesOptiprod) => (o.disponible ? o.usine : EFFICIENCE_USINE_PAR_DEFAUT) / 100

const avecUsine = (l: LigneEfficience, o: EfficiencesOptiprod): LigneEfficience => ({
	...l,
	Efficience: usineFraction(o),
	SourceEfficience: "OPTIPROD",
	SigneOptiprod: o.disponible ? o.signeUsine : SIGNE_USINE_PAR_DEFAUT,
	ProjetOptiprod: o.disponible ? "usine" : "usine (valeur par défaut)",
})

function centreProduction(c: LigneEfficience, o: EfficiencesOptiprod): LigneEfficience {
	const projet = projetDuCentre(c)
	if (!projet) return c
	if (!o.disponible) return { ...c, Efficience: null, SourceEfficience: "OPTIPROD", ProjetOptiprod: projet.libelle }
	const v = o.parProjet(projet.code)
	return v === null
		? { ...c, Efficience: 0, SourceEfficience: "EN_COURS", ProjetOptiprod: projet.libelle }
		: { ...c, Efficience: v.efficience / 100, SourceEfficience: "OPTIPROD", SigneOptiprod: v.signe, ProjetOptiprod: projet.libelle }
}

// Groupes et total du mois avec l'efficience opérationnelle d'OPTIPROD
export function avecEfficienceOptiprod(groupes: GroupeEfficience[], total: LigneEfficience | null | undefined, o: EfficiencesOptiprod) {
	return {
		groupes: groupes.map((g) =>
			g.Code !== GROUPE_PRODUCTION ? g : { ...g, Totaux: avecUsine(g.Totaux, o), Centres: g.Centres.map((c) => centreProduction(c, o)) }
		),
		total: total ? avecUsine(total, o) : total,
	}
}

// Évolution : efficience usine d'OPTIPROD de chaque mois (fraction) ; mois sans réponse d'OPTIPROD : non affiché
export function evolutionAvecOptiprod(points: PointEvolution[], usineParMois: Record<string, number | null>) {
	return points.map((p) => {
		const v = usineParMois[`${p.Annee}-${p.Mois}`]
		return { ...p, Efficience: typeof v === "number" ? v / 100 : null }
	})
}
