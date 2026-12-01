# ⚙️ IT Park — Backend API (Plateforme Hybride Intelligente de Location IT)

> **Backend Django REST Framework** de la plateforme **IT Park** : gestion unifiée de la **Location Interne (Employés – Gratuite)** et de la **Location Externe (Clients – Payante)**, avec scoring utilisateur, gestion du cycle de vie, notifications temps réel et facturation automatisée.

---

## 📌 À propos du Projet

**IT Park** (*Plateforme Hybride Intelligente de Location des Équipements Informatiques*) repose sur un concept central :  
**Une seule plateforme, deux logiques métiers, gérées intelligemment.**

- **Axe 1 — Location Interne (Employés)** : Optimisation du parc interne, validation automatique ou manuelle basée sur le score de fiabilité, rappels d'expiration et de retard automatisés, restitution par scan **QR Code** et workflow de maintenance/diagnostic technique.
- **Axe 2 — Location Externe (Clients)** : Monétisation du parc auprès de clients vérifiés avec tarification dynamique, calcul de devis (TVA 2 %, caution 30 % HT), signature électronique manuscrite, paiement **Stripe**, génération automatique de factures PDF (`FACT-YYYYMM-XXXX`), pénalités et réclamations.
- **Modules Transversaux** : Scoring de fiabilité (0–100), suivi du cycle de vie & score d'obsolescence, tableaux de bord BI/Analytics et moteur de recommandations IA.

---

## 🧱 Architecture & Modules (`apps/`)

| Application | Rôle & Responsabilités | Préfixe API |
| :--- | :--- | :--- |
| `authentication` | Authentification JWT (`SimpleJWT`), inscription, vérification email OTP, réinitialisation mot de passe | `/api/auth/` |
| `users` | Modèle `User` personnalisé, rôles (`admin`, `responsable_it`, `technicien`, `employee`, `client`), profils & permissions | `/api/users/` |
| `catalog` | Catalogue des équipements, génération QR Code, disponibilité temps réel, WebSockets, recommandations IA (`sentence-transformers`) | `/api/catalogue/` |
| `location_interne` | Demandes de prêt employé, validation intelligente, retours par QR Code, rapports de dégradation & diagnostics techniciens | `/api/locationinterne/` |
| `location_externe` | Devis dynamique, contrats, signature électronique sécurisée par token, Stripe (`PaymentIntent` & Webhook), factures PDF, pénalités, contestations, prolongations & réclamations | `/api/location_externe/` |
| `scoring` | Calcul continu du score utilisateur (0–100), historique et règles d'impact sur les locations | `/api/scoring/` |
| `notifications` | Notifications In-App en temps réel (Django Channels), emails HTML et tâches planifiées Celery Beat (expirations `48h/24h/Jour J`, retards `J+1/J+3/J+7`) | `/api/notifications/` |
| `analytics` | KPIs opérationnels & financiers, taux d'utilisation, analyse des retards et reporting décisionnel | `/api/analytics/` |

---

## 🛠️ Stack Technique

- **Framework** : Python 3.11, Django 4.2, Django REST Framework
- **Authentification** : JWT (`djangorestframework-simplejwt` avec rotation & blacklist)
- **Temps réel** : Django Channels + Daphne (ASGI / WebSockets)
- **Base de données** : PostgreSQL (`psycopg2-binary`)
- **Tâches planifiées** : Celery + Celery Beat + Redis
- **Paiement & Documents** : Stripe API, ReportLab (PDF factures, contrats, reçus de pénalités), `qrcode`
- **IA & Recommandations** : `sentence-transformers`, `scikit-learn`, `pandas`, `numpy`

---

## ⚙️ Installation & Configuration

### 1. Prérequis
- Python 3.11+
- PostgreSQL
- Redis *(requis pour Celery & tâches planifiées)*

### 2. Installation des dépendances

```bash
python -m venv venv
# Windows :
venv\Scripts\activate
# Linux / macOS :
source venv/bin/activate

pip install -r requirements.txt
```

### 3. Variables d'environnement (`.env`)

Copiez le modèle `.env.example` vers `.env` puis renseignez vos paramètres :

```bash
cp .env.example .env
```

Variables principales dans `.env` :
- **Django** : `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`
- **PostgreSQL** : `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`
- **Stripe** : `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Email SMTP** : `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`
- **CORS & Celery** : `CORS_ALLOWED_ORIGINS`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`

### 4. Base de données & Lancement

```bash
python manage.py migrate
python manage.py check
python manage.py runserver
```

Pour exécuter les tâches planifiées (alertes d'expiration, retards, maintenance, recalcul des recommandations) :

```bash
celery -A config worker -l info
celery -A config beat -l info
```

### 5. Tests

```bash
pytest
```
