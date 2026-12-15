import type { Ingredient, Rayon, UniteBase } from './types'

// Référentiel des ingrédients : rayon, unité de comptage, conditionnement vendu,
// présence au placard par défaut et mois de saison (France).

type Options = Omit<Ingredient, 'id' | 'nom' | 'rayon' | 'unite'>

const rayon =
  (r: Rayon) =>
  (id: string, nom: string, unite: UniteBase, options: Options = {}): Ingredient => ({
    id,
    nom,
    rayon: r,
    unite,
    ...options,
  })

const legume = rayon('fruits-legumes')
const boulangerie = rayon('boulangerie')
const boucherie = rayon('boucherie')
const poissonnerie = rayon('poissonnerie')
const cremerie = rayon('cremerie')
const traiteur = rayon('charcuterie-traiteur')
const epicerie = rayon('epicerie-salee')
const sucre = rayon('epicerie-sucree')
const conserve = rayon('conserves')
const surgele = rayon('surgeles')
const boisson = rayon('boissons')

const ETE = [6, 7, 8, 9]
const HIVER = [10, 11, 12, 1, 2, 3]
const botte = { libellePiece: 'botte', conditionnement: { quantite: 1, libelle: 'botte' } }
const boite = (contenu: string) => ({
  libellePiece: 'boîte',
  conditionnement: { quantite: 1, libelle: `boîte de ${contenu}` },
})
const tranche = (nb: number) => ({
  libellePiece: 'tranche',
  conditionnement: { quantite: nb, libelle: `paquet de ${nb} tranches`, libellePluriel: `paquets de ${nb} tranches` },
})

export const INGREDIENTS: Ingredient[] = [
  // ——— Fruits et légumes ———
  legume('ail', 'Ail', 'piece', { libellePiece: 'gousse', conditionnement: { quantite: 10, libelle: 'tête' }, placard: true }),
  legume('oignon', 'Oignon', 'piece'),
  legume('oignon-rouge', 'Oignon rouge', 'piece', { nomPluriel: 'Oignons rouges' }),
  legume('echalote', 'Échalote', 'piece'),
  legume('oignon-nouveau', 'Oignon nouveau', 'piece', { nomPluriel: 'Oignons nouveaux' }),
  legume('carotte', 'Carotte', 'piece'),
  legume('pomme-de-terre', 'Pommes de terre', 'g', { nomPluriel: 'Pommes de terre' }),
  legume('pomme-de-terre-grenaille', 'Pommes de terre grenaille', 'g', {
    nomPluriel: 'Pommes de terre grenaille',
    conditionnement: { quantite: 750, libelle: 'sachet de 750 g' },
  }),
  legume('patate-douce', 'Patate douce', 'g', { nomPluriel: 'Patates douces' }),
  legume('tomate', 'Tomate', 'piece', { saison: ETE }),
  legume('tomate-cerise', 'Tomates cerises', 'g', {
    nomPluriel: 'Tomates cerises',
    conditionnement: { quantite: 250, libelle: 'barquette de 250 g' },
    saison: ETE,
  }),
  legume('courgette', 'Courgette', 'piece', { saison: [5, 6, 7, 8, 9] }),
  legume('aubergine', 'Aubergine', 'piece', { saison: ETE }),
  legume('poivron', 'Poivron', 'piece', { saison: [7, 8, 9, 10] }),
  legume('concombre', 'Concombre', 'piece', { saison: [5, 6, 7, 8, 9] }),
  legume('salade', 'Salade (laitue, batavia…)', 'piece', { nomPluriel: 'Salades', saison: [4, 5, 6, 7, 8, 9, 10] }),
  legume('mache', 'Mâche', 'g', { conditionnement: { quantite: 150, libelle: 'sachet de 150 g' }, saison: HIVER }),
  legume('roquette', 'Roquette', 'g', {
    conditionnement: { quantite: 125, libelle: 'sachet de 125 g' },
    saison: [4, 5, 6, 7, 8, 9, 10],
  }),
  legume('epinards', 'Épinards frais', 'g', {
    nomPluriel: 'Épinards frais',
    conditionnement: { quantite: 500, libelle: 'sachet de 500 g' },
    saison: [3, 4, 5, 9, 10, 11],
  }),
  legume('pousses-epinards', "Pousses d'épinards", 'g', {
    nomPluriel: "Pousses d'épinards",
    conditionnement: { quantite: 100, libelle: 'sachet de 100 g' },
  }),
  legume('brocoli', 'Brocoli', 'piece', { saison: [6, 7, 8, 9, 10, 11] }),
  legume('chou-fleur', 'Chou-fleur', 'piece', { nomPluriel: 'Choux-fleurs', saison: [9, 10, 11, 12, 1, 2, 3, 4] }),
  legume('chou-vert', 'Chou vert', 'piece', { nomPluriel: 'Choux verts', saison: HIVER }),
  legume('chou-rouge', 'Chou rouge', 'piece', { nomPluriel: 'Choux rouges', saison: [9, 10, 11, 12, 1, 2, 3] }),
  legume('poireau', 'Poireau', 'piece', { saison: [9, 10, 11, 12, 1, 2, 3, 4] }),
  legume('celeri-branche', 'Céleri branche', 'piece', {
    libellePiece: 'branche',
    conditionnement: { quantite: 8, libelle: 'pied de céleri', libellePluriel: 'pieds de céleri' },
  }),
  legume('celeri-rave', 'Céleri-rave', 'piece', { nomPluriel: 'Céleris-raves', saison: HIVER }),
  legume('navet', 'Navet', 'piece', { saison: [10, 11, 12, 1, 2, 3, 4, 5] }),
  legume('panais', 'Panais', 'piece', { nomPluriel: 'Panais', saison: HIVER }),
  legume('courge-butternut', 'Courge butternut', 'piece', {
    nomPluriel: 'Courges butternut',
    saison: [9, 10, 11, 12, 1, 2],
  }),
  legume('potiron', 'Potiron', 'g', { saison: [9, 10, 11, 12, 1] }),
  legume('champignon', 'Champignons de Paris', 'g', {
    nomPluriel: 'Champignons de Paris',
    conditionnement: { quantite: 250, libelle: 'barquette de 250 g' },
  }),
  legume('haricots-verts', 'Haricots verts', 'g', { nomPluriel: 'Haricots verts', saison: ETE }),
  legume('fenouil', 'Fenouil', 'piece', { saison: [6, 7, 8, 9, 10, 11] }),
  legume('asperges-vertes', 'Asperges vertes', 'g', {
    nomPluriel: 'Asperges vertes',
    conditionnement: { quantite: 500, libelle: 'botte de 500 g', libellePluriel: 'bottes de 500 g' },
    saison: [4, 5, 6],
  }),
  legume('radis', 'Radis', 'piece', { nomPluriel: 'Radis', ...botte, saison: [3, 4, 5, 6, 7, 8, 9] }),
  legume('endive', 'Endive', 'piece', { saison: [10, 11, 12, 1, 2, 3, 4] }),
  legume('betterave-cuite', 'Betterave cuite', 'piece', { nomPluriel: 'Betteraves cuites' }),
  legume('avocat', 'Avocat', 'piece'),
  legume('citron', 'Citron', 'piece'),
  legume('citron-vert', 'Citron vert', 'piece', { nomPluriel: 'Citrons verts' }),
  legume('pomme', 'Pomme', 'piece', { saison: [9, 10, 11, 12, 1, 2, 3, 4] }),
  legume('poire', 'Poire', 'piece', { saison: [9, 10, 11, 12, 1] }),
  legume('orange', 'Orange', 'piece', { saison: [11, 12, 1, 2, 3, 4] }),
  legume('persil', 'Persil', 'piece', { nomPluriel: 'Persil', ...botte }),
  legume('coriandre', 'Coriandre', 'piece', { nomPluriel: 'Coriandre', ...botte }),
  legume('ciboulette', 'Ciboulette', 'piece', { nomPluriel: 'Ciboulette', ...botte }),
  legume('basilic', 'Basilic', 'piece', { nomPluriel: 'Basilic', ...botte }),
  legume('menthe', 'Menthe', 'piece', { nomPluriel: 'Menthe', ...botte }),
  legume('aneth', 'Aneth', 'piece', { nomPluriel: 'Aneth', ...botte }),
  legume('gingembre', 'Gingembre frais', 'g', {
    nomPluriel: 'Gingembre frais',
    conditionnement: { quantite: 100, libelle: 'morceau' },
  }),
  legume('piment-frais', 'Piment frais', 'piece', { nomPluriel: 'Piments frais' }),

  // ——— Boulangerie ———
  boulangerie('baguette', 'Baguette', 'piece'),
  boulangerie('pain-de-campagne', 'Pain de campagne', 'piece', {
    libellePiece: 'tranche',
    conditionnement: { quantite: 10, libelle: 'pain de campagne', libellePluriel: 'pains de campagne' },
  }),
  boulangerie('pain-de-mie', 'Pain de mie', 'piece', {
    nomPluriel: 'Pain de mie',
    libellePiece: 'tranche',
    conditionnement: { quantite: 14, libelle: 'paquet de pain de mie', libellePluriel: 'paquets de pain de mie' },
  }),
  boulangerie('pain-burger', 'Pain à burger', 'piece', {
    nomPluriel: 'Pains à burger',
    conditionnement: { quantite: 4, libelle: 'paquet de 4', libellePluriel: 'paquets de 4' },
  }),

  // ——— Boucherie, volaille ———
  boucherie('poulet-filet', 'Blanc de poulet', 'g', { nomPluriel: 'Blancs de poulet' }),
  boucherie('poulet-cuisse', 'Cuisse de poulet', 'piece', { nomPluriel: 'Cuisses de poulet' }),
  boucherie('poulet-entier', 'Poulet entier', 'piece', { nomPluriel: 'Poulets entiers' }),
  boucherie('dinde-escalope', 'Escalope de dinde', 'g', { nomPluriel: 'Escalopes de dinde' }),
  boucherie('magret-canard', 'Magret de canard', 'piece', { nomPluriel: 'Magrets de canard' }),
  boucherie('boeuf-hache', 'Bœuf haché', 'g', { nomPluriel: 'Bœuf haché' }),
  boucherie('steak-hache', 'Steak haché', 'piece', { nomPluriel: 'Steaks hachés' }),
  boucherie('boeuf-steak', 'Bœuf à griller (bavette, rumsteck)', 'g', { nomPluriel: 'Bœuf à griller' }),
  boucherie('boeuf-a-braiser', 'Bœuf à braiser (paleron, joue)', 'g', { nomPluriel: 'Bœuf à braiser' }),
  boucherie('boeuf-pot-au-feu', 'Bœuf pour pot-au-feu (gîte, plat de côtes)', 'g', {
    nomPluriel: 'Bœuf pour pot-au-feu',
  }),
  boucherie('veau-blanquette', 'Veau pour blanquette (tendron, épaule)', 'g', { nomPluriel: 'Veau pour blanquette' }),
  boucherie('veau-escalope', 'Escalope de veau', 'g', { nomPluriel: 'Escalopes de veau' }),
  boucherie('agneau-epaule', "Épaule d'agneau désossée", 'g', { nomPluriel: "Épaule d'agneau" }),
  boucherie('agneau-cotelette', "Côtelette d'agneau", 'piece', { nomPluriel: "Côtelettes d'agneau" }),
  boucherie('porc-filet-mignon', 'Filet mignon de porc', 'g', { nomPluriel: 'Filet mignon de porc' }),
  boucherie('porc-cote', 'Côte de porc', 'piece', { nomPluriel: 'Côtes de porc' }),
  boucherie('porc-echine', 'Échine de porc', 'g', { nomPluriel: 'Échine de porc' }),
  boucherie('saucisse-toulouse', 'Saucisse de Toulouse', 'piece', { nomPluriel: 'Saucisses de Toulouse' }),
  boucherie('chair-a-saucisse', 'Chair à saucisse', 'g', { nomPluriel: 'Chair à saucisse' }),

  // ——— Poissonnerie ———
  poissonnerie('saumon-pave', 'Pavé de saumon', 'piece', { nomPluriel: 'Pavés de saumon' }),
  poissonnerie('poisson-blanc', 'Poisson blanc (cabillaud, lieu, merlu)', 'g', { nomPluriel: 'Poisson blanc' }),
  poissonnerie('crevettes', 'Crevettes décortiquées', 'g', { nomPluriel: 'Crevettes décortiquées' }),
  poissonnerie('moules', 'Moules', 'g', { nomPluriel: 'Moules', saison: [7, 8, 9, 10, 11, 12, 1] }),
  poissonnerie('saumon-fume', 'Saumon fumé', 'piece', { nomPluriel: 'Saumon fumé', ...tranche(4) }),

  // ——— Charcuterie, traiteur ———
  traiteur('lardons', 'Lardons', 'g', { conditionnement: { quantite: 200, libelle: 'barquette de 200 g' } }),
  traiteur('jambon-blanc', 'Jambon blanc', 'piece', { nomPluriel: 'Jambon blanc', ...tranche(4) }),
  traiteur('jambon-cru', 'Jambon cru', 'piece', { nomPluriel: 'Jambon cru', ...tranche(6) }),
  traiteur('chorizo', 'Chorizo', 'g', { nomPluriel: 'Chorizo' }),
  traiteur('pate-feuilletee', 'Pâte feuilletée', 'piece', {
    nomPluriel: 'Pâtes feuilletées',
    libellePiece: 'rouleau',
    conditionnement: { quantite: 1, libelle: 'rouleau' },
  }),
  traiteur('pate-brisee', 'Pâte brisée', 'piece', {
    nomPluriel: 'Pâtes brisées',
    libellePiece: 'rouleau',
    conditionnement: { quantite: 1, libelle: 'rouleau' },
  }),
  traiteur('pate-a-pizza', 'Pâte à pizza', 'piece', {
    nomPluriel: 'Pâtes à pizza',
    libellePiece: 'rouleau',
    conditionnement: { quantite: 1, libelle: 'rouleau' },
  }),
  traiteur('gnocchis', 'Gnocchis', 'g', {
    nomPluriel: 'Gnocchis',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  traiteur('tofu', 'Tofu ferme', 'g', { nomPluriel: 'Tofu ferme', conditionnement: { quantite: 200, libelle: 'bloc de 200 g' } }),

  // ——— Crèmerie, frais ———
  cremerie('beurre', 'Beurre', 'g', { conditionnement: { quantite: 250, libelle: 'plaquette de 250 g' }, placard: true }),
  cremerie('lait', 'Lait', 'ml', { conditionnement: { quantite: 1000, libelle: 'bouteille de 1 l' }, placard: true }),
  cremerie('creme-fraiche', 'Crème fraîche épaisse', 'ml', {
    nomPluriel: 'Crème fraîche épaisse',
    conditionnement: { quantite: 200, libelle: 'pot de 20 cl' },
  }),
  cremerie('creme-liquide', 'Crème liquide', 'ml', {
    nomPluriel: 'Crème liquide',
    conditionnement: { quantite: 200, libelle: 'brique de 20 cl' },
  }),
  cremerie('oeuf', 'Œuf', 'piece', { conditionnement: { quantite: 6, libelle: 'boîte de 6', libellePluriel: 'boîtes de 6' } }),
  cremerie('yaourt-nature', 'Yaourt nature', 'piece', {
    nomPluriel: 'Yaourts nature',
    conditionnement: { quantite: 4, libelle: 'pack de 4', libellePluriel: 'packs de 4' },
  }),
  cremerie('fromage-frais', 'Fromage frais (type Saint-Môret)', 'g', {
    nomPluriel: 'Fromage frais',
    conditionnement: { quantite: 150, libelle: 'pot de 150 g' },
  }),
  cremerie('emmental-rape', 'Emmental râpé', 'g', {
    nomPluriel: 'Emmental râpé',
    conditionnement: { quantite: 200, libelle: 'sachet de 200 g' },
  }),
  cremerie('parmesan', 'Parmesan', 'g', { nomPluriel: 'Parmesan', conditionnement: { quantite: 100, libelle: 'morceau de 100 g' } }),
  cremerie('mozzarella', 'Mozzarella', 'piece', {
    libellePiece: 'boule',
    conditionnement: { quantite: 1, libelle: 'boule de 125 g', libellePluriel: 'boules de 125 g' },
  }),
  cremerie('feta', 'Feta', 'g', { conditionnement: { quantite: 200, libelle: 'bloc de 200 g' } }),
  cremerie('chevre-buche', 'Chèvre (bûche)', 'g', {
    nomPluriel: 'Chèvre (bûche)',
    conditionnement: { quantite: 180, libelle: 'bûche de 180 g' },
  }),
  cremerie('comte', 'Comté', 'g', { nomPluriel: 'Comté', conditionnement: { quantite: 200, libelle: 'morceau de 200 g' } }),
  cremerie('reblochon', 'Reblochon', 'piece'),
  cremerie('ricotta', 'Ricotta', 'g', { conditionnement: { quantite: 250, libelle: 'pot de 250 g' } }),

  // ——— Épicerie salée ———
  epicerie('spaghetti', 'Spaghetti', 'g', {
    nomPluriel: 'Spaghetti',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
    placard: true,
  }),
  epicerie('pates-courtes', 'Pâtes courtes (penne, fusilli…)', 'g', {
    nomPluriel: 'Pâtes courtes',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
    placard: true,
  }),
  epicerie('tagliatelles', 'Tagliatelles', 'g', {
    nomPluriel: 'Tagliatelles',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  epicerie('lasagnes', 'Feuilles de lasagne', 'g', {
    nomPluriel: 'Feuilles de lasagne',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  epicerie('nouilles', 'Nouilles chinoises', 'g', {
    nomPluriel: 'Nouilles chinoises',
    conditionnement: { quantite: 250, libelle: 'paquet de 250 g' },
  }),
  epicerie('riz', 'Riz', 'g', { conditionnement: { quantite: 1000, libelle: 'paquet de 1 kg' }, placard: true }),
  epicerie('riz-risotto', 'Riz à risotto (arborio)', 'g', {
    nomPluriel: 'Riz à risotto',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  epicerie('semoule', 'Semoule de couscous', 'g', {
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
    placard: true,
  }),
  epicerie('boulgour', 'Boulgour', 'g', { nomPluriel: 'Boulgour', conditionnement: { quantite: 500, libelle: 'paquet de 500 g' } }),
  epicerie('quinoa', 'Quinoa', 'g', { nomPluriel: 'Quinoa', conditionnement: { quantite: 500, libelle: 'paquet de 500 g' } }),
  epicerie('lentilles-vertes', 'Lentilles vertes', 'g', {
    nomPluriel: 'Lentilles vertes',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  epicerie('lentilles-corail', 'Lentilles corail', 'g', {
    nomPluriel: 'Lentilles corail',
    conditionnement: { quantite: 500, libelle: 'paquet de 500 g' },
  }),
  epicerie('tortilla', 'Tortilla de blé', 'piece', {
    nomPluriel: 'Tortillas de blé',
    conditionnement: { quantite: 8, libelle: 'paquet de 8', libellePluriel: 'paquets de 8' },
  }),
  epicerie('lait-coco', 'Lait de coco', 'ml', {
    nomPluriel: 'Lait de coco',
    conditionnement: { quantite: 400, libelle: 'boîte de 40 cl', libellePluriel: 'boîtes de 40 cl' },
  }),
  epicerie('pesto', 'Pesto', 'g', { nomPluriel: 'Pesto', conditionnement: { quantite: 190, libelle: 'pot de 190 g' } }),
  epicerie('chapelure', 'Chapelure', 'g', { nomPluriel: 'Chapelure', conditionnement: { quantite: 250, libelle: 'paquet de 250 g' } }),
  epicerie('noix', 'Cerneaux de noix', 'g', {
    nomPluriel: 'Cerneaux de noix',
    conditionnement: { quantite: 100, libelle: 'sachet de 100 g' },
  }),
  epicerie('bouillon-cube', 'Bouillon cube (légumes ou volaille)', 'piece', {
    nomPluriel: 'Bouillons cubes',
    libellePiece: 'cube',
    placard: true,
  }),
  epicerie('huile-olive', "Huile d'olive", 'ml', { nomPluriel: "Huile d'olive", placard: true }),
  epicerie('huile', 'Huile neutre (tournesol, colza)', 'ml', { nomPluriel: 'Huile neutre', placard: true }),
  epicerie('huile-sesame', 'Huile de sésame', 'ml', { nomPluriel: 'Huile de sésame', placard: true }),
  epicerie('vinaigre', 'Vinaigre de vin', 'ml', { nomPluriel: 'Vinaigre de vin', placard: true }),
  epicerie('vinaigre-balsamique', 'Vinaigre balsamique', 'ml', { nomPluriel: 'Vinaigre balsamique', placard: true }),
  epicerie('moutarde', 'Moutarde', 'g', { nomPluriel: 'Moutarde', placard: true }),
  epicerie('sauce-soja', 'Sauce soja', 'ml', { nomPluriel: 'Sauce soja', placard: true }),
  epicerie('sel', 'Sel', 'g', { placard: true }),
  epicerie('poivre', 'Poivre', 'g', { nomPluriel: 'Poivre', placard: true }),
  epicerie('farine', 'Farine', 'g', { placard: true }),
  epicerie('maizena', 'Maïzena', 'g', { nomPluriel: 'Maïzena', placard: true }),
  epicerie('cumin', 'Cumin', 'g', { nomPluriel: 'Cumin', placard: true }),
  epicerie('curry', 'Curry en poudre', 'g', { nomPluriel: 'Curry en poudre', placard: true }),
  epicerie('paprika', 'Paprika', 'g', { nomPluriel: 'Paprika', placard: true }),
  epicerie('curcuma', 'Curcuma', 'g', { nomPluriel: 'Curcuma', placard: true }),
  epicerie('cannelle', 'Cannelle', 'g', { nomPluriel: 'Cannelle', placard: true }),
  epicerie('muscade', 'Noix de muscade', 'g', { nomPluriel: 'Noix de muscade', placard: true }),
  epicerie('piment-espelette', "Piment d'Espelette", 'g', { nomPluriel: "Piment d'Espelette", placard: true }),
  epicerie('ras-el-hanout', 'Ras-el-hanout', 'g', { nomPluriel: 'Ras-el-hanout', placard: true }),
  epicerie('herbes-provence', 'Herbes de Provence', 'g', { nomPluriel: 'Herbes de Provence', placard: true }),
  epicerie('thym', 'Thym séché', 'g', { nomPluriel: 'Thym séché', placard: true }),
  epicerie('origan', 'Origan séché', 'g', { nomPluriel: 'Origan séché', placard: true }),
  epicerie('laurier', 'Laurier', 'piece', { nomPluriel: 'Laurier', libellePiece: 'feuille', placard: true }),

  // ——— Conserves ———
  conserve('tomates-concassees', 'Tomates concassées', 'piece', { nomPluriel: 'Tomates concassées', ...boite('400 g') }),
  conserve('coulis-tomate', 'Coulis de tomate', 'g', {
    nomPluriel: 'Coulis de tomate',
    conditionnement: { quantite: 500, libelle: 'brique de 500 g' },
  }),
  conserve('concentre-tomate', 'Concentré de tomate', 'g', {
    nomPluriel: 'Concentré de tomate',
    conditionnement: { quantite: 70, libelle: 'petite boîte de 70 g', libellePluriel: 'petites boîtes de 70 g' },
  }),
  conserve('pois-chiches', 'Pois chiches (boîte)', 'piece', { nomPluriel: 'Pois chiches', ...boite('400 g') }),
  conserve('haricots-rouges', 'Haricots rouges (boîte)', 'piece', { nomPluriel: 'Haricots rouges', ...boite('400 g') }),
  conserve('haricots-blancs', 'Haricots blancs (boîte)', 'piece', { nomPluriel: 'Haricots blancs', ...boite('400 g') }),
  conserve('mais', 'Maïs (boîte)', 'piece', { nomPluriel: 'Maïs', ...boite('300 g') }),
  conserve('thon', 'Thon au naturel (boîte)', 'piece', { nomPluriel: 'Thon au naturel', ...boite('140 g') }),
  conserve('olives', 'Olives noires', 'g', {
    nomPluriel: 'Olives noires',
    conditionnement: { quantite: 150, libelle: 'bocal de 150 g' },
  }),

  // ——— Épicerie sucrée ———
  sucre('sucre', 'Sucre', 'g', { placard: true }),
  sucre('miel', 'Miel', 'g', { nomPluriel: 'Miel', placard: true }),

  // ——— Surgelés ———
  surgele('petits-pois', 'Petits pois surgelés', 'g', {
    nomPluriel: 'Petits pois surgelés',
    conditionnement: { quantite: 1000, libelle: 'sachet de 1 kg' },
  }),
  surgele('epinards-surgeles', 'Épinards hachés surgelés', 'g', {
    nomPluriel: 'Épinards hachés surgelés',
    conditionnement: { quantite: 1000, libelle: 'sachet de 1 kg' },
  }),
  surgele('haricots-verts-surgeles', 'Haricots verts surgelés', 'g', {
    nomPluriel: 'Haricots verts surgelés',
    conditionnement: { quantite: 1000, libelle: 'sachet de 1 kg' },
  }),

  // ——— Boissons ———
  boisson('vin-blanc', 'Vin blanc sec', 'ml', { nomPluriel: 'Vin blanc sec', conditionnement: { quantite: 750, libelle: 'bouteille' } }),
  boisson('vin-rouge', 'Vin rouge', 'ml', { nomPluriel: 'Vin rouge', conditionnement: { quantite: 750, libelle: 'bouteille' } }),
]
