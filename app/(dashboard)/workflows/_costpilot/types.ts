// Réponses de l'API CostPilot (procédures CostPilot_* : JSON, valeurs nulles absentes)

// Indicateurs calculés par dbo.cp_fn_indicateurs (formules du cahier des charges, écart positif = défavorable)
export interface Indicateurs {
	HS?: number
	HR?: number
	CoutStd?: number
	CoutHRTS?: number
	CoutReel?: number
	Efficience?: number
	EfficienceCout?: number
	TauxStd?: number
	TauxReel?: number
	EcartTaux?: number
	EcartTemps?: number
	EcartTotal?: number
	EcartTauxPct?: number
	EcartTempsPct?: number
	EcartTotalPct?: number
}

export interface Volume {
	Pieces?: number
	Effectif?: number
	OperateursEstimes?: number
	HeuresEstimees?: number
}

export interface Poste extends Indicateurs, Volume {
	WorkCentre: string
	Cellule?: string
	Description?: string
	TauxStdPoste?: number
	CellulesPrimes?: string
}

export interface ZoneResume extends Indicateurs, Volume {
	Code: string
	Libelle: string
	Activite: string
	ActiviteLibelle: string
	Postes: Poste[]
}

export interface Activite extends Indicateurs, Volume {
	Code: string
	Libelle: string
}

export interface MoisIndicateurs extends Indicateurs {
	Annee: number
	Mois: number
}

export interface EtapeSynchro {
	Etape: string
	Statut: 'OK' | 'ERREUR' | string
	Message?: string
	Le: string
	Lignes?: number
	Par?: string
}

export interface Sources {
	SysproLe?: string
	SynchroLe?: string
	PresenceLe?: string
	PresenceJusquau?: string
	SysproMoisLe?: string
	PaieAnnee?: number
	PaieMois?: number
	TauxMAD?: number
	HeuresParJour?: number
	CalculeLe?: string
	PaieFichierId?: number
	PaieFichier?: string
	PaieImporteLe?: string
	PaieImportePar?: string
	PaieEmployes?: number
	DerniereSynchro?: EtapeSynchro[]
}

export interface Tableau {
	Annee: number
	Mois: number
	EnCours: boolean
	SeuilVert?: number
	SeuilOrange?: number
	Sources?: Sources
	Usine?: Indicateurs & Volume & { HSToutesZones?: number }
	Activites: Activite[]
	Zones: ZoneResume[]
	Tendance: MoisIndicateurs[]
	MoisDisponibles: { Annee: number; Mois: number }[]
}

export interface Operateur {
	Matricule: string
	Nom?: string
	Cellules?: string
	Postes?: string
	Heures: number
	TauxReelMAD?: number
	TauxReel?: number
	CoutReel?: number
	SourceTaux?: 'PAIE' | 'PAIE_PRECEDENTE' | 'MOYENNE'
	EfficiencePrimes?: number
}

export interface Article {
	StockCode: string
	Description?: string
	CoutStandard?: number
	Postes?: string
	Quantite?: number
	Rebut?: number
	HS?: number
	CoutStd?: number
	MinutesParPiece?: number
}

export interface ZoneDetail {
	Code: string
	Libelle: string
	Activite: string
	ActiviteLibelle: string
	Annee: number
	Mois: number
	SeuilVert?: number
	SeuilOrange?: number
	PaieAnnee?: number
	PaieMois?: number
	TauxMAD?: number
	Totaux?: Indicateurs & Volume
	Postes: Poste[]
	Operateurs: Operateur[]
	Articles: Article[]
	Tendance: MoisIndicateurs[]
}

export interface FichierPaie {
	Id: number
	Annee?: number
	Mois?: number
	Fichier: string
	Source: 'PAGE' | 'DOSSIER' | string
	ImporteLe: string
	ImportePar?: string
	Statut: 'IMPORTE' | 'REMPLACE' | 'REFUSE' | string
	NbLignes?: number
	CoutTotal?: number
	Message?: string
	Taille?: number
	AFichier: boolean
}

export interface Paie {
	Annee: number
	Mois: number
	TauxMAD?: number
	HeuresParJour?: number
	DossierRH?: string
	Paie?: {
		Employes: number
		CoutTotalMAD?: number
		CoutTotal?: number
		HeuresPayees?: number
		TauxMoyenMAD?: number
		TauxMoyen?: number
		NetPaye?: number
		HeuresSup?: number
		CongePaye?: number
		Primes?: number
		ChargesSociales?: number
		PayesALheure?: number
		PayesAuJour?: number
	}
	Couverture?: {
		OperateursSuivis?: number
		AvecPaie?: number
		SansPaie?: number
		HeuresSansPaie?: number
		HeuresTravailleesSuivis?: number
		HeuresPayeesSuivis?: number
		EmployesHorsCellules?: number
		CoutHorsCellulesMAD?: number
	}
	Fichiers: FichierPaie[]
}

export interface Parametres {
	Parametres: { Cle: string; Valeur?: string; Libelle: string; MajLe?: string; MajPar?: string }[]
	TauxSyspro?: number
	TauxSysproLe?: string
	Zones: { Code: string; Libelle: string; ActiviteLibelle: string; PosteGeneral?: string }[]
	Postes: { WorkCentre: string; Cellule?: string; Description?: string; ZoneCode: string; TauxStd?: number }[]
	Correspondances: {
		Region: string
		CellulePrimes: string
		ZoneCode?: string
		WorkCentre?: string
		Manuel: boolean
		MajLe?: string
		MajPar?: string
		HeuresDernierMois?: number
	}[]
	DernierMoisAnnee?: number
	DernierMois?: number
	Journal: EtapeSynchro[]
}

export interface ResultatImport {
	ok: boolean
	message: string
	fichierId?: number
	annee?: number
	mois?: number
	lignes?: number
	coutTotal?: number
}
