// Monthly Efficiency (page 1 de CostPilot) : JSON des procédures CostPilot_ME_* (Database/CostPilot/03_monthly_efficiency.sql)
// Efficiences en fraction (0,75 = 75 %), montants en EUR, heures en heures.

export interface LigneEfficience {
	Centre?: string
	Postes?: string | null
	Centres?: number
	NbEmployes: number | null
	HN: number | null
	HS: number | null
	PH: number | null
	PHEfficience?: number | null
	WH: number | null
	Efficience: number | null
	CoutPaie: number | null
	Interim: number | null
	CoutReel: number | null
	CoutHoraire: number | null
	TauxStd: number | null
	TauxOH?: number | null
	CoutStd: number | null
	CoutOH: number | null
	EfficienceFin: number | null
	EcartTaux: number | null
	EcartTemps: number | null
	EcartTotal: number | null
	// Centre dont les heures payées comptent dans l'efficience d'un autre centre
	EfficienceAvec?: string | null
	// Affichage seulement (efficienceOptiprod.ts) : efficience reprise d'OPTIPROD, ou EN_COURS (projet absent d'OPTIPROD : 0 %)
	SourceEfficience?: "OPTIPROD" | "EN_COURS"
	ProjetOptiprod?: string
	// Statut OPTIPROD de cette efficience (good, moyen, bad) : couleur de la pastille, comme dans OPTIPROD
	SigneOptiprod?: string | null
}

export interface GroupeEfficience {
	Code: string
	Libelle: string
	Totaux: LigneEfficience
	Centres: LigneEfficience[]
}

export interface CompositionCout {
	SalMAD: number | null
	CotMAD: number | null
	TotalMAD: number | null
	PaieEUR: number | null
	Transport: number | null
	Provision5J: number | null
	ProvisionConge: number | null
	ProvisionPrime: number | null
	Cantine: number | null
	Total: number | null
	Interim: number | null
	SansVerification: number | null
}

export type StatutFichier = "EN_COURS" | "A_VALIDER" | "VALIDE" | "REMPLACE" | "ABANDONNE" | "REFUSE"

export interface SyntheseFichier {
	Id: number
	Annee: number
	Mois: number
	Fichier: string
	Statut: StatutFichier
	ImporteLe: string
	ImportePar: string | null
	ValideLe: string | null
	ValidePar: string | null
	CalculeLe: string | null
	NbEmployes: number | null
	TauxMAD: number | null
	SourceTaux: "MOIS" | "FICHIER" | "SYSPRO" | null
	Transport: number | null
	SourceTransport: "MOIS" | "FICHIER" | null
	HeuresRepas: number | null
	PrixRepasMAD: number | null
	HeuresNonAffectees: number | null
	Avertissements: string[]
	Composition: CompositionCout | null
	Groupes: GroupeEfficience[]
	Total: LigneEfficience | null
}

export interface PointEvolution {
	Annee: number
	Mois: number
	PH: number | null
	WH: number | null
	Efficience: number | null
	CoutReel: number | null
	CoutStd: number | null
	EfficienceFin: number | null
	EcartTaux: number | null
	EcartTemps: number | null
	EcartTotal: number | null
}

export interface SyntheseMois {
	Annee: number
	Mois: number
	Synthese: SyntheseFichier | null
	AValider: { Id: number; Fichier: string; ImporteLe: string; ImportePar: string | null; NbEmployes: number | null; TotalEUR: number | null } | null
	SeuilVert: number | null
	SeuilOrange: number | null
	SysproLe: string | null
	Evolution: PointEvolution[]
}

export interface EtapeImport {
	code: string
	libelle: string
	detail?: string | null
	dureeMs: number
}

export interface ResultatImportEfficience {
	ok: boolean
	message: string
	fichierId?: number | null
	etapes?: EtapeImport[]
}

/* Paramétrage */

export const CATEGORIES: { code: string; libelle: string; famille: "sal" | "cot" | "hors" }[] = [
	{ code: "SALAIRE_HORAIRE", libelle: "Salary/Hour", famille: "sal" },
	{ code: "JOURS_FERIES", libelle: "Public holidays", famille: "sal" },
	{ code: "CONGE_PAYE", libelle: "Leave pay", famille: "sal" },
	{ code: "HEURES_SUP", libelle: "HS (heures sup.)", famille: "sal" },
	{ code: "PRIME_NUIT", libelle: "Night Bonus", famille: "sal" },
	{ code: "PRIME_POSTE", libelle: "Prime de poste", famille: "sal" },
	{ code: "PRIME_PRODUCTIVITE", libelle: "Productivity Bonus", famille: "sal" },
	{ code: "ANCIENNETE", libelle: "Seniority", famille: "sal" },
	{ code: "SECURITE_SOCIALE", libelle: "Social security", famille: "cot" },
	{ code: "RETRAITE", libelle: "Retirement Plan", famille: "cot" },
	{ code: "ASSURANCE_GROUPE", libelle: "Group insurance", famille: "cot" },
	{ code: "ACCIDENT_TRAVAIL", libelle: "Work accident cost", famille: "cot" },
	{ code: "IGNORE", libelle: "Hors coût (ignorée)", famille: "hors" },
]

export interface RegleEfficience {
	Id: number
	WorkCentre: string | null
	Classes: string | null
	PosteTaux: string
	TauxStd: number | null
	TauxFraisVar: number | null
	Description: string | null
}

export interface CentreParametre {
	Centre: string
	Groupe: string
	Ordre: number
	EfficienceAvec: string | null
	MajLe: string | null
	MajPar: string | null
	Regles: RegleEfficience[]
}

export interface FichierEfficience {
	Id: number
	Annee: number | null
	Mois: number | null
	Fichier: string
	Statut: StatutFichier
	ImporteLe: string
	ImportePar: string | null
	ValideLe: string | null
	ValidePar: string | null
	NbEmployes: number | null
	TotalEUR: number | null
	TauxMAD: number | null
	SourceTaux: string | null
	Transport: number | null
	SourceTransport: string | null
	Message: string | null
	Taille: number | null
}

export interface ParametrageEfficience {
	Parametres: { Cle: string; Valeur: string | null; Libelle: string; MajLe: string | null; MajPar: string | null }[]
	TauxSyspro: number | null
	Rubriques: { Titre: string; Categorie: string; MajLe: string | null; MajPar: string | null }[]
	Groupes: { Code: string; Libelle: string }[]
	Centres: CentreParametre[]
	Mois: { Annee: number; Mois: number; TauxMAD: number | null; Transport: number | null; MajLe: string | null; MajPar: string | null }[]
	Fichiers: FichierEfficience[]
}
