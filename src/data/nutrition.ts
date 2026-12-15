import { LOTS } from './recettes'
import type { Nutriments } from './types'
import valeurs from './nutrition-valeurs.json'

// Valeurs nutritionnelles des ingrédients des recettes, tirées de la table Ciqual (ANSES, Licence Ouverte).
// - CORRESPONDANCES relie chaque ingrédient de l'appli à un aliment Ciqual, avec le poids moyen d'une pièce.
// - nutrition-valeurs.json contient les valeurs pour 100 g des aliments Ciqual utilisés ici :
//   il est produit par scripts/extraire-ciqual.py à partir de la table téléchargée.

export interface Correspondance {
  /** Code de l'aliment dans la table Ciqual ; null pour un ingrédient négligeable (sel, poivre, eau…). */
  ciqual: string | null
  /** Pour un ingrédient compté à la pièce : poids moyen d'une pièce, en grammes. */
  g?: number
  /** Pour un ingrédient compté en ml : grammes par ml (1 par défaut ; huile 0,92). */
  densite?: number
  /** Part mangée du poids acheté (moules avec coquille : 0,3). 1 par défaut. */
  comestible?: number
}

// Les quantités des recettes sont celles des ingrédients crus ou secs : on prend donc les valeurs « cru », « sec ».
// Poids d'une pièce : partie mangée (sans peau, os ni noyau), d'après les poids moyens courants.
const CORRESPONDANCES_REFERENTIEL: Record<string, Correspondance> = {
  // Fruits et légumes
  ail: { ciqual: '11000', g: 5 }, // gousse
  oignon: { ciqual: '20034', g: 100 },
  'oignon-rouge': { ciqual: '20238', g: 100 },
  echalote: { ciqual: '20097', g: 25 },
  'oignon-nouveau': { ciqual: '20323', g: 20 },
  carotte: { ciqual: '20009', g: 100 },
  'pomme-de-terre': { ciqual: '4008' },
  'pomme-de-terre-grenaille': { ciqual: '4023' },
  'patate-douce': { ciqual: '4101' },
  tomate: { ciqual: '20276', g: 120 },
  'tomate-cerise': { ciqual: '20172' },
  courgette: { ciqual: '20020', g: 250 },
  aubergine: { ciqual: '20053', g: 300 },
  poivron: { ciqual: '20041', g: 150 },
  concombre: { ciqual: '20019', g: 300 },
  salade: { ciqual: '20031', g: 250 },
  mache: { ciqual: '20099' },
  roquette: { ciqual: '20217' },
  epinards: { ciqual: '20059' },
  'pousses-epinards': { ciqual: '20270' },
  brocoli: { ciqual: '20057', g: 400 },
  'chou-fleur': { ciqual: '20016', g: 800 },
  'chou-vert': { ciqual: '20069', g: 900 },
  'chou-rouge': { ciqual: '20014', g: 900 },
  poireau: { ciqual: '20039', g: 150 },
  'celeri-branche': { ciqual: '20023', g: 40 },
  'celeri-rave': { ciqual: '20055', g: 500 },
  navet: { ciqual: '20064', g: 120 },
  panais: { ciqual: '20181', g: 150 },
  'courge-butternut': { ciqual: '20138', g: 900 },
  potiron: { ciqual: '20044' },
  champignon: { ciqual: '20056' },
  'haricots-verts': { ciqual: '20061' },
  fenouil: { ciqual: '20028', g: 250 },
  'asperges-vertes': { ciqual: '20279' },
  radis: { ciqual: '20045', g: 150 }, // botte
  endive: { ciqual: '20026', g: 120 },
  'betterave-cuite': { ciqual: '20003', g: 150 },
  avocat: { ciqual: '13004', g: 140 },
  citron: { ciqual: '2028', g: 40 }, // jus d'un citron
  'citron-vert': { ciqual: '2030', g: 30 }, // jus d'un citron vert
  pomme: { ciqual: '13039', g: 150 },
  poire: { ciqual: '13037', g: 160 },
  orange: { ciqual: '13034', g: 150 },
  persil: { ciqual: '11014', g: 40 }, // botte
  coriandre: { ciqual: '11094', g: 30 },
  ciboulette: { ciqual: '11003', g: 20 },
  basilic: { ciqual: '11033', g: 30 },
  menthe: { ciqual: '11027', g: 30 },
  aneth: { ciqual: '11093', g: 20 },
  gingembre: { ciqual: '11074' },
  'piment-frais': { ciqual: '20151', g: 10 },
  'germes-soja': { ciqual: '20183' },
  'pak-choi': { ciqual: '20340', g: 150 },

  // Boulangerie
  baguette: { ciqual: '7001', g: 250 },
  'pain-de-campagne': { ciqual: '7100', g: 40 }, // tranche
  'pain-de-mie': { ciqual: '7200', g: 25 }, // tranche
  'pain-burger': { ciqual: '7259', g: 60 },

  // Boucherie, poissonnerie, charcuterie
  'poulet-filet': { ciqual: '36017' },
  'poulet-cuisse': { ciqual: '36002', g: 180 }, // sans l'os
  'poulet-entier': { ciqual: '36016', g: 800 }, // partie mangée d'un poulet de 1,5 kg
  'dinde-escalope': { ciqual: '36304' },
  'magret-canard': { ciqual: '36205', g: 250 }, // valeurs cuit : une bonne part de la graisse fond à la cuisson
  'boeuf-hache': { ciqual: '6254' }, // 15 % MG
  'steak-hache': { ciqual: '6254', g: 100 },
  'boeuf-steak': { ciqual: '6212' },
  'boeuf-a-braiser': { ciqual: '6270' },
  'boeuf-pot-au-feu': { ciqual: '6231' },
  'veau-blanquette': { ciqual: '6560' },
  'veau-escalope': { ciqual: '6521' },
  'agneau-epaule': { ciqual: '21504' },
  'agneau-cotelette': { ciqual: '21521', g: 60 }, // sans l'os
  'porc-filet-mignon': { ciqual: '28204' },
  'porc-cote': { ciqual: '28100', g: 170 }, // sans l'os
  'porc-echine': { ciqual: '28302' },
  'saucisse-toulouse': { ciqual: '30110', g: 110 },
  'chair-a-saucisse': { ciqual: '30050' },
  'saumon-pave': { ciqual: '26036', g: 130 },
  'poisson-blanc': { ciqual: '26043' }, // cabillaud
  crevettes: { ciqual: '10007' }, // décortiquées, vendues cuites
  moules: { ciqual: '10014', comestible: 0.3 }, // poids avec coquilles
  'saumon-fume': { ciqual: '26037', g: 25 }, // tranche
  lardons: { ciqual: '28720' },
  'jambon-blanc': { ciqual: '28900', g: 40 }, // tranche
  'jambon-cru': { ciqual: '28800', g: 15 }, // tranche
  chorizo: { ciqual: '30315' },
  'pate-feuilletee': { ciqual: '23424', g: 230 }, // rouleau
  'pate-brisee': { ciqual: '23414', g: 230 },
  'pate-a-pizza': { ciqual: '37001', g: 260 },
  gnocchis: { ciqual: '26264' },
  tofu: { ciqual: '20904' },

  // Crèmerie
  beurre: { ciqual: '16400' },
  lait: { ciqual: '19041', densite: 1.03 }, // demi-écrémé
  'creme-fraiche': { ciqual: '19410' },
  'creme-liquide': { ciqual: '19417' },
  oeuf: { ciqual: '22000', g: 50 },
  'yaourt-nature': { ciqual: '19593', g: 125 },
  'fromage-frais': { ciqual: '12068' },
  'emmental-rape': { ciqual: '12118' },
  parmesan: { ciqual: '12120' },
  mozzarella: { ciqual: '19590', g: 125 }, // boule
  feta: { ciqual: '12066' },
  'chevre-buche': { ciqual: '12812' },
  comte: { ciqual: '12110' },
  reblochon: { ciqual: '12045', g: 450 },
  ricotta: { ciqual: '12071' }, // pas de ricotta dans Ciqual : brousse, fromage frais au lactosérum très proche
  roquefort: { ciqual: '12500' },

  // Épicerie salée
  spaghetti: { ciqual: '9810' },
  'pates-courtes': { ciqual: '9810' },
  tagliatelles: { ciqual: '9821' }, // aux œufs
  lasagnes: { ciqual: '9821' },
  nouilles: { ciqual: '9863' },
  riz: { ciqual: '9100' },
  'riz-risotto': { ciqual: '9100' },
  semoule: { ciqual: '9681' },
  boulgour: { ciqual: '9690' },
  quinoa: { ciqual: '9340' },
  'lentilles-vertes': { ciqual: '20585' },
  'lentilles-corail': { ciqual: '20535' },
  'pois-casses': { ciqual: '20515' },
  tortilla: { ciqual: '7815', g: 40 },
  'lait-coco': { ciqual: '18041' },
  pesto: { ciqual: '11179' },
  chapelure: { ciqual: '7500' },
  noix: { ciqual: '15005' },
  'bouillon-cube': { ciqual: '11174', g: 10 },
  'huile-olive': { ciqual: '17270', densite: 0.92 },
  huile: { ciqual: '17440', densite: 0.92 },
  'huile-sesame': { ciqual: '17400', densite: 0.92 },
  vinaigre: { ciqual: '11220' },
  'vinaigre-balsamique': { ciqual: '11091' },
  'vinaigre-riz': { ciqual: '11018' },
  moutarde: { ciqual: '11013' },
  'sauce-soja': { ciqual: '11104' },
  'sauce-poisson': { ciqual: '11194' },
  'sauce-huitre': { ciqual: '11223' },
  ketchup: { ciqual: '11008' },
  farine: { ciqual: '9436' },
  maizena: { ciqual: '9510' },
  'graines-sesame': { ciqual: '15010' },
  'noix-cajou': { ciqual: '15054' },
  cacahuetes: { ciqual: '15002' },
  'galettes-riz': { ciqual: '9900', g: 9 }, // pas de galettes dans Ciqual : vermicelles de riz secs, même composition
  'vermicelles-riz': { ciqual: '9900' },
  'nouilles-riz': { ciqual: '9900' },
  'pate-curry-vert': { ciqual: null }, // absente de Ciqual ; quelques cuillères, peu de calories

  // Épices et aromates
  sel: { ciqual: null },
  poivre: { ciqual: null },
  laurier: { ciqual: null }, // retiré avant de servir
  'anis-etoile': { ciqual: null },
  cumin: { ciqual: '11042' },
  curry: { ciqual: '11005' },
  'ras-el-hanout': { ciqual: '11005' }, // mélange d'épices proche du curry
  paprika: { ciqual: '11049' },
  curcuma: { ciqual: '11089' },
  cannelle: { ciqual: '11025' },
  muscade: { ciqual: '11048' },
  'piment-espelette': { ciqual: '11088' },
  'herbes-provence': { ciqual: '11060' },
  thym: { ciqual: '11038' },
  origan: { ciqual: '11035' },

  // Conserves
  'tomates-concassees': { ciqual: '20169', g: 400 }, // boîte
  'coulis-tomate': { ciqual: '20260' },
  'concentre-tomate': { ciqual: '20268' },
  'pois-chiches': { ciqual: '20532', g: 250 }, // boîte, égouttés
  'haricots-rouges': { ciqual: '20524', g: 250 },
  'haricots-blancs': { ciqual: '20511', g: 250 },
  mais: { ciqual: '20066', g: 285 },
  thon: { ciqual: '26039', g: 110 },
  olives: { ciqual: '13032' },
  'poivrons-grilles': { ciqual: '20087' }, // poivron rouge, au naturel

  // Sucré, surgelés, boissons
  sucre: { ciqual: '31016' },
  miel: { ciqual: '31008' },
  'petits-pois': { ciqual: '20084' },
  'epinards-surgeles': { ciqual: '20083' },
  'haricots-verts-surgeles': { ciqual: '20070' },
  'vin-blanc': { ciqual: '5215' },
  'vin-rouge': { ciqual: '5214' },
}

/** Code Ciqual → [kcal, protéines, glucides, lipides] pour 100 g. */
/** Correspondances du référentiel et de chaque lot de recettes (export `correspondances` d'un lot, pour ses nouveaux ingrédients). */
export const CORRESPONDANCES: Record<string, Correspondance> = Object.assign(
  {},
  CORRESPONDANCES_REFERENTIEL,
  ...Object.values(LOTS).map((lot) => (lot as { correspondances?: Record<string, Correspondance> }).correspondances ?? {}),
)

const BRUTES = valeurs as unknown as Record<string, [number, number, number, number]>

export function valeursCiqual(code: string): Nutriments | undefined {
  const v = BRUTES[code]
  return v && { kcal: v[0], proteines: v[1], glucides: v[2], lipides: v[3] }
}
