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
| Anti-pause Supabase | GitHub Action tous les 5 jours |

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
2. **SQL Editor** : colle et exécute `supabase/migrations/20261218000000_init.sql`,
   puis `supabase/migrations/20261218000001_grants.sql` (droits d'accès de l'API).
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
   (la fonction vérifie elle-même que l'appelant est admin).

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

- **Se connecter en admin** : ouvre `https://…/#admin`, bouton *Connexion*. La session reste active ensuite.
- **＋** : ajouter une activité ou un hébergement. Le lieu accepte une adresse, un nom de lieu ou un lien Google Maps (même court, depuis l'app mobile).
- **順 Ordre** : glisser-déposer l'ordre du tracé ; les activités hors tracé restent dans « Idées ».
- **線 Tracé** : afficher / masquer le tracé (masqué par défaut).
- **⚙** : dates du voyage, catégories (emoji, nom, couleur, ordre), déconnexion.
- **◐** : thème auto / clair / sombre.

## Sécurité

La clé Supabase dans le front est publique par conception. Les écritures sont bloquées par les
règles RLS : seule une session Google dont l'email est dans `public.admins` peut ajouter, modifier
ou supprimer. La fonction `resolve-link` vérifie aussi que l'appelant est admin et n'accepte que
des domaines Google / TikTok.
