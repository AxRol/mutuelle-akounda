const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs'); // modifié : ajout du support de stockage local JSON
const crypto = require('crypto'); // modifié : générateur d'ID pour le mode local
const multer = require('multer');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data'); // modifié : dossier de stockage local
const CONTENT_FILE = path.join(DATA_DIR, 'content.json'); // modifié : fichier contenu local
const PHOTOS_FILE = path.join(DATA_DIR, 'photos.json'); // modifié : fichier photos local
let useLocalStorage = false; // modifié : bascule si MongoDB indisponible
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mutuelle-akounda'; // valeur par défaut pour lancement local

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Fichier non image'));
    cb(null, true);
  }
});

function ensureDir(dir) { // modifié : crée le dossier data si nécessaire
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath, fallback) { // modifié : lecture JSON robuste
  if (!fs.existsSync(filePath)) return fallback;
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); } catch { return fallback; }
}

function writeJson(filePath, data) { // modifié : écriture JSON formatée
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function generateId() { // modifié : identifiant unique pour le mode local
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function getLocalContent() { // modifié : lecture locale du contenu
  ensureDir(DATA_DIR);
  let doc = readJson(CONTENT_FILE, null);
  if (!doc) { doc = DEFAULT_CONTENT; writeJson(CONTENT_FILE, doc); }
  return doc;
}

async function setLocalContent(updates) { // modifié : mise à jour locale du contenu
  const current = await getLocalContent();
  const merged = { ...current, ...updates };
  writeJson(CONTENT_FILE, merged);
  return merged;
}

async function ensureLocalPhotos() { // modifié : initialisation locale des photos
  ensureDir(DATA_DIR);
  const photos = readJson(PHOTOS_FILE, []);
  writeJson(PHOTOS_FILE, photos);
  return photos;
}

async function getLocalPhotos() { // modifié : lecture locale des photos
  return ensureLocalPhotos();
}

async function getLocalPhotoById(id) { // modifié : récupération locale d'une photo
  const photos = await getLocalPhotos();
  return photos.find((p) => p._id === id);
}

async function saveLocalPhotos(photos) { // modifié : écriture locale des photos
  writeJson(PHOTOS_FILE, photos);
  return photos;
}

// ========== SCHEMAS ==========

// Contenu du site (hero, stats, services, etc.) — PAS de photos ici
const ContentSchema = new mongoose.Schema({}, { strict: false });
const Content = mongoose.model('Content', ContentSchema);

// Photos dans leur propre collection — chaque photo = 1 document
const PhotoSchema = new mongoose.Schema({
  titre:     { type: String, default: 'Photo sans titre' },
  categorie: { type: String, default: '' },
  date:      { type: String, default: '' },
  mimeType:  { type: String, required: true },
  data:      { type: Buffer, required: true },   // stockage binaire natif
  createdAt: { type: Date, default: Date.now }
});
const Photo = mongoose.model('Photo', PhotoSchema);

const DEFAULT_CONTENT = {
  hero: { titre:'Mutuelle Akounda de Sakiaré', sousTitre:'Solidarité · Réflexion · Développement', description:"Ensemble, nous bâtissons un avenir meilleur pour notre village. La Mutuelle Akounda rassemble les fils et filles de Sakiaré autour des valeurs d'entraide et de progrès collectif.", bouton:'Rejoindre la mutuelle' },
  stats: [{ valeur:'120+',label:'Membres actifs'},{ valeur:'2015',label:'Année de fondation'},{ valeur:'35+',label:'Projets réalisés'},{ valeur:'100%',label:'Solidarité'}],
  apropos: { texte:"La Mutuelle Akounda de Sakiaré est une organisation communautaire fondée par les ressortissants du village de Sakiaré.", vision:"Faire de Sakiaré un village modèle de développement solidaire en Afrique.", mission:"Mobiliser les ressources humaines et financières de nos membres pour le bien-être collectif.", valeurs:['Solidarité','Transparence','Engagement','Développement durable'] },
  equipe: [{ nom:'Jean-Baptiste KOUA',poste:'Président',photo:''},{nom:'Marie AKOUNDA',poste:'Secrétaire Générale',photo:''},{nom:'Paul SAKIARÉ',poste:'Trésorier',photo:''}],
  services: [
    { icone:'🤝', titre:'Entraide & Solidarité', description:'Soutien financier aux membres lors des événements familiaux.' },
    { icone:'🏫', titre:'Éducation', description:'Bourses scolaires pour les enfants du village.' },
    { icone:'🏗️', titre:'Infrastructures', description:"Financement de projets d'infrastructure : puits, routes, bâtiments communautaires." },
    { icone:'🌱', titre:'Agriculture & Développement', description:'Appui aux projets agricoles et formation des paysans.' },
    { icone:'🏥', titre:'Santé Communautaire', description:'Participation aux frais médicaux des membres démunis.' },
    { icone:'💰', titre:'Micro-Finance', description:'Accès à des prêts solidaires à taux préférentiels.' }
  ],
  contact: { telephone:'+225 XX XX XX XX', email:'contact@mutuelle-akounda.org', adresse:"Village de Sakiaré, Côte d'Ivoire", whatsapp:'+225 XX XX XX XX', reseaux:{facebook:'#',twitter:'#'} },
  actualites: [{ titre:'Assemblée Générale Annuelle 2025', date:'15 Mars 2025', texte:'La prochaine assemblée générale se tiendra à Sakiaré.', image:'', categorie:'Événements' }]
};

async function getData() {
  if (useLocalStorage) return getLocalContent(); // modifié : mode local si MongoDB non disponible
  let doc = await Content.findOne();
  if (!doc) doc = await Content.create(DEFAULT_CONTENT);
  return doc.toObject();
}
async function setData(updates) {
  if (useLocalStorage) return setLocalContent(updates); // modifié : mode local si MongoDB non disponible
  return Content.findOneAndUpdate({}, { $set: updates }, { new: true, upsert: true });
}

// ========== API CONTENU ==========
app.get('/api/content', async (req, res) => {
  try { res.json(await getData()); } catch(e) { res.status(500).json({error:e.message}); }
});
app.put('/api/hero', async (req, res) => {
  try { const d=await getData(); await setData({hero:{...d.hero,...req.body}}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.put('/api/stats', async (req, res) => {
  try { await setData({stats:req.body}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.put('/api/apropos', async (req, res) => {
  try { const d=await getData(); await setData({apropos:{...d.apropos,...req.body}}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.put('/api/contact', async (req, res) => {
  try { const d=await getData(); await setData({contact:{...d.contact,...req.body}}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});

// EQUIPE
app.post('/api/equipe', async (req, res) => {
  try { const d=await getData(); d.equipe.push(req.body); await setData({equipe:d.equipe}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.put('/api/equipe/:i', async (req, res) => {
  try { const d=await getData(),i=+req.params.i; d.equipe[i]={...d.equipe[i],...req.body}; await setData({equipe:d.equipe}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.delete('/api/equipe/:i', async (req, res) => {
  try { const d=await getData(); d.equipe.splice(+req.params.i,1); await setData({equipe:d.equipe}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});

// SERVICES
app.post('/api/services', async (req, res) => {
  try { const d=await getData(); d.services.push(req.body); await setData({services:d.services}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.put('/api/services/:i', async (req, res) => {
  try { const d=await getData(),i=+req.params.i; d.services[i]={...d.services[i],...req.body}; await setData({services:d.services}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});
app.delete('/api/services/:i', async (req, res) => {
  try { const d=await getData(); d.services.splice(+req.params.i,1); await setData({services:d.services}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});

// ACTUALITES (image stockée en base64 dans le doc contenu — OK car peu nombreuses)
app.post('/api/actualites', upload.single('image'), async (req, res) => {
  try {
    const d=await getData();
    const item={titre:req.body.titre,date:req.body.date,texte:req.body.texte,categorie:req.body.categorie||'',image:''};
    if(req.file) item.image=`data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    d.actualites.unshift(item);
    await setData({actualites:d.actualites});
    res.json({success:true});
  } catch(e){res.status(500).json({error:e.message});}
});
app.delete('/api/actualites/:i', async (req, res) => {
  try { const d=await getData(); d.actualites.splice(+req.params.i,1); await setData({actualites:d.actualites}); res.json({success:true}); } catch(e){res.status(500).json({error:e.message});}
});

// ========== API PHOTOS (collection séparée) ==========

// Lister toutes les photos (métadonnées uniquement, sans les données binaires)
app.get('/api/photos', async (req, res) => {
  try {
    if (useLocalStorage) { // modifié : mode local pour les photos
      const photos = await getLocalPhotos();
      return res.json(photos.map((p) => ({
        _id: p._id,
        titre: p.titre,
        categorie: p.categorie,
        date: p.date,
        imageUrl: `/api/photos/${p._id}/image`
      })));
    }
    const photos = await Photo.find({}, { data: 0, __v: 0 }).sort({ createdAt: -1 });
    res.json(photos.map(p => ({
      _id: p._id,
      titre: p.titre,
      categorie: p.categorie,
      date: p.date,
      imageUrl: `/api/photos/${p._id}/image`   // URL dédiée pour chaque image
    })));
  } catch(e){ res.status(500).json({error:e.message}); }
});

// Servir le binaire d'une photo (avec cache navigateur)
app.get('/api/photos/:id/image', async (req, res) => {
  try {
    if (useLocalStorage) { // modifié : mode local pour l'image
      const photo = await getLocalPhotoById(req.params.id);
      if (!photo) return res.status(404).send('Photo introuvable');
      res.set('Content-Type', photo.mimeType);
      res.set('Cache-Control', 'public, max-age=31536000');  // cache 1 an
      return res.send(Buffer.from(photo.data, 'base64'));
    }
    const photo = await Photo.findById(req.params.id, { data: 1, mimeType: 1 });
    if (!photo) return res.status(404).send('Photo introuvable');
    res.set('Content-Type', photo.mimeType);
    res.set('Cache-Control', 'public, max-age=31536000');  // cache 1 an
    res.send(photo.data);
  } catch(e){ res.status(500).json({error:e.message}); }
});

// Uploader une photo
app.post('/api/photos', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({error:'Aucun fichier reçu'});
    if (useLocalStorage) { // modifié : stockage local des photos
      const photos = await getLocalPhotos();
      const photo = {
        _id: generateId(),
        titre: req.body.titre || 'Photo sans titre',
        categorie: req.body.categorie || '',
        date: req.body.date || new Date().toLocaleDateString('fr-FR', {day:'numeric',month:'long',year:'numeric'}),
        mimeType: req.file.mimetype,
        data: req.file.buffer.toString('base64'),
        createdAt: new Date().toISOString()
      };
      photos.unshift(photo);
      await saveLocalPhotos(photos);
      return res.json({ success: true, id: photo._id });
    }
    const photo = await Photo.create({
      titre:     req.body.titre || 'Photo sans titre',
      categorie: req.body.categorie || '',
      date:      req.body.date || new Date().toLocaleDateString('fr-FR', {day:'numeric',month:'long',year:'numeric'}),
      mimeType:  req.file.mimetype,
      data:      req.file.buffer
    });
    res.json({ success: true, id: photo._id });
  } catch(e){ res.status(500).json({error:e.message}); }
});

// Modifier les métadonnées d'une photo
app.put('/api/photos/:id', async (req, res) => {
  try {
    if (useLocalStorage) { // modifié : mise à jour locale des métadonnées
      const photos = await getLocalPhotos();
      const index = photos.findIndex((p) => p._id === req.params.id);
      if (index === -1) return res.status(404).json({ error: 'Photo introuvable' });
      photos[index] = { ...photos[index], titre: req.body.titre, categorie: req.body.categorie };
      await saveLocalPhotos(photos);
      return res.json({ success: true });
    }
    await Photo.findByIdAndUpdate(req.params.id, { titre:req.body.titre, categorie:req.body.categorie });
    res.json({success:true});
  } catch(e){ res.status(500).json({error:e.message}); }
});

// Supprimer une photo
app.delete('/api/photos/:id', async (req, res) => {
  try {
    if (useLocalStorage) { // modifié : suppression locale de la photo
      const photos = await getLocalPhotos();
      const filtered = photos.filter((p) => p._id !== req.params.id);
      if (filtered.length === photos.length) return res.status(404).json({ error: 'Photo introuvable' });
      await saveLocalPhotos(filtered);
      return res.json({ success: true });
    }
    await Photo.findByIdAndDelete(req.params.id);
    res.json({success:true});
  } catch(e){ res.status(500).json({error:e.message}); }
});

// PAGES
app.get('/admin', (req,res) => res.sendFile(path.join(__dirname,'public','admin.html')));
app.get('/',     (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));

// ========== START ==========
async function start() {
  if (!process.env.MONGO_URI) { console.warn('⚠️ Variable MONGO_URI absente, utilisation de la base locale par défaut'); }
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ MongoDB Atlas connecté');
  } catch(err) {
    console.warn('⚠️ MongoDB inaccessible, bascule en stockage local JSON :', err.message); // modifié : ne bloque pas le démarrage local
    useLocalStorage = true; // modifié : passe en mode local JSON
  }
  app.listen(PORT, () => {
    console.log(`\n🟡 Mutuelle Akounda — http://localhost:${PORT}`);
    console.log(`   Front : http://localhost:${PORT}/`);
    console.log(`   Admin : http://localhost:${PORT}/admin\n`);
    if (useLocalStorage) console.log('   Mode local activé : utilisation de data/*.json');
  });
}
start();
