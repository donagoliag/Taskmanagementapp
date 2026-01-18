// index.js (ESM)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { nanoid } from 'nanoid';
import * as $rdf from 'rdflib';
import { swaggerUi, specs } from './openapi.js';


// recréer __dirname en ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialiser Express
const app = express();
app.use(cors());
app.use(express.json());

// Servir les fichiers statiques du dossier "public"
app.use(express.static(path.join(__dirname, 'public')));


// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

/**
 * @swagger
 * components:
 *   schemas:
 *     Tache:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           description: IRI unique de la tâche
 *         titre:
 *           type: string
 *           description: Titre de la tâche
 *         description:
 *           type: string
 *           description: Description détaillée de la tâche
 *         dateCreation:
 *           type: string
 *           format: date-time
 *           description: Date de création de la tâche
 *         deadline:
 *           type: string
 *           format: date-time
 *           description: Date et heure d'échéance de la tâche
 *         estTerminee:
 *           type: boolean
 *           description: Indique si la tâche est terminée
 *         statut:
 *           type: string
 *           description: IRI du statut (AFaire, EnCours, Terminee, EnRetard)
 *         priorite:
 *           type: string
 *           description: IRI de la priorité (Urgente, Haute, Moyenne, Basse)
 *         categorie:
 *           type: string
 *           description: IRI de la catégorie (Travail, Etudes, Personnel, Loisirs)
 *         assigneA:
 *           type: string
 *           description: IRI de l'utilisateur assigné
 *         subTasks:
 *           type: array
 *           items:
 *             type: string
 *           description: Liste des IRI des sous-tâches
 *         attachments:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               id:
 *                 type: string
 *               filename:
 *                 type: string
 *               path:
 *                 type: string
 *           description: Liste des pièces jointes
 *         alert:
 *           type: string
 *           enum: [none, due-soon, overdue]
 *           description: Alerte de deadline (none, due-soon si < 24h, overdue si dépassée)
 *
 *     TacheCreate:
 *       type: object
 *       required:
 *         - titre
 *       properties:
 *         titre:
 *           type: string
 *           description: Titre de la tâche
 *           example: "Préparer la présentation"
 *         description:
 *           type: string
 *           description: Description détaillée
 *           example: "Créer les slides pour la réunion du lundi"
 *         deadline:
 *           type: string
 *           format: date-time
 *           description: Date et heure d'échéance
 *           example: "2026-01-25T14:00:00"
 *         categorie:
 *           type: string
 *           enum: [Travail, Etudes, Personnel, Loisirs]
 *           description: Catégorie de la tâche
 *           example: "Travail"
 *         priorite:
 *           type: string
 *           enum: [Urgente, Haute, Moyenne, Basse]
 *           description: Niveau de priorité (auto-calculé si non fourni)
 *           example: "Haute"
 *         statut:
 *           type: string
 *           enum: [AFaire, EnCours, Terminee, EnRetard]
 *           description: Statut initial (auto-calculé si non fourni)
 *           example: "AFaire"
 *         assigneA:
 *           type: string
 *           description: Nom de l'utilisateur assigné
 *           example: "utilisateur1"
 *
 *     TacheUpdate:
 *       type: object
 *       properties:
 *         titre:
 *           type: string
 *         description:
 *           type: string
 *         deadline:
 *           type: string
 *           format: date-time
 *         categorie:
 *           type: string
 *           enum: [Travail, Etudes, Personnel, Loisirs]
 *         priorite:
 *           type: string
 *           enum: [Urgente, Haute, Moyenne, Basse]
 *         statut:
 *           type: string
 *           enum: [AFaire, EnCours, Terminee, EnRetard]
 *         assigneA:
 *           type: string
 *         estTerminee:
 *           type: boolean
 *
 *     StatutUpdate:
 *       type: object
 *       properties:
 *         statut:
 *           type: string
 *           enum: [AFaire, EnCours, Terminee, EnRetard]
 *           description: Nouveau statut de la tâche
 *         estTerminee:
 *           type: boolean
 *           description: Marquer comme terminée ou non
 *
 *     SousTache:
 *       type: object
 *       required:
 *         - titre
 *       properties:
 *         titre:
 *           type: string
 *           description: Titre de la sous-tâche
 *           example: "Créer le slide d'introduction"
 *         description:
 *           type: string
 *           description: Description de la sous-tâche
 *         deadline:
 *           type: string
 *           format: date-time
 *           description: Échéance de la sous-tâche
 *
 *     Error:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           description: Message d'erreur
 */

// Uploads (pièces jointes)
const upload = multer({ dest: path.join(__dirname, 'uploads') });


// RDF setup
const store = $rdf.graph();
const TM = $rdf.Namespace('http://www.example.org/ontologie/gestion-taches#');
const BASE = 'http://www.example.org/ontologie/gestion-taches';
const XSD_DATE = 'http://www.w3.org/2001/XMLSchema#dateTime';
const XSD_BOOL = 'http://www.w3.org/2001/XMLSchema#boolean';

const RDF_DIR = path.join(__dirname, 'rdf');
const DATA_FILE = path.join(RDF_DIR, 'data.ttl');
const ONTO_FILE = path.join(RDF_DIR, 'ontologie.ttl');


// Charger ontologie + données
function loadGraph() {
  const onto = fs.readFileSync(ONTO_FILE, 'utf8');
  $rdf.parse(onto, store, BASE, 'text/turtle');
  if (fs.existsSync(DATA_FILE)) {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    $rdf.parse(data, store, BASE, 'text/turtle');
  }
}
function saveGraph() {
  const ttl = $rdf.serialize(null, store, BASE, 'text/turtle');
  fs.writeFileSync(DATA_FILE, ttl);
}
loadGraph();

// Helpers RDF
function lit(value, datatypeIRI) {
  return datatypeIRI
    ? $rdf.literal(value, $rdf.namedNode(datatypeIRI))
    : $rdf.literal(value);
}
function iriTask(id) { return TM(`Tache_${id}`); }
function iriAttachment(id) { return TM(`Attachment_${id}`); }
function iriFromLocal(localName) { return TM(localName); } // ex: 'AFaire', 'Haute'

// Lecture d’une tâche RDF → JSON
function taskToJSON(t) {
  const get = (p) => store.any(t, TM(p));
  const getNode = (p) => store.any(t, TM(p));
  const titre = get('titre')?.value || '';
  const description = get('description')?.value || '';
  const dateCreation = get('dateCreation')?.value || null;
  const deadline = get('deadline')?.value || null;
  const estTerminee = get('estTerminee')?.value === 'true';
  const statut = getNode('aStatut')?.value || null;
  const priorite = getNode('aPriorite')?.value || null;
  const categorie = getNode('appartientA')?.value || null;
  const assigneA = getNode('assigneA')?.value || null;

  const subTasks = store.each(t, TM('aSousTache'), null).map(n => n.value);
  const attachments = store.each(t, TM('aPieceJointe'), null).map(att => ({
    id: att.value,
    filename: store.any(att, TM('nomFichier'))?.value || null,
    path: store.any(att, TM('cheminFichier'))?.value || null
  }));

  // Alerte calculée
  let alert = 'none';
  if (!estTerminee && deadline) {
    const d = new Date(deadline);
    const diffMs = d.getTime() - Date.now();
    if (diffMs < 0) alert = 'overdue';
    else if (diffMs <= 24 * 60 * 60 * 1000) alert = 'due-soon';
  }

  return {
    id: t.value, titre, description, dateCreation, deadline,
    estTerminee, statut, priorite, categorie, assigneA,
    subTasks, attachments, alert
  };
}

// Règles métier: priorité + statut (portage de ta logique Python)
function autoAssignPriorityAndStatus(tNode) {
  const estTerminee = store.any(tNode, TM('estTerminee'))?.value === 'true';
  const deadlineLit = store.any(tNode, TM('deadline'));
  const deadline = deadlineLit?.value ? new Date(deadlineLit.value) : null;

  let jours_restants = null;
  if (deadline) {
    const diffMs = deadline.getTime() - Date.now();
    jours_restants = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  }

  // Priorité
  let prioriteLocal = 'Moyenne';
  if (jours_restants !== null) {
    if (jours_restants <= 1) prioriteLocal = 'Urgente';
    else if (jours_restants <= 3) prioriteLocal = 'Haute';
    else if (jours_restants <= 7) prioriteLocal = 'Moyenne';
    else prioriteLocal = 'Basse';
  }
  replaceFunctional(tNode, 'aPriorite', iriFromLocal(prioriteLocal));

  // Statut
  let statutLocal = 'AFaire';
  if (estTerminee) statutLocal = 'Terminee';
  else if (jours_restants !== null && jours_restants < 0) statutLocal = 'EnRetard';
  else {
    const current = store.any(tNode, TM('aStatut'))?.value?.split('#')[1];
    statutLocal = current || 'AFaire'; // conserver 'EnCours' si déjà défini
  }
  replaceFunctional(tNode, 'aStatut', iriFromLocal(statutLocal));
}

// Remplacer une valeur fonctionnelle (respecte owl:FunctionalProperty)
function replaceFunctional(tNode, propLocal, objectNodeOrLiteral) {
  store.removeMany(tNode, TM(propLocal), null);
  store.add(tNode, TM(propLocal), objectNodeOrLiteral);
}

// Trouver une tâche par IRI
function findTask(iri) {
  const t = $rdf.namedNode(iri);
  return store.any(t, TM('titre')) ? t : null;
}

// -------------------- ROUTES --------------------


/////////////////////////////////////////////////////////////////////////////////////////
// Liste des tâches (filtres: statut, priorite, categorie, q)
/**
 * @swagger
 * /tasks:
 *   get:
 *     summary: Liste toutes les tâches
 *     description: |
 *       Retourne toutes les tâches avec possibilité de filtrer par statut, priorité, catégorie ou mot-clé.
 *       Les tâches incluent des alertes automatiques basées sur les deadlines:
 *       - `none`: pas d'alerte
 *       - `due-soon`: deadline dans moins de 24h
 *       - `overdue`: deadline dépassée
 *     tags:
 *       - Tâches
 *     parameters:
 *       - in: query
 *         name: statut
 *         schema:
 *           type: string
 *           enum: [AFaire, EnCours, Terminee, EnRetard]
 *         description: Filtrer par statut
 *         example: EnCours
 *       - in: query
 *         name: priorite
 *         schema:
 *           type: string
 *           enum: [Urgente, Haute, Moyenne, Basse]
 *         description: Filtrer par priorité
 *         example: Haute
 *       - in: query
 *         name: categorie
 *         schema:
 *           type: string
 *           enum: [Travail, Etudes, Personnel, Loisirs]
 *         description: Filtrer par catégorie
 *         example: Travail
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Recherche par mot-clé dans le titre ou la description
 *         example: "présentation"
 *     responses:
 *       200:
 *         description: Liste des tâches avec alertes
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Tache'
 */
app.get('/tasks', (req, res) => {
  const { statut, priorite, categorie, q } = req.query;
  const tasks = store.each(null, TM('titre'), null)
    .map(t => taskToJSON(t))
    .filter(t => !statut || (t.statut && t.statut.endsWith(`#${statut}`)))
    .filter(t => !priorite || (t.priorite && t.priorite.endsWith(`#${priorite}`)))
    .filter(t => !categorie || (t.categorie && t.categorie.endsWith(`#${categorie}`)))
    .filter(t => !q || (t.titre.toLowerCase().includes(q.toLowerCase()) || (t.description||'').toLowerCase().includes(q.toLowerCase())));
  res.json(tasks);
});


//////////////////////////////////////////////////////////////////////////////////////////////////
// Récupérer une tâche
/**
 * @swagger
 * /tasks/{id}:
 *   put:
 *     summary: Modifier une tâche existante
 *     description: |
 *       Met à jour les propriétés d'une tâche. La priorité et le statut sont recalculés automatiquement
 *       après la modification si la deadline change.
 *     tags:
 *       - Tâches
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche à modifier
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TacheUpdate'
 *           examples:
 *             exemple1:
 *               summary: Modifier le titre et la deadline
 *               value:
 *                 titre: "Nouveau titre de tâche"
 *                 deadline: "2026-01-30T18:00:00"
 *             exemple2:
 *               summary: Changer la catégorie et la priorité
 *               value:
 *                 categorie: "Personnel"
 *                 priorite: "Basse"
 *     responses:
 *       200:
 *         description: Tâche mise à jour avec succès
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche non trouvée
 *       400:
 *         description: Données invalides
 */
app.get('/tasks/:id', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');
  res.json(taskToJSON(t));
});


///////////////////////////////////////////////////////////////////////////////////////
// Créer une tâche
/**
 * @swagger
 * /tasks:
 *   post:
 *     summary: Créer une nouvelle tâche
 *     description: |
 *       Ajoute une tâche dans le graphe RDF. La priorité et le statut sont automatiquement calculés
 *       en fonction de la deadline si non fournis:
 *       - **Priorité**: Urgente (≤1j), Haute (≤3j), Moyenne (≤7j), Basse (>7j)
 *       - **Statut**: EnRetard (deadline passée), AFaire (par défaut)
 *     tags:
 *       - Tâches
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TacheCreate'
 *           examples:
 *             exemple1:
 *               summary: Tâche de travail avec deadline
 *               value:
 *                 titre: "Finaliser le rapport mensuel"
 *                 description: "Compléter l'analyse des ventes de janvier"
 *                 deadline: "2026-01-22T17:00:00"
 *                 categorie: "Travail"
 *                 assigneA: "marie_dupont"
 *             exemple2:
 *               summary: Tâche personnelle simple
 *               value:
 *                 titre: "Acheter cadeau anniversaire"
 *                 categorie: "Personnel"
 *     responses:
 *       201:
 *         description: Tâche créée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       400:
 *         description: Données invalides
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.post('/tasks', (req, res) => {
  const id = nanoid(8);
  const t = iriTask(id);

  store.add(t, TM('titre'), lit(req.body.titre || 'Sans titre'));
  store.add(t, TM('description'), lit(req.body.description || ''));
  store.add(t, TM('dateCreation'), lit(new Date().toISOString(), XSD_DATE));
  if (req.body.deadline) store.add(t, TM('deadline'), lit(req.body.deadline, XSD_DATE));
  store.add(t, TM('estTerminee'), lit(false, XSD_BOOL));

  // Liens fonctionnels (catégorie, priorité, statut, assigné)
  if (req.body.categorie) replaceFunctional(t, 'appartientA', iriFromLocal(req.body.categorie));
  if (req.body.assigneA) replaceFunctional(t, 'assigneA', iriFromLocal(req.body.assigneA));
  if (req.body.priorite) replaceFunctional(t, 'aPriorite', iriFromLocal(req.body.priorite));
  if (req.body.statut) replaceFunctional(t, 'aStatut', iriFromLocal(req.body.statut));

  // Auto‑assign si non fourni
  autoAssignPriorityAndStatus(t);

  saveGraph();
  res.status(201).json(taskToJSON(t));
});

/////////////////////////////////////////////////////
// Modifier une tâche (titre, description, deadline, statut, priorité, catégorie, assigné)
/**
 * @swagger
 * /tasks/{id}/status:
 *   patch:
 *     summary: Mettre à jour le statut d'une tâche
 *     description: |
 *       Permet de changer le statut ou de marquer une tâche comme terminée.
 *       Le statut peut aussi être automatiquement mis à "EnRetard" si la deadline est dépassée.
 *     tags:
 *       - Statut
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StatutUpdate'
 *           examples:
 *             marquerEnCours:
 *               summary: Marquer en cours
 *               value:
 *                 statut: "EnCours"
 *             marquerTerminee:
 *               summary: Marquer comme terminée
 *               value:
 *                 estTerminee: true
 *     responses:
 *       200:
 *         description: Statut mis à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche non trouvée
 */
app.put('/tasks/:id', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');

  if (req.body.titre !== undefined) replaceFunctional(t, 'titre', lit(req.body.titre));
  if (req.body.description !== undefined) replaceFunctional(t, 'description', lit(req.body.description));
  if (req.body.deadline !== undefined) replaceFunctional(t, 'deadline', lit(req.body.deadline, XSD_DATE));
  if (req.body.categorie !== undefined) replaceFunctional(t, 'appartientA', iriFromLocal(req.body.categorie));
  if (req.body.assigneA !== undefined) replaceFunctional(t, 'assigneA', iriFromLocal(req.body.assigneA));
  if (req.body.priorite !== undefined) replaceFunctional(t, 'aPriorite', iriFromLocal(req.body.priorite));
  if (req.body.statut !== undefined) replaceFunctional(t, 'aStatut', iriFromLocal(req.body.statut));
  if (req.body.estTerminee !== undefined) replaceFunctional(t, 'estTerminee', lit(!!req.body.estTerminee, XSD_BOOL));

  autoAssignPriorityAndStatus(t);
  saveGraph();
  res.json(taskToJSON(t));
});


///////////////////////////////////////////////////////////////////////////////////
// Supprimer une tâche
/**
 * @swagger
 * /tasks/{id}:
 *   delete:
 *     summary: Supprimer une tâche
 *     description: Supprime définitivement une tâche du graphe RDF
 *     tags:
 *       - Tâches
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche à supprimer
 *     responses:
 *       200:
 *         description: Tâche supprimée avec succès
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 *               example: "Tâche supprimée"
 *       404:
 *         description: Tâche non trouvée
 */
app.delete('/tasks/:id', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');
  store.removeMany(t, null, null);
  saveGraph();
  res.send('Tâche supprimée');
});

/////////////////////////////////////////////////////////////////////
// Mettre à jour le statut (terminée / en cours / en retard auto)
/**
 * @swagger
 * /tasks/{id}/status:
 *   patch:
 *     summary: Mettre à jour le statut d'une tâche
 *     description: |
 *       Permet de changer le statut ou de marquer une tâche comme terminée.
 *       Le statut peut aussi être automatiquement mis à "EnRetard" si la deadline est dépassée.
 *     tags:
 *       - Statut
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/StatutUpdate'
 *           examples:
 *             marquerEnCours:
 *               summary: Marquer en cours
 *               value:
 *                 statut: "EnCours"
 *             marquerTerminee:
 *               summary: Marquer comme terminée
 *               value:
 *                 estTerminee: true
 *     responses:
 *       200:
 *         description: Statut mis à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche non trouvée
 */
app.patch('/tasks/:id/status', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');

  const { statut, estTerminee } = req.body;
  if (statut) replaceFunctional(t, 'aStatut', iriFromLocal(statut));
  if (estTerminee !== undefined) replaceFunctional(t, 'estTerminee', lit(!!estTerminee, XSD_BOOL));

  autoAssignPriorityAndStatus(t);
  saveGraph();
  res.json(taskToJSON(t));
});


//////////////////////////////////////////////////////////////////////////////
// Marquer terminée / en cours (raccourcis)
/**
 * @swagger
 * /tasks/{id}/complete:
 *   patch:
 *     summary: Marquer une tâche comme terminée
 *     description: Raccourci pour marquer rapidement une tâche comme terminée (statut = Terminee, estTerminee = true)
 *     tags:
 *       - Statut
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *     responses:
 *       200:
 *         description: Tâche marquée comme terminée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche non trouvée
 */
app.patch('/tasks/:id/complete', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');
  replaceFunctional(t, 'estTerminee', lit(true, XSD_BOOL));
  replaceFunctional(t, 'aStatut', iriFromLocal('Terminee'));
  autoAssignPriorityAndStatus(t);
  saveGraph();
  res.json(taskToJSON(t));
});


////////////////////////////////////////////////////////////
/**
 * @swagger
 * /tasks/{id}/in-progress:
 *   patch:
 *     summary: Marquer une tâche comme en cours
 *     description: Raccourci pour mettre une tâche en cours de réalisation (statut = EnCours, estTerminee = false)
 *     tags:
 *       - Statut
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *     responses:
 *       200:
 *         description: Tâche marquée comme en cours
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche non trouvée
 */
app.patch('/tasks/:id/in-progress', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');
  replaceFunctional(t, 'estTerminee', lit(false, XSD_BOOL));
  replaceFunctional(t, 'aStatut', iriFromLocal('EnCours'));
  autoAssignPriorityAndStatus(t);
  saveGraph();
  res.json(taskToJSON(t));
});


/////////////////////////////////////////////////////////////////////////////////
// Ajouter une sous‑tâche
/**
 * @swagger
 * /tasks/{id}/subtasks:
 *   post:
 *     summary: Ajouter une sous-tâche à une tâche
 *     description: |
 *       Crée une nouvelle sous-tâche liée à la tâche parent.
 *       La sous-tâche hérite automatiquement de la catégorie du parent si non spécifiée.
 *     tags:
 *       - Sous-tâches
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche parent
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SousTache'
 *           examples:
 *             exemple1:
 *               summary: Sous-tâche simple
 *               value:
 *                 titre: "Relire le document"
 *             exemple2:
 *               summary: Sous-tâche avec deadline
 *               value:
 *                 titre: "Valider avec l'équipe"
 *                 description: "Organiser une réunion de validation"
 *                 deadline: "2026-01-24T10:00:00"
 *     responses:
 *       201:
 *         description: Sous-tâche créée et liée à la tâche parent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 parent:
 *                   type: string
 *                   description: IRI de la tâche parent
 *                 child:
 *                   $ref: '#/components/schemas/Tache'
 *       404:
 *         description: Tâche parent non trouvée
 */
app.post('/tasks/:id/subtasks', (req, res) => {
  const parent = findTask(req.params.id);
  if (!parent) return res.status(404).send('Tâche parent non trouvée');

  const id = nanoid(8);
  const child = iriTask(id);
  store.add(child, TM('titre'), lit(req.body.titre || 'Sous‑tâche'));
  store.add(child, TM('description'), lit(req.body.description || ''));
  store.add(child, TM('dateCreation'), lit(new Date().toISOString(), XSD_DATE));
  if (req.body.deadline) store.add(child, TM('deadline'), lit(req.body.deadline, XSD_DATE));
  store.add(child, TM('estTerminee'), lit(false, XSD_BOOL));

  // Hériter éventuellement de la catégorie/priorité du parent
  const parentCat = store.any(parent, TM('appartientA'));
  if (parentCat) replaceFunctional(child, 'appartientA', parentCat);

  autoAssignPriorityAndStatus(child);

  // Lier parent → enfant
  store.add(parent, TM('aSousTache'), child);

  saveGraph();
  res.status(201).json({ parent: parent.value, child: taskToJSON(child) });
});


//////////////////////////////////////////////////////////////////////////////////
// Ajouter une pièce jointe
/**
 * @swagger
 * /tasks/{id}/attachments:
 *   post:
 *     summary: Ajouter une pièce jointe à une tâche
 *     description: Upload un fichier et l'attache à la tâche spécifiée (PDF, images, documents...)
 *     tags:
 *       - Pièces jointes
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Fichier à joindre à la tâche
 *     responses:
 *       201:
 *         description: Pièce jointe ajoutée avec succès
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Pièce jointe ajoutée"
 *                 attachment:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     filename:
 *                       type: string
 *       404:
 *         description: Tâche non trouvée
 */
app.post('/tasks/:id/attachments', upload.single('file'), (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');

  const att = iriAttachment(nanoid(8));
  store.add(t, TM('aPieceJointe'), att);
  store.add(att, TM('nomFichier'), lit(req.file.originalname));
  store.add(att, TM('cheminFichier'), lit(req.file.path));

  saveGraph();
  res.status(201).json({ message: 'Pièce jointe ajoutée', attachment: { id: att.value, filename: req.file.originalname } });
});


//////////////////////////////////////////////////////////////////////////////
// Supprimer une pièce jointe
/**
 * @swagger
 * /tasks/{id}/attachments/{attId}:
 *   delete:
 *     summary: Supprimer une pièce jointe
 *     description: Supprime une pièce jointe d'une tâche
 *     tags:
 *       - Pièces jointes
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la tâche
 *       - in: path
 *         name: attId
 *         required: true
 *         schema:
 *           type: string
 *         description: IRI de la pièce jointe à supprimer
 *     responses:
 *       200:
 *         description: Pièce jointe supprimée
 *         content:
 *           text/plain:
 *             schema:
 *               type: string
 *               example: "Pièce jointe supprimée"
 *       404:
 *         description: Tâche ou pièce jointe non trouvée
 */
app.delete('/tasks/:id/attachments/:attId', (req, res) => {
  const t = findTask(req.params.id);
  if (!t) return res.status(404).send('Tâche non trouvée');

  const attNode = $rdf.namedNode(req.params.attId);
  store.removeMany(t, TM('aPieceJointe'), attNode);
  store.removeMany(attNode, null, null);

  saveGraph();
  res.send('Pièce jointe supprimée');
});


// Démarrer le serveur (Render utilise process.env.PORT)
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});

