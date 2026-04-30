# Mutuelle Akounda — Guide de déploiement gratuit

## Architecture
  Votre code → GitHub → Render (hébergement gratuit)
                              ↕
                        MongoDB Atlas (base de données gratuite)

---

## ÉTAPE 1 — Base de données MongoDB Atlas (gratuit)

1. Allez sur https://www.mongodb.com/atlas → "Try Free"
2. Créez un compte → choisissez M0 FREE → Create
3. Database Access → Add New Database User
   - Méthode : Password
   - Nom : akounda-user | Mot de passe : choisissez-en un fort
   - Rôle : "Read and write to any database"
4. Network Access → Add IP Address → "Allow Access from Anywhere" (0.0.0.0/0)
5. Database → Connect → Drivers → Copiez l'URL :
   mongodb+srv://akounda-user:MOT_DE_PASSE@cluster0.xxxxx.mongodb.net/mutuelle-akounda?retryWrites=true&w=majority
   (remplacez <password> par votre vrai mot de passe et ajoutez /mutuelle-akounda avant le ?)
   → Conservez cette URL pour l'étape 3

---

## ÉTAPE 2 — Publier sur GitHub (gratuit)

1. Allez sur https://github.com → créez un compte
2. "+" → "New repository" → Nom : mutuelle-akounda → Private → Create
3. Sur la page du dépôt → "uploading an existing file"
4. Glissez-déposez tous les fichiers (server.js, package.json, .gitignore, public/, etc.)
   !! NE PAS uploader .env ni node_modules/
5. "Commit changes"

---

## ÉTAPE 3 — Déployer sur Render (gratuit)

1. Allez sur https://render.com → "Get Started for Free" → connectez avec GitHub
2. "New +" → "Web Service" → sélectionnez le dépôt mutuelle-akounda
3. Paramètres :
   - Name       : mutuelle-akounda
   - Region     : Frankfurt EU
   - Runtime    : Node
   - Build Cmd  : npm install
   - Start Cmd  : npm start
   - Instance   : Free
4. "Environment Variables" → Add :
   - Key   : MONGO_URI
   - Value : (collez l'URL MongoDB de l'étape 1)
5. "Create Web Service" → attendez ~2 minutes

Votre site sera disponible sur : https://mutuelle-akounda.onrender.com

---

## ASTUCE : Empêcher la mise en veille (UptimeRobot, gratuit)

Le plan gratuit Render met le site en veille après 15 min sans visite.
Solution : https://uptimerobot.com → New Monitor → HTTP(s)
URL : https://mutuelle-akounda.onrender.com | Interval : 5 minutes

---

## Mise à jour du site

Modifiez un fichier sur GitHub (icône crayon) → Render redéploie automatiquement en 1 minute.

---

## Test local

  npm install
  cp .env.example .env   # puis éditez .env avec votre MONGO_URI
  npm start              # → http://localhost:3000
