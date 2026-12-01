# 🖥️ IT Park — Plateforme Hybride Intelligente de Location des Équipements Informatiques

> **Une seule plateforme, deux logiques métiers, gérées intelligemment.**  
> *Gestion Interne Gratuite (Employés) & Location Externe Contractuelle Payante (Clients) — PFE 2026*

---

## 📌 Concept Global

**IT Park** est une plateforme web complète et intelligente permettant à une entreprise de gérer et rentabiliser son parc informatique à travers **deux axes complémentaires** unifiés au sein d'un même système :

1. **Axe 1 — Location Interne (Employés – Gratuite)** : Optimisation de l'utilisation du parc informatique interne avec contrôle des durées, validation intelligente basée sur le score de fiabilité, suivi par QR Code et gestion de la maintenance.
2. **Axe 2 — Location Externe (Clients – Payante)** : Monétisation d'une partie du parc auprès de clients externes (particuliers et entreprises) avec devis dynamique, contrat numérique avec signature électronique manuscrite, paiement Stripe, gestion de caution, facturation automatique et suivi des pénalités.

---

## 🚀 Fonctionnalités Principales

### 🏢 Axe 1 : Location Interne (Employés)
- **Catalogue & Disponibilité temps réel** : Ordinateurs portables, tablettes, projecteurs, équipements réseau, etc., avec fiches techniques, photos et statut en temps réel (`DISPONIBLE`, `RESERVE`, `EN_LOCATION`, `MAINTENANCE`, `HORS SERVICE`).
- **Processus de demande & validation intelligente** :
  - Validation automatique ou manuelle selon la disponibilité et le **score de fiabilité** de l'employé.
  - Calendrier de réservation et détection de conflits.
- **Alertes automatiques (Celery Beat)** : Rappels avant expiration (`48h`, `24h`, `Jour J`) et alertes de retard (`J+1`, `J+3`, `J+7`) via Email et WebSocket (notifications en temps réel).
- **Contrôle physique par QR Code** : Scan QR à la restitution, checklist de validation, upload de photos et mise à jour automatique du statut et du compteur d'utilisation.
- **Maintenance & Diagnostic** : Déclaration d'incidents, génération de rapports de dégradation, workflow technicien (diagnostic, coût, pièces de rechange, garantie) et validation par le Responsable IT.

### 💳 Axe 2 : Location Externe (Clients)
- **Comptes clients vérifiés** : Inscription avec validation d'identité (`CIN`, `Passeport`, `KBIS`), gestion des coordonnées et historique complet.
- **Catalogue & Recommandations IA** : Filtrage avancé, calendrier de disponibilité temps réel et moteur de recommandations sémantiques (`sentence-transformers` + `scikit-learn`).
- **Tarification dynamique & Devis** : Calculateur temps réel avec remises dégressives selon la durée, frais de livraison, **TVA (2 %)** et **caution (30 % HT)**.
- **Contractualisation & Signature électronique** : Assistant en 4 étapes avec lecture du contrat, signature manuscrite sur **Canvas HTML5** (`PNG base64`) et sécurisation par token backend.
- **Paiement en ligne & Facturation automatique** :
  - Paiement sécurisé via **Stripe** (`PaymentIntent` + Webhook) en Dinars Tunisiens (**DT**).
  - Génération automatique de factures PDF (`FACT-YYYYMM-XXXX`) et envoi par email.
- **Suivi financier, Réclamations & Pénalités** :
  - Gestion des retards et dégradations avec calcul automatique des pénalités et reçus PDF.
  - Workflow de contestation de pénalités, demande de prolongation et réclamation pour non-livraison.

### 🧠 Fonctionnalités Innovantes Transversales
- **Système de Scoring Utilisateur (0–100)** : Évaluation continue de la fiabilité (respect des délais, état de restitution, fréquence d'utilisation, communication) influençant les privilèges et alertes d'abus.
- **Gestion du Cycle de Vie & Score d'Obsolescence** : Suivi complet (Acquisition → Location → Maintenance → Reconditionnement → Retrait) avec alertes automatiques lorsque les coûts de maintenance dépassent 50 % de la valeur d'achat.
- **Tableau de Bord Décisionnel (BI & Analytics)** : KPIs opérationnels et financiers, taux d'occupation, équipements sous-exploités, analyse des retards et exports.
- **Assistant Chatbot IA (RAG + Llama 3)** : Chatbot intégré interrogeant les données en direct du catalogue et des tarifs via **Ollama (Llama 3)** avec mode fallback hors-ligne.

---

## 👥 Acteurs & Rôles

| Rôle | Description |
| :--- | :--- |
| **Administrateur (`admin`)** | Gestion globale des utilisateurs, employés, rôles, facturation et configuration |
| **Responsable IT (`responsable_it`)** | Validation des locations internes/externes, scan QR retour, suivi des retards, pénalités, maintenance et BI |
| **Technicien (`technicien`)** | Prise en charge des maintenances planifiées et rédaction des diagnostics techniques |
| **Employé (`employee`)** | Consultation du catalogue interne, soumission de demandes de prêt et suivi du score personnel |
| **Client Externe (`client`)** | Demande de location externe, signature électronique de contrat, paiement Stripe, factures et réclamations |

---

## 🛠️ Stack Technique

| Couche | Technologies utilisées |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, TanStack React Query & Table, Recharts, jsPDF, `html5-qrcode`, `@stripe/stripe-js` |
| **Backend** | Python 3.11, Django 4.2, Django REST Framework, SimpleJWT, Django Channels & Daphne (WebSockets) |
| **Base de données** | PostgreSQL |
| **Tâches asynchrones** | Celery + Celery Beat + Redis |
| **Paiement & PDF** | Stripe API (`PaymentIntent` & Webhooks), ReportLab |
| **IA & Recommandations** | `sentence-transformers`, `scikit-learn`, Ollama (`llama3` + RAG) |

---

## 📁 Structure du Projet

```text
pfe_final/
├── pfe-BackFinal/          # API REST Django, WebSockets, Celery & logique métier
│   ├── apps/
│   │   ├── analytics/          # KPIs, BI & reporting
│   │   ├── authentication/     # JWT, inscription, vérification email OTP, reset password
│   │   ├── catalog/            # Équipements, QR codes, disponibilité, IA recommandations
│   │   ├── location_externe/   # Devis, contrats, signature, Stripe, factures, pénalités
│   │   ├── location_interne/   # Prêts employés, retours QR, diagnostics & maintenance
│   │   ├── notifications/      # Notifications temps réel (Channels) & alertes Celery
│   │   ├── scoring/            # Calcul & historique du score de fiabilité
│   │   └── users/              # Profils, rôles & gestion des utilisateurs
│   └── config/                 # Configuration Django, ASGI, Celery & URLs
│
└── pfe-FrontFinal/         # Application Web React + TypeScript (Vite)
    └── src/
        ├── pages/              # Interfaces par rôle (admin, it-manager, technician, employee, client)
        ├── components/         # Composants UI, ChatBot RAG, DevisCard, Factures
        ├── services/           # Clients Axios & appels API
        ├── hooks/              # WebSockets & calendrier disponibilité
        └── store/              # État global (Zustand)
```

---

## ⚙️ Installation & Démarrage Rapide

### 1. Backend (`pfe-BackFinal`)

```bash
cd pfe-BackFinal
python -m venv venv
# Windows :
venv\Scripts\activate
# Linux / macOS :
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Renseigner vos identifiants PostgreSQL, Stripe, Email et Redis dans .env

python manage.py migrate
python manage.py runserver
```

*(Optionnel — tâches planifiées & WebSockets)* :
```bash
# Celery Worker & Beat (nécessite Redis actif)
celery -A config worker -l info
celery -A config beat -l info
```

### 2. Frontend (`pfe-FrontFinal`)

```bash
cd pfe-FrontFinal
npm install
cp .env.example .env
# Configurer VITE_API_URL, VITE_WS_URL, VITE_STRIPE_PUBLIC_KEY et VITE_OLLAMA_URL

npm run dev
```

L'application frontend est accessible par défaut sur `http://localhost:5173` et l'API backend sur `http://localhost:8000`.
