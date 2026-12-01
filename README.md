# 🖥️ IT Park — Smart IT Equipment Rental Platform

> **Une plateforme intelligente de gestion et de location d'équipements informatiques.**  
> Gestion interne des équipements pour les employés et location externe pour les clients — **Projet de Fin d'Études (PFE), 2026**.

---

## 📌 Présentation du Projet

**IT Park** est une application web de gestion de parc informatique qui centralise la gestion, la réservation, la location et le suivi des équipements informatiques.

La plateforme repose sur deux axes complémentaires :

- **Location interne (Employés)** : gestion des prêts d'équipements destinés aux employés, avec suivi des réservations, validation des demandes, retours et maintenance.
- **Location externe (Clients)** : location d'équipements à des clients particuliers ou professionnels, avec devis, contrats, paiement, facturation et gestion des pénalités.

L'objectif est d'optimiser l'utilisation du parc informatique, d'améliorer le suivi des équipements et de simplifier les processus de gestion grâce à des fonctionnalités intelligentes et automatisées.

---

## 🚀 Fonctionnalités

### 🏢 1. Gestion des Locations Internes

- Catalogue des équipements avec fiches techniques, images et disponibilité.
- Gestion des demandes de prêt et des réservations.
- Validation automatique ou manuelle des demandes selon les règles métier et le score de fiabilité.
- Gestion des durées de prêt et détection des conflits de réservation.
- Notifications et rappels automatiques concernant les échéances et les retards.
- Retour des équipements avec contrôle via QR Code.
- Checklist de restitution et possibilité d'ajouter des photos.
- Déclaration et suivi des incidents.
- Gestion de la maintenance et des diagnostics techniques.

### 💳 2. Gestion des Locations Externes

- Inscription et gestion des comptes clients.
- Vérification des documents d'identité et des informations client.
- Catalogue des équipements avec disponibilité.
- Système de recommandations d'équipements.
- Génération de devis selon la durée et les conditions de location.
- Gestion des remises, frais de livraison, TVA et caution.
- Génération et gestion des contrats de location.
- Signature électronique manuscrite.
- Paiement en ligne via Stripe.
- Génération automatique des factures PDF.
- Gestion des retards, pénalités et dégradations.
- Gestion des demandes de prolongation et des contestations.

### 🧠 3. Fonctionnalités Intelligentes

- **Score de fiabilité utilisateur** : évaluation du comportement de l'utilisateur selon différents critères liés aux locations et aux restitutions.
- **Système de recommandation** : suggestion d'équipements adaptés aux besoins des clients.
- **Gestion du cycle de vie des équipements** : suivi des équipements de leur acquisition jusqu'à leur retrait.
- **Analyse décisionnelle** : tableau de bord contenant des indicateurs de performance et des statistiques.
- **Assistant chatbot IA** : assistant permettant d'interagir avec les informations de la plateforme et d'obtenir des réponses à partir des données disponibles.

---

## 👥 Acteurs & Rôles

| Rôle | Responsabilités |
|---|---|
| **Administrateur** | Gestion des utilisateurs, rôles, configuration et administration globale de la plateforme. |
| **Responsable IT** | Gestion du parc, validation des demandes, suivi des locations, retours, pénalités et maintenance. |
| **Technicien** | Diagnostic des incidents, suivi des interventions et gestion de la maintenance. |
| **Employé** | Consultation du catalogue interne, demandes de prêt et suivi des locations. |
| **Client externe** | Consultation du catalogue, demandes de location, contrats, paiements, factures et réclamations. |

---

## 🛠️ Technologies Utilisées

### Frontend

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- TanStack React Query
- TanStack Table
- Recharts
- jsPDF
- HTML5 QR Code
- Stripe.js

### Backend

- Python 3.11
- Django
- Django REST Framework
- SimpleJWT
- Django Channels
- Daphne

### Base de Données & Services

- PostgreSQL
- Redis
- Celery
- Celery Beat

### Intelligence Artificielle

- Sentence Transformers
- Scikit-learn
- Ollama
- Llama 3
- Retrieval-Augmented Generation (RAG)

### Autres

- Stripe API
- ReportLab
- WebSockets
- Git & GitHub

---

## 🏗️ Architecture du Projet

```text
smart-it-equipment-rental/
│
├── smart-it-equipment-rental-Back/
│   ├── apps/
│   │   ├── analytics/
│   │   ├── authentication/
│   │   ├── catalog/
│   │   ├── location_externe/
│   │   ├── location_interne/
│   │   ├── notifications/
│   │   ├── scoring/
│   │   └── users/
│   │
│   └── config/
│       ├── settings/
│       ├── urls.py
│       ├── asgi.py
│       └── celery.py
│
├── smart-it-equipment-rental-FrontFinal/
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── services/
│       ├── hooks/
│       └── store/
│
├── .gitignore
└── README.md
```

---

## ⚙️ Installation & Configuration

### Prérequis

Avant de lancer le projet, assurez-vous d'avoir installé :

- Python 3.11
- Node.js et npm
- PostgreSQL
- Redis (pour les tâches asynchrones et les notifications)

### 1️⃣ Installation du Backend

```bash
cd smart-it-equipment-rental-Back

# Création de l'environnement virtuel
python -m venv venv
```

**Windows (PowerShell)**

```powershell
venv\Scripts\Activate
```

**Linux / macOS**

```bash
source venv/bin/activate
```

Installation des dépendances :

```bash
pip install -r requirements.txt
```

Configuration des variables d'environnement :

```bash
cp .env.example .env
```

Configurez les variables nécessaires dans le fichier `.env` (base de données, email, Stripe, Redis et autres services).

Initialisation de la base de données et démarrage du serveur :

```bash
python manage.py migrate
python manage.py runserver
```

Le backend sera accessible à l'adresse :

```text
http://127.0.0.1:8000/
```

### 2️⃣ Installation du Frontend

Dans un nouveau terminal :

```bash
cd smart-it-equipment-rental-FrontFinal

npm install
```

Configurez les variables d'environnement du frontend dans votre fichier `.env`, selon la configuration du projet.

Lancement de l'application :

```bash
npm run dev
```

Le frontend sera accessible à l'adresse :

```text
http://localhost:5173/
```

### 3️⃣ Services Asynchrones (Optionnel)

Pour les tâches planifiées, les notifications et les fonctionnalités nécessitant Celery et Redis, lancez Redis puis exécutez :

**Celery Worker**

```bash
celery -A config worker -l info
```

**Celery Beat**

```bash
celery -A config beat -l info
```

> Ces services nécessitent une configuration Redis fonctionnelle et une configuration Celery adaptée au projet.

---

## 🔐 Sécurité

- Les informations sensibles doivent être configurées dans des variables d'environnement.
- Les fichiers `.env` ne doivent jamais être publiés sur GitHub.
- Les documents personnels et fichiers uploadés par les utilisateurs ne doivent pas être inclus dans le dépôt public.
- Les clés API, mots de passe et identifiants doivent rester privés.

---

## 🎓 Contexte Académique

Projet de Fin d'Études (PFE) — 2026

Développement d'une plateforme web intelligente de gestion et de location d'équipements informatiques, combinant technologies web modernes, automatisation et intelligence artificielle.

---

## 👨‍💻 Auteur

Développé dans le cadre d'un Projet de Fin d'Études.

