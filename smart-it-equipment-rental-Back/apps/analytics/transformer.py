# apps/analytics/transformer.py
import hashlib
import logging
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, date
from typing import Optional

from django.utils import timezone
from datetime import timedelta

from .extraction import ExtractionResult

logger = logging.getLogger(__name__)

# ── Configuration BI ──────────────────────────────────────────────────────────
REFERENCE_DAYS         = 365
SOUS_EXPLOITE_THRESHOLD = 30          # % taux utilisation
REMISE_TARIF_PCT       = 15           # recommandation réduction tarifaire
AMORTISSEMENT_MOIS     = 24           # seuil rentabilité sur 2 ans


# ══════════════════════════════════════════════════════════════════════════════
# QUARANTAINE
# ══════════════════════════════════════════════════════════════════════════════

@dataclass
class QuarantineRecord:
    batch_id:  str
    source:    str
    record_id: object
    raison:    str
    timestamp: datetime = field(default_factory=timezone.now)


class QuarantineLog:
    def __init__(self, batch_id: str):
        self.batch_id   = batch_id
        self._records: list[QuarantineRecord] = []

    def add(self, source: str, record_id, raison: str):
        self._records.append(QuarantineRecord(
            batch_id=self.batch_id, source=source,
            record_id=record_id, raison=raison,
        ))

    @property
    def count(self) -> int:
        return len(self._records)

    def summary(self) -> dict:
        result = defaultdict(lambda: defaultdict(int))
        for r in self._records:
            result[r.source][r.raison] += 1
        return {src: dict(reasons) for src, reasons in result.items()}

    def flush(self):
        if self._records:
            logger.warning(
                f"[ETL][QUARANTAINE] batch_id={self.batch_id} "
                f"— {self.count} lignes rejetées — {self.summary()}"
            )
        self._records.clear()


# ══════════════════════════════════════════════════════════════════════════════
# DATA CLEANER
# ══════════════════════════════════════════════════════════════════════════════

class DataCleaner:
    @staticmethod
    def clean_rentals(rentals: list, source: str, quarantine: QuarantineLog) -> tuple[list, dict]:
        if not rentals:
            return [], {"total": 0, "doublons": 0, "invalides": 0, "valides": 0}
        seen: dict = {}
        doublons = 0
        for r in rentals:
            if r.id in seen:
                doublons += 1
                quarantine.add(source, r.id, "doublon")
            else:
                seen[r.id] = r
        valides, invalides = [], 0
        for r in seen.values():
            if not r.date_debut or not r.date_fin:
                invalides += 1
                quarantine.add(source, r.id, "date_manquante")
            elif r.date_fin < r.date_debut:
                invalides += 1
                quarantine.add(source, r.id, "date_incoherente")
            else:
                valides.append(r)
        stats = {"total": len(rentals), "doublons": doublons, "invalides": invalides, "valides": len(valides)}
        logger.debug(f"[DataCleaner] {source} — {stats}")
        return valides, stats

    @staticmethod
    def clean_returns(returns: list, source: str, quarantine: QuarantineLog) -> list:
        valides = []
        for r in returns:
            if not r.date_retour:
                quarantine.add(source, r.id, "date_retour_manquante")
            else:
                valides.append(r)
        return valides

    @staticmethod
    def clean_financials(value) -> Optional[float]:
        if value is None:
            return None
        try:
            result = float(value)
            if result < 0:
                logger.warning(f"[DataCleaner] Valeur négative : {value}")
            return result
        except (TypeError, ValueError):
            return None

    @staticmethod
    def safe_financial(value, default: float = 0.0) -> float:
        result = DataCleaner.clean_financials(value)
        return result if result is not None else default

    @staticmethod
    def handle_null_string(value, default: str = "Inconnu") -> str:
        if value is None or str(value).strip() == "":
            return default
        return str(value).strip()

    @staticmethod
    def generate_row_hash(record_id, date_debut, date_fin, montant=None) -> str:
        key = f"{record_id}_{date_debut}_{date_fin}_{montant}"
        return hashlib.md5(key.encode()).hexdigest()


# ══════════════════════════════════════════════════════════════════════════════
# ETL RUN METRICS
# ══════════════════════════════════════════════════════════════════════════════

@dataclass
class ETLRunMetrics:
    batch_id:           str
    started_at:         datetime
    ended_at:           datetime       = None
    extraction_counts:  dict           = field(default_factory=dict)
    cleaning_stats:     dict           = field(default_factory=dict)
    quarantine_summary: dict           = field(default_factory=dict)
    success:            bool           = True
    error:              str            = None

    @property
    def duration_seconds(self) -> Optional[float]:
        return (self.ended_at - self.started_at).total_seconds() if self.ended_at else None

    @property
    def taux_rejet_global(self) -> float:
        total   = sum(s.get("total",    0) for s in self.cleaning_stats.values())
        rejetes = sum(s.get("doublons", 0) + s.get("invalides", 0) for s in self.cleaning_stats.values())
        return round(rejetes / total * 100, 2) if total > 0 else 0.0

    def log(self):
        logger.info(
            f"[ETL][METRICS] batch_id={self.batch_id} "
            f"| durée={self.duration_seconds}s "
            f"| taux_rejet={self.taux_rejet_global}% "
            f"| success={self.success}"
        )


# ══════════════════════════════════════════════════════════════════════════════
# DATA TRANSFORMER
# ══════════════════════════════════════════════════════════════════════════════

class DataTransformer:
    """
    Transformation complète conforme au cahier des charges Analytics & Pilotage Stratégique.

    Sections couvertes :
      1. performance_interne
         - utilisation_par_equipement  (taux %, ROI, identification sous-exploités)
         - comportement_employes        (retards/dept, durée moy, top 10, équipements demandés)
         - incidents_maintenance        (par type, coût total, MTTR)
      2. financier_externe
         - revenus                      (CA total, par catégorie, moyen, projection +10%)
         - rentabilite                  (marge nette/équip, ROI annuel parc, seuil rentabilité)
         - tresorerie                   (cautions, factures impayées, prévisionnel)
         - penalites                    (total, par type)
      3. sous_exploites                 (liste + analyse_causes + recommandations_automatiques)
      4. analyse_retards                (heatmap mensuelle, corrélation type équip, impact financier)
      5. kpis_strategiques
         - operationnels                (nb locations, taux dispo, taux retour à temps)
         - financiers                   (CA mensuel, panier moyen, TCO)
         - strategiques                 (part CA externe, nouveaux vs récurrents, potentiel croissance)
      6. raw_distributions
      7. etl_meta
    """

    # ══════════════════════════════════════════════════════════════════════════
    # 1. PERFORMANCE INTERNE
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def _utilisation_par_equipement(equipments: list, rentals_internes: list) -> list:
        result = []
        for eq in equipments:
            eq_rentals    = [r for r in rentals_internes if r.equipment_id == eq.id]
            jours_loues   = sum((r.date_fin - r.date_debut).days for r in eq_rentals)
            taux          = round(jours_loues / REFERENCE_DAYS * 100, 1)
            valeur_achat  = DataCleaner.safe_financial(eq.valeur_achat)
            prix_jour     = DataCleaner.safe_financial(eq.prix)
            revenu_estime = prix_jour * jours_loues
            roi           = round(revenu_estime / valeur_achat * 100, 1) if valeur_achat > 0 else 0

            result.append({
                "id":                    eq.id,
                "nom":                   DataCleaner.handle_null_string(eq.nom),
                "categorie":             DataCleaner.handle_null_string(eq.categorie.nom if eq.categorie else None),
                "statut":                eq.statut,
                "prix_jour":             prix_jour,
                "valeur_achat":          valeur_achat,
                "jours_loues":           jours_loues,
                "taux_utilisation_pct":  min(taux, 100),
                "roi_pct":               roi,
                "revenu_estime":         round(revenu_estime, 2),
                "sous_exploite":         taux < SOUS_EXPLOITE_THRESHOLD,
            })
        return sorted(result, key=lambda x: x["taux_utilisation_pct"], reverse=True)

    @staticmethod
    def _comportement_employes(rentals_internes: list, returns: list) -> dict:
        # Index O(1) pour éviter le next() O(n²) original
        returns_by_location = {r.location_id: r for r in returns}

        # Taux de retard par département
        dept_stats: dict = defaultdict(lambda: {"total": 0, "late": 0})
        for ret in returns:
            demandeur = ret.location.demandeur
            dept = "Inconnu"
            if hasattr(demandeur, 'employe_profile') and demandeur.employe_profile:
                dept = DataCleaner.handle_null_string(demandeur.employe_profile.departement)
            dept_stats[dept]["total"] += 1
            if ret.date_retour.date() > ret.location.date_fin:
                dept_stats[dept]["late"] += 1

        delay_rates = {
            dept: round(s["late"] / s["total"] * 100, 1)
            for dept, s in dept_stats.items() if s["total"] > 0
        }

        # Top 10 emprunteurs responsables
        borrowers: dict = defaultdict(lambda: {"count": 0, "late": 0, "jours_total": 0})
        for r in rentals_internes:
            email = DataCleaner.handle_null_string(r.demandeur.email)
            duree = (r.date_fin - r.date_debut).days
            borrowers[email]["count"]      += 1
            borrowers[email]["jours_total"] += duree
            match_ret = returns_by_location.get(r.id)
            if match_ret and match_ret.date_retour.date() > r.date_fin:
                borrowers[email]["late"] += 1

        top_borrowers = sorted(
            [{"email": k, **v} for k, v in borrowers.items()],
            key=lambda x: (x["count"], -x["late"]),
            reverse=True,
        )[:10]

        # Équipements les plus demandés
        most_requested = sorted(
            [{"name": k, "count": v} for k, v in Counter(
                r.equipment.nom for r in rentals_internes
            ).items()],
            key=lambda x: x["count"], reverse=True,
        )[:10]

        total_jours  = sum((r.date_fin - r.date_debut).days for r in rentals_internes)
        avg_duration = round(total_jours / len(rentals_internes), 1) if rentals_internes else 0

        return {
            "delay_rates_by_dept":       delay_rates,
            "average_duration_days":     avg_duration,
            "top_responsible_borrowers": top_borrowers,
            "most_requested_equipments": most_requested,
        }

    @staticmethod
    def _incidents_maintenance(returns: list, maintenance: list) -> dict:
        """
        Incidents + coût total maintenance + MTTR.
        Cahier des charges : nombre d'incidents par type, coût total, MTTR.
        """
        clean_maint = [
            m for m in maintenance
            if m.date_fin and m.date_debut and m.date_fin >= m.date_debut
        ]

        # MTTR (Mean Time To Repair) en heures
        durations_h = [(m.date_fin - m.date_debut).days * 24 for m in clean_maint]
        mttr        = round(sum(durations_h) / len(durations_h), 1) if durations_h else 0

        # Coût total maintenance (somme des coûts si le champ existe)
        cout_total = round(sum(
            DataCleaner.safe_financial(getattr(m, 'cout', None))
            for m in clean_maint
        ), 2)

        # Incidents par type (basés sur l'état du retour)
        incidents_by_type: dict = defaultdict(int)
        for ret in returns:
            if ret.etat in ('reparer', 'hs'):
                label = DataCleaner.handle_null_string(ret.get_etat_display())
                incidents_by_type[label] += 1

        return {
            "incidents_count":           sum(incidents_by_type.values()),
            "incidents_by_type":         dict(incidents_by_type),
            "cout_total_maintenance":    cout_total,
            "mttr_hours":                mttr,
            "maintenance_periods_count": len(clean_maint),
        }

    # ══════════════════════════════════════════════════════════════════════════
    # 2. FINANCIER EXTERNE
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def _revenus(rentals_externes: list) -> dict:
        now             = timezone.now().date()
        thirty_days_ago = now - timedelta(days=30)
        ca_total = ca_30j = 0.0
        ca_cat: dict = defaultdict(float)

        for r in rentals_externes:
            mttc      = DataCleaner.safe_financial(r.montant_ttc)
            ca_total += mttc
            if r.date_debut and r.date_debut >= thirty_days_ago:
                ca_30j += mttc
            for le in r.location_equipements.all():
                cat = DataCleaner.handle_null_string(
                    le.equipement.categorie.nom if le.equipement.categorie else None
                )
                ca_cat[cat] += DataCleaner.safe_financial(le.sous_total)

        n = len(rentals_externes)
        return {
            "ca_total_ttc":              round(ca_total, 2),
            "ca_par_categorie":          {k: round(v, 2) for k, v in ca_cat.items()},
            "revenu_moyen_par_location": round(ca_total / n, 2) if n > 0 else 0,
            "projection_revenus_30j":    round(ca_30j * 1.1, 2),
            "total_locations_externes":  n,
        }

    @staticmethod
    def _rentabilite(rentals_externes: list, all_eq: list, revenus: dict) -> dict:
        """
        Cahier des charges : marge nette par équipement, ROI annuel du parc,
        seuil de rentabilité.
        """
        tco_parc = round(sum(DataCleaner.safe_financial(e.valeur_achat) for e in all_eq), 2)
        ca_total = revenus["ca_total_ttc"]

        # Marge nette par équipement
        # = (revenu estimé - coût amortissement mensuel) / valeur achat
        marge_nette_par_eq = []
        for eq in all_eq:
            valeur_achat  = DataCleaner.safe_financial(eq.valeur_achat)
            prix_jour     = DataCleaner.safe_financial(eq.prix)
            # Jours loués (approximation via locations externes)
            eq_re = [le for r in rentals_externes for le in r.location_equipements.all()
                     if le.equipement_id == eq.id]
            revenu_eq = sum(DataCleaner.safe_financial(le.sous_total) for le in eq_re)
            amort_mensuel = valeur_achat / AMORTISSEMENT_MOIS if valeur_achat > 0 else 0
            marge = round(revenu_eq - amort_mensuel, 2)
            marge_nette_par_eq.append({
                "id":                 eq.id,
                "nom":                DataCleaner.handle_null_string(eq.nom),
                "revenu_genere":      round(revenu_eq, 2),
                "amort_mensuel":      round(amort_mensuel, 2),
                "marge_nette":        marge,
                "rentable":           marge > 0,
            })

        marge_nette_par_eq.sort(key=lambda x: x["marge_nette"], reverse=True)

        return {
            "marge_nette_par_equipement": marge_nette_par_eq,
            "roi_annuel_parc_pct":        round(ca_total / tco_parc * 100, 1) if tco_parc > 0 else 0,
            "seuil_rentabilite_mensuel":  round(tco_parc / AMORTISSEMENT_MOIS, 2),
            "tco_parc_total":             tco_parc,
        }

    @staticmethod
    def _tresorerie(rentals_externes: list, factures: list) -> dict:
        cautions = sum(
            DataCleaner.safe_financial(r.montant_caution)
            for r in rentals_externes
            if r.caution_statut in ('BLOQUE', 'PREAUTHORISE')
        )
        impayees = [f for f in factures if f.statut == 'IMPAYEE']
        emises   = [f for f in factures if f.statut in ('EMISE', 'ENVOYEE')]

        return {
            "cautions_bloquees":          round(cautions, 2),
            "factures_impayees_count":    len(impayees),
            "factures_impayees_montant":  round(sum(DataCleaner.safe_financial(f.montant_ttc) for f in impayees), 2),
            "previsionnel_encaissements": round(sum(DataCleaner.safe_financial(f.montant_ttc) for f in emises), 2),
        }

    @staticmethod
    def _penalites(penalites: list) -> dict:
        total    = sum(DataCleaner.safe_financial(p.montant) for p in penalites)
        by_type: dict = defaultdict(float)
        for p in penalites:
            t = DataCleaner.handle_null_string(getattr(p, 'type_penalite', None))
            by_type[t] += DataCleaner.safe_financial(p.montant)
        return {
            "total_penalites": round(total, 2),
            "penalites_count": len(penalites),
            "by_type":         {k: round(v, 2) for k, v in by_type.items()},
        }

    # ══════════════════════════════════════════════════════════════════════════
    # 3. SOUS-EXPLOITÉS — analyse causes + recommandations
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def _analyser_sous_exploites(utilisation: list, rentals_externes: list) -> list:
        """
        Cahier des charges :
        - Liste avec taux d'utilisation < 30%
        - Analyse des causes (obsolescence, tarif élevé, manque de communication)
        - Recommandations automatiques (réduction tarifaire -15%, retrait catalogue,
          revente ou donation)
        """
        # Prix médian du parc pour détecter les tarifs élevés
        prix_list = [eq["prix_jour"] for eq in utilisation if eq["prix_jour"] > 0]
        prix_median = sorted(prix_list)[len(prix_list) // 2] if prix_list else 0

        # Équipements loués en externe (pour détecter "manque de communication")
        eq_externes_ids = {
            le.equipement_id
            for r in rentals_externes
            for le in r.location_equipements.all()
        }

        result = []
        for eq in utilisation:
            if not eq["sous_exploite"]:
                continue

            causes        = []
            recommandations = []
            taux          = eq["taux_utilisation_pct"]
            prix_jour     = eq["prix_jour"]
            valeur_achat  = eq["valeur_achat"]

            # ── Analyse des causes ────────────────────────────────────────────
            # Cause 1 : Obsolescence (valeur achat élevée mais revenu faible)
            if valeur_achat > 0 and eq["roi_pct"] < 10:
                causes.append({
                    "cause":       "obsolescence",
                    "detail":      f"ROI faible ({eq['roi_pct']}%) malgré valeur d'achat de {valeur_achat}",
                    "confiance":   "haute" if eq["roi_pct"] < 5 else "moyenne",
                })

            # Cause 2 : Tarif élevé (prix > 130% de la médiane)
            if prix_median > 0 and prix_jour > prix_median * 1.3:
                causes.append({
                    "cause":       "tarif_eleve",
                    "detail":      f"Prix/jour {prix_jour} vs médiane parc {round(prix_median, 2)}",
                    "confiance":   "haute",
                })

            # Cause 3 : Manque de communication (peu ou pas de locations externes)
            if eq["id"] not in eq_externes_ids and taux < 10:
                causes.append({
                    "cause":       "manque_communication",
                    "detail":      "Équipement absent des locations externes — pas de visibilité clients",
                    "confiance":   "moyenne",
                })

            # Cause 4 : Taux très faible sans cause claire → sous-utilisation générale
            if not causes:
                causes.append({
                    "cause":       "sous_utilisation_generale",
                    "detail":      f"Taux d'utilisation de {taux}% sans cause identifiée",
                    "confiance":   "faible",
                })

            # ── Recommandations automatiques ─────────────────────────────────
            causes_ids = [c["cause"] for c in causes]

            if "tarif_eleve" in causes_ids:
                nouveau_prix = round(prix_jour * (1 - REMISE_TARIF_PCT / 100), 2)
                recommandations.append({
                    "action":  "reduction_tarifaire",
                    "detail":  f"Réduire le prix de {REMISE_TARIF_PCT}% → {nouveau_prix}/jour",
                    "impact":  "augmentation demande estimée",
                })

            if "obsolescence" in causes_ids:
                recommandations.append({
                    "action":  "retrait_catalogue",
                    "detail":  "Retirer de la location active — planifier remplacement",
                    "impact":  "libère budget maintenance",
                })
                recommandations.append({
                    "action":  "revente_ou_donation",
                    "detail":  "Évaluer valeur résiduelle — revente ou donation association",
                    "impact":  "récupération partielle de la valeur",
                })

            if "manque_communication" in causes_ids:
                recommandations.append({
                    "action":  "promotion_externe",
                    "detail":  "Ajouter au catalogue location externe — campagne ciblée",
                    "impact":  "augmentation visibilité",
                })

            if not recommandations:
                recommandations.append({
                    "action":  "audit_terrain",
                    "detail":  "Analyse terrain requise — état physique et pertinence métier",
                    "impact":  "décision basée sur retour équipe",
                })

            result.append({
                **eq,
                "analyse_causes":          causes,
                "recommandations":         recommandations,
                "priorite_action":         "haute" if taux < 10 else "moyenne",
            })

        return sorted(result, key=lambda x: x["taux_utilisation_pct"])[:10]

    # ══════════════════════════════════════════════════════════════════════════
    # 4. ANALYSE DES RETARDS
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def _analyse_retards(returns: list, rentals_internes: list) -> dict:
        """
        Cahier des charges :
        - Heatmap par mois et utilisateur
        - Corrélation type d'équipement vs taux de retard
        - Impact financier des retards
        """
        now = timezone.now().date()

        # ── Heatmap mensuelle (6 derniers mois × utilisateurs) ───────────────
        heatmap: dict = defaultdict(lambda: defaultdict(int))
        for ret in returns:
            if ret.date_retour.date() > ret.location.date_fin:
                mois     = ret.date_retour.date().strftime("%b %Y")
                email    = DataCleaner.handle_null_string(
                    getattr(ret.location.demandeur, 'email', None)
                )
                heatmap[mois][email] += 1

        heatmap_mensuelle = [
            {"month": mois, "retards_par_user": dict(users)}
            for mois, users in sorted(heatmap.items())
        ]

        # ── Corrélation type d'équipement vs taux de retard ─────────────────
        cat_stats: dict = defaultdict(lambda: {"total": 0, "late": 0})
        for ret in returns:
            cat = "Inconnu"
            if ret.equipment:
                cat = DataCleaner.handle_null_string(
                    ret.equipment.categorie.nom if ret.equipment.categorie else None
                )
            cat_stats[cat]["total"] += 1
            if ret.date_retour.date() > ret.location.date_fin:
                cat_stats[cat]["late"] += 1

        correlation_type = sorted(
            [
                {
                    "categorie":       cat,
                    "total_retours":   s["total"],
                    "retards":         s["late"],
                    "taux_retard_pct": round(s["late"] / s["total"] * 100, 1),
                }
                for cat, s in cat_stats.items() if s["total"] > 0
            ],
            key=lambda x: x["taux_retard_pct"],
            reverse=True,
        )

        # ── Impact financier total ────────────────────────────────────────────
        impact_financier = round(sum(
            DataCleaner.safe_financial(r.equipment.prix if r.equipment else 0)
            * (r.date_retour.date() - r.location.date_fin).days
            for r in returns
            if r.date_retour.date() > r.location.date_fin
        ), 2)

        # Jours de retard moyen
        retards = [r for r in returns if r.date_retour.date() > r.location.date_fin]
        jours_retard_moyen = round(
            sum((r.date_retour.date() - r.location.date_fin).days for r in retards)
            / len(retards), 1
        ) if retards else 0

        return {
            "heatmap_mensuelle":          heatmap_mensuelle,
            "correlation_type_equipement": correlation_type,
            "impact_financier_total":     impact_financier,
            "nb_retards":                 len(retards),
            "jours_retard_moyen":         jours_retard_moyen,
        }

    # ══════════════════════════════════════════════════════════════════════════
    # 5. KPIs STRATÉGIQUES
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def _get_monthly_trends(rentals_internes: list, rentals_externes: list) -> list:
        now    = timezone.now().date()
        trends = []
        for i in range(5, -1, -1):
            m_start = (now.replace(day=1) - timedelta(days=i * 30)).replace(day=1)
            m_next  = (m_start + timedelta(days=32)).replace(day=1)
            rev   = sum(DataCleaner.safe_financial(r.montant_ttc) for r in rentals_externes  if r.date_debut and m_start <= r.date_debut < m_next)
            v_int = sum(1 for r in rentals_internes if r.date_debut and m_start <= r.date_debut < m_next)
            v_ext = sum(1 for r in rentals_externes  if r.date_debut and m_start <= r.date_debut < m_next)
            trends.append({
                "month":          m_start.strftime("%b %Y"),
                "revenue":        round(rev, 2),
                "volume_interne": v_int,
                "volume_externe": v_ext,
                "total_volume":   v_int + v_ext,
            })
        return trends

    @staticmethod
    def _kpis_strategiques(
        clean_ri:        list,
        clean_re:        list,
        clean_ret:       list,
        all_eq:          list,
        revenus:         dict,
        tco_parc:        float,
        users,
    ) -> dict:
        """
        Cahier des charges :
        - KPI Opérationnels : nb locations, taux dispo global (NPS non disponible en DB)
        - KPI Financiers    : CA mensuel vs objectif, panier moyen, TCO
        - KPI Stratégiques  : part CA externe, nouveaux vs récurrents, potentiel croissance
        """
        now               = timezone.now()
        thirty_days_ago   = now - timedelta(days=30)
        ca_externe        = revenus["ca_total_ttc"]
        part_ca_externe   = round(ca_externe / tco_parc * 100, 1) if tco_parc > 0 else 0

        # ── Nouveaux clients vs récurrents ────────────────────────────────────
        # Un client est "récurrent" s'il a fait plus d'une location externe
        clients_count: dict = Counter(r.demandeur_id for r in clean_re)
        nouveaux_clients_30j = users.filter(
            date_creation__gte=thirty_days_ago
        ).count()
        clients_recurrents = sum(1 for v in clients_count.values() if v > 1)
        clients_total      = len(clients_count)
        taux_recurrence    = round(clients_recurrents / clients_total * 100, 1) if clients_total > 0 else 0

        # ── Potentiel de croissance ───────────────────────────────────────────
        # Estimé comme le CA supplémentaire si les sous-exploités atteignaient 50% d'utilisation
        eq_sous_ex = [e for e in all_eq if e.statut == 'DISPONIBLE']
        potentiel_croissance = round(sum(
            DataCleaner.safe_financial(e.prix) * (REFERENCE_DAYS * 0.5)
            for e in eq_sous_ex
        ), 2)

        # ── Évolution panier moyen (tendance 6 mois) ──────────────────────────
        trends = DataTransformer._get_monthly_trends(clean_ri, clean_re)
        paniers = [
            t["revenue"] / t["volume_externe"]
            for t in trends if t["volume_externe"] > 0
        ]
        panier_trend = "hausse" if len(paniers) >= 2 and paniers[-1] > paniers[-2] else \
                       "baisse" if len(paniers) >= 2 and paniers[-1] < paniers[-2] else "stable"

        return {
            "trends": trends,
            "operationnels": {
                "total_locations":             len(clean_ri) + len(clean_re),
                "taux_disponibilite_global_pct": round(
                    len([e for e in all_eq if e.statut == 'DISPONIBLE']) / len(all_eq) * 100, 1
                ) if all_eq else 0,
                "taux_retour_a_temps_pct": round(
                    len([r for r in clean_ret if r.date_retour.date() <= r.location.date_fin])
                    / len(clean_ret) * 100, 1
                ) if clean_ret else 0,
                # NPS non stocké en DB — placeholder pour intégration future
                "taux_satisfaction_nps": None,
            },
            "financiers": {
                "ca_total_ttc":         ca_externe,
                "panier_moyen_externe": revenus["revenu_moyen_par_location"],
                "panier_moyen_tendance": panier_trend,
                "tco_parc_total":       tco_parc,
            },
            "strategiques": {
                "part_ca_externe_pct":    part_ca_externe,
                "nouveaux_clients_30j":   nouveaux_clients_30j,
                "clients_recurrents":     clients_recurrents,
                "clients_total":          clients_total,
                "taux_recurrence_pct":    taux_recurrence,
                "potentiel_croissance":   potentiel_croissance,
            },
        }

    # ══════════════════════════════════════════════════════════════════════════
    # POINT D'ENTRÉE PRINCIPAL
    # ══════════════════════════════════════════════════════════════════════════

    @staticmethod
    def get_combined_stats(extraction: ExtractionResult) -> tuple[dict, ETLRunMetrics]:
        """
        Pipeline complet E→T→ payload.
        Retourne (payload_bi, metrics).
        """
        metrics    = ETLRunMetrics(batch_id=extraction.batch_id, started_at=extraction.extracted_at, extraction_counts=extraction.counts)
        quarantine = QuarantineLog(extraction.batch_id)
        cleaning_stats: dict = {}

        try:
            # ── Nettoyage ────────────────────────────────────────────────────
            clean_ri,  stats_ri = DataCleaner.clean_rentals(extraction.rentals_internes, "rentals_internes", quarantine)
            clean_re,  stats_re = DataCleaner.clean_rentals(extraction.rentals_externes, "rentals_externes", quarantine)
            clean_ret           = DataCleaner.clean_returns(extraction.returns, "returns", quarantine)
            cleaning_stats      = {"rentals_internes": stats_ri, "rentals_externes": stats_re}

            all_eq      = extraction.equipments
            clean_maint = extraction.maintenance
            clean_fact  = extraction.factures
            penalites   = extraction.penalites
            users       = extraction.users

            # ── Pré-agrégats partagés (évite les appels multiples) ────────────
            utilisation = DataTransformer._utilisation_par_equipement(all_eq, clean_ri)
            revenus     = DataTransformer._revenus(clean_re)
            tco_parc    = round(sum(DataCleaner.safe_financial(e.valeur_achat) for e in all_eq), 2)

            # ── Payload BI complet ────────────────────────────────────────────
            payload = {
                "batch_id": extraction.batch_id,

                # 1. Performance interne
                "performance_interne": {
                    "utilisation_par_equipement": utilisation,
                    "comportement_employes":       DataTransformer._comportement_employes(clean_ri, clean_ret),
                    "incidents_maintenance":       DataTransformer._incidents_maintenance(clean_ret, clean_maint),
                },

                # 2. Financier externe
                "financier_externe": {
                    "revenus":    revenus,
                    "rentabilite": DataTransformer._rentabilite(clean_re, all_eq, revenus),
                    "tresorerie": DataTransformer._tresorerie(clean_re, clean_fact),
                    "penalites":  DataTransformer._penalites(penalites),
                },

                # 3. Sous-exploités + causes + recommandations
                "sous_exploites": DataTransformer._analyser_sous_exploites(utilisation, clean_re),

                # 4. Analyse retards (heatmap + corrélation + impact)
                "analyse_retards": DataTransformer._analyse_retards(clean_ret, clean_ri),

                # 5. KPIs stratégiques complets
                "kpis_strategiques": DataTransformer._kpis_strategiques(
                    clean_ri, clean_re, clean_ret, all_eq, revenus, tco_parc, users
                ),

                # 6. Distributions brutes
                "raw_distributions": {
                    "statuts_equipements": {
                        s: len([e for e in all_eq if e.statut == s])
                        for s in set(e.statut for e in all_eq)
                    },
                    "categories_equipements": {
                        c: len([e for e in all_eq if e.categorie and e.categorie.nom == c])
                        for c in set(e.categorie.nom for e in all_eq if e.categorie)
                    },
                },

                # 7. Méta ETL
                "etl_meta": {
                    "extraction_counts": extraction.counts,
                    "cleaning_stats":    cleaning_stats,
                    "quarantine_count":  quarantine.count,
                },
            }

            metrics.ended_at          = timezone.now()
            metrics.cleaning_stats    = cleaning_stats
            metrics.quarantine_summary = quarantine.summary()
            metrics.success           = True

        except Exception as exc:
            metrics.ended_at = timezone.now()
            metrics.success  = False
            metrics.error    = str(exc)
            logger.error(f"[ETL] Échec transformation — batch_id={extraction.batch_id}", exc_info=True)
            raise

        finally:
            quarantine.flush()
            metrics.log()

        return payload, metrics
