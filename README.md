# 旅 Voyage au Japon

Carte interactive des activités du voyage (25 oct. → 14 nov.), visible par tous, modifiable uniquement par l'admin.

## Stack (100 % gratuite)

| Rôle | Techno |
| --- | --- |
| Front | Vite + React 19 + TypeScript |
| Carte | MapLibre GL v6 + tuiles [OpenFreeMap](https://openfreemap.org) (style Positron recoloré « washi », sans clé) |
| Regroupement des pins | supercluster |
| Recherche d'adresse | Nominatim (OpenStreetMap) |
| Base de données + connexion Google | Supabase (offre gratuite) |
| Liens courts Google Maps / TikTok | Supabase Edge Function `resolve-link` |
| Ordre du tracé | dnd-kit (glisser-déposer, tactile OK) |
| Hébergement | GitHub Pages (GitHub Actions) |
| Anti-pause Supabase | GitHub Action tous les 5 jours (se réactive seule : pas de limite des 60 jours) |
| Sauvegarde | GitHub Action chaque dimanche → `backup/*.json` dans le dépôt |

Sans `.env`, le site tourne en **mode démo** avec des données d'exemple.
En local, `http://localhost:5173/?demoadmin` affiche l'interface admin (sans enregistrement possible).

## Structure

```
src/
  App.tsx                  layout, état global
  components/
    MapView.tsx            carte, pins, groupes, hébergements, tracé
    Sheet.tsx              panneau (bottom sheet mobile / sidebar desktop)
    ActivityList.tsx       liste filtrée par zone visible
    Details.tsx            fiches activité / hébergement
    TikTokCarousel.tsx     lecteur TikTok intégré en carrousel
    Forms.tsx              formulaires activité / hébergement
    LocationPicker.tsx     recherche adresse ou lien Google Maps + mini-carte
    RouteEditor.tsx        ordre du tracé
    SettingsPanel.tsx      dates du voyage, catégories
  lib/                     supabase, données, auth, thème, liens, style de carte
supabase/
  migrations/…_init.sql    tables, RLS, catégories par défaut
  functions/resolve-link/  résolution des liens courts
.github/workflows/         déploiement Pages + keep-alive
```

## Mise en place

### 1. Supabase

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. **SQL Editor** : exécute dans l'ordre les fichiers de `supabase/migrations/` :
   `…000_init.sql`, `…001_grants.sql` (droits d'accès de l'API), `…002_priority.sql` (importance),
   `…003_priority_5_stars.sql` (importance sur 5 étoiles), `…004_social.sql` (villes, profils, votes,
   suggestions, commentaires), `…005_friends.sql` (rôle ami),
   `…006_quartier.sql` (catégorie « Quartier à visiter »).
3. Déclare-toi admin (toujours dans le SQL Editor) :
   ```sql
   insert into public.admins (email) values ('ton-adresse@gmail.com');
   ```

### 2. Connexion Google

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → *Créer des identifiants* → *ID client OAuth* → type **Application Web**.
   - URI de redirection autorisée : `https://<ref-projet>.supabase.co/auth/v1/callback`
2. Supabase → **Authentication → Sign In / Providers → Google** : active et colle l'ID client et le secret.
3. Supabase → **Authentication → URL Configuration** :
   - Site URL : `https://<ton-user>.github.io/<nom-du-repo>/`
   - Redirect URLs : ajoute aussi `http://localhost:5173/`

### 3. Fonction `resolve-link` (liens courts)

**Depuis le dashboard (recommandé, aucune installation)** :

1. **Edge Functions → Deploy a new function → Via Editor**, nom : `resolve-link`.
2. Colle le contenu de `supabase/functions/resolve-link/index.ts` → **Deploy function**.
3. Dans les réglages de la fonction, désactive **Enforce JWT verification**
   (la fonction vérifie elle-même que l'appelant est connecté).

À chaque modification de `index.ts`, recolle le code et redéploie.

Ou avec la CLI (bloquée par Smart App Control sur Windows 11, le binaire n'étant pas signé) :

```bash
npx supabase login
npx supabase link --project-ref <ref-projet>   # uniquement l'identifiant, pas l'URL
npx supabase functions deploy resolve-link
```

### 4. En local

```bash
cp .env.example .env.local   # puis remplis URL + clé (Project Settings → API)
npm install
npm run dev
```

### 5. GitHub Pages

1. Pousse le code sur un dépôt **public** (branche `main`).
2. **Settings → Pages → Source** : *GitHub Actions*.
3. **Settings → Secrets and variables → Actions → onglet Variables** : ajoute
   `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique, ce n'est pas un secret).
4. Chaque push sur `main` redéploie. Le keep-alive tourne seul tous les 5 jours
   (lançable à la main dans l'onglet *Actions*).

## Utilisation

- **Connexion** : bouton Google en haut à droite, ouvert à tous. Seuls les emails de la table `admins`
  peuvent ajouter / modifier ; les autres comptes sont visiteurs. Une fois connecté, la photo de profil
  ouvre le menu (Paramètres pour l'admin, Déconnexion).
- **＋** : ajouter une activité ou un hébergement. Le lieu accepte une adresse, un nom de lieu ou un lien Google Maps (même court, depuis l'app mobile).
- **順 Ordre** : glisser-déposer l'ordre du tracé ; les activités hors tracé restent dans « Idées ».
- **線 Tracé** : afficher / masquer le tracé (masqué par défaut).
- **Paramètres** (menu de la photo) : dates du voyage, catégories (emoji, nom, couleur, ordre).
- **◐** : thème Washi / Sakura et mode auto / clair / sombre (mémorisé sur l'appareil).
- **Recherche & Filtres** (en haut de la liste) : par texte, catégorie et importance ; la carte suit.
- **Importance** : de 1 à 5 étoiles ; 5 = Incontournable (étoile dorée sur le pin).
- **Villes** : déduites du lieu (modifiables dans le formulaire) ; idées regroupées par ville, filtre par ville,
  rangée de boutons pour centrer la carte sur une ville. Les activités existantes sont complétées
  automatiquement quand l'admin ouvre le site.
- **Visiteurs connectés** : votent (♥ « Ça me tente ») et commentent.
- **Amis** : l'admin coche qui est « Ami » dans Paramètres → Membres (personnes déjà connectées au
  moins une fois). Seuls les amis voient **＋** pour proposer des activités. Les suggestions restent « en attente », visibles seulement par l'admin et leur auteur, jusqu'à
  validation (✓ Valider / ✕ Refuser dans la fiche).

## Sauvegardes

Chaque dimanche, une tâche exporte les tables dans `backup/` et crée un commit si quelque chose a changé
(lancement manuel possible dans l'onglet *Actions* → *Sauvegarde des données*).
Ces commits sont faits par GitHub : pense à faire `git pull` avant de pousser tes propres changements.

## Performance

Les visiteurs lisent les données via l'API REST (simple `fetch`) : la librairie Supabase et les écrans
d'administration ne sont chargés que pour l'admin. MapLibre et React sont dans des fichiers séparés,
gardés en cache d'un déploiement à l'autre.

## Sécurité

Les profils publics ne contiennent que le nom et la photo Google (jamais l'email).
La clé Supabase dans le front est publique par conception. Les écritures sont bloquées par les
règles RLS : seule une session Google dont l'email est dans `public.admins` peut ajouter, modifier
ou supprimer. La fonction `resolve-link` vérifie aussi que l'appelant est admin ou ami et n'accepte que
des domaines Google / TikTok.
