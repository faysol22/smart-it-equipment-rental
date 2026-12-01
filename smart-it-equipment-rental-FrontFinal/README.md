# 💻 IT Park — Frontend Web (Plateforme Hybride Intelligente de Location IT)

> **Application React + TypeScript + Vite** de la plateforme **IT Park** : interface multi-rôles dédiée à la **Location Interne (Employés – Gratuite)** et à la **Location Externe (Clients – Payante)**, avec devis interactif, signature électronique sur Canvas HTML5, paiement Stripe, scanner QR Code et assistant IA.

---

## 📌 À propos du Projet

**IT Park** (*Plateforme Hybride Intelligente de Location des Équipements Informatiques*) réunit deux logiques métiers complémentaires au sein d'une plateforme unique :

- **Axe 1 — Location Interne (Employés)** : Catalogue des équipements, demandes de prêt, validation intelligente selon le score utilisateur, suivi des retours par scan **QR Code** (`html5-qrcode`) et gestion des maintenances/diagnostics.
- **Axe 2 — Location Externe (Clients)** : Parcours client complet — inscription avec vérification d'identité, assistant de réservation en 3 étapes avec calcul de devis temps réel (TVA 2 %, caution 30 % HT), contrat avec **signature électronique manuscrite (Canvas HTML5)**, paiement **Stripe**, téléchargement de factures PDF, gestion des prolongations, pénalités et réclamations.
- **Transversal** : Tableaux de bord décisionnels (BI), scoring de fiabilité (0–100), cycle de vie des équipements et **Chatbot IA (Llama 3 via Ollama + RAG)**.

---

## 🖥️ Espaces Utilisateurs (`src/pages/`)

| Espace | Utilisateur | Fonctionnalités clés |
| :--- | :--- | :--- |
| `client/` | Client Externe | Catalogue, assistant de location, signature de contrat (4 étapes), paiement Stripe, factures, pénalités, contestations & réclamations non-livraison |
| `employee/` | Employé | Catalogue interne, demandes de prêt gratuites, historique personnel & score de fiabilité |
| `it-manager/` | Responsable IT | Validation des demandes internes/externes, scan QR de restitution, tableau de bord des retards, gestion des pénalités, maintenance & cycle de vie (BI) |
| `technician/` | Technicien | Liste des maintenances assignées, rapports d'incident et soumission des diagnostics techniques |
| `admin/` | Administrateur | Gestion des employés, clients, rôles, facturation et supervision globale |
| `shared/` & `auth/` | Tous | Authentification JWT, catalogue partagé, profil, notifications temps réel |

---

## 🛠️ Stack Technique

- **Core** : React 19, TypeScript, Vite, React Router DOM v7
- **UI & Styling** : Tailwind CSS v4, Lucide React, Recharts (graphiques BI)
- **État & Données** : Zustand (auth/store), TanStack React Query, TanStack React Table, Axios (intercepteurs JWT + refresh token)
- **Formulaires & Validation** : React Hook Form + Zod
- **Fonctionnalités spécialisées** :
  - `@stripe/stripe-js` (paiement Stripe Sandbox / Production)
  - `html5-qrcode` (scan QR Code caméra)
  - `jspdf` (export PDF côté client)
  - **Ollama (`llama3`) + RAG** (`ChatBot.tsx` & `ragService.ts`)

---

## ⚙️ Installation & Configuration

### 1. Prérequis
- Node.js 18+ & npm
- Backend `pfe-BackFinal` en cours d'exécution (`http://localhost:8000`)
- *(Optionnel)* Ollama en local avec le modèle `llama3` pour l'assistant Chatbot IA

### 2. Installation des dépendances

```bash
npm install
```

### 3. Variables d'environnement (`.env`)

Copiez `.env.example` vers `.env` et adaptez les valeurs :

```bash
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:8000/api
VITE_WS_URL=ws://localhost:8000
VITE_STRIPE_PUBLIC_KEY=pk_test_your_stripe_publishable_key
VITE_OLLAMA_URL=http://localhost:11434
```

### 4. Scripts disponibles

```bash
# Démarrer le serveur de développement (http://localhost:5173)
npm run dev

# Vérifier les types & compiler pour la production
npm run build

# Lancer ESLint
npm run lint

# Prévisualiser le build de production
npm run preview
```
