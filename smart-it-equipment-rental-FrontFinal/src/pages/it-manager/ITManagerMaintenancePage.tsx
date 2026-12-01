import React, { useState, useEffect, useCallback } from "react";
import {
  Wrench, AlertTriangle, CheckCircle2, XCircle, Clock, RefreshCw,
  TrendingUp, Archive, RotateCcw, Eye, ChevronDown, ChevronUp,
  DollarSign, MessageSquare, User, Calendar, Filter, Search
} from "lucide-react";
import apiClient from "@/lib/apiClient";

// ─── Types ────────────────────────────────────────────────────────────────────
interface RapportIT {
  id: number;
  equipement_nom: string;
  equipement_id: number;
  valeur_achat: number;
  etat_initial: string;
  statut: string;
  date_generation: string;
  cout_intervention: number;
  recommandation_technicien: string;
  statut_apres_reparation: string | null;
  diagnostic: string;
  technicien_nom: string;
  total_cout_equipement: number;
  seuil_alerte_pct: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getAlertLevel(pct: number): { color: string; bg: string; border: string; label: string } {
  if (pct >= 75) return { color: "#dc2626", bg: "#fef2f2", border: "#fecaca", label: "Critique" };
  if (pct >= 50) return { color: "#d97706", bg: "#fffbeb", border: "#fed7aa", label: "Attention" };
  return { color: "#059669", bg: "#f0fdf4", border: "#bbf7d0", label: "Normal" };
}

function getStatutConfig(statut: string) {
  switch (statut) {
    case "soumis":   return { label: "Soumis",   color: "#6366f1", bg: "#eef2ff", icon: Clock };
    case "valide":   return { label: "Validé",   color: "#059669", bg: "#f0fdf4", icon: CheckCircle2 };
    case "rejete":   return { label: "Rejeté",   color: "#dc2626", bg: "#fef2f2", icon: XCircle };
    case "brouillon":return { label: "Brouillon",color: "#94a3b8", bg: "#f8fafc", icon: Clock };
    default:         return { label: statut,      color: "#64748b", bg: "#f8fafc", icon: Clock };
  }
}

function getStatutReparation(s: string | null) {
  if (s === "reussi")    return { label: "✅ Réussie",   color: "#059669" };
  if (s === "echoue")    return { label: "❌ Échouée",   color: "#dc2626" };
  if (s === "temporaire")return { label: "⚠️ Temporaire", color: "#d97706" };
  return null;
}

// ─── API calls ────────────────────────────────────────────────────────────────
const fetchRapports = (statuts: string[]) => {
  const params = statuts.map(s => `statut=${s}`).join("&");
  return apiClient.get<RapportIT[]>(`/locationinterne/maintenance/rapports/all/?${params}`);
};

const validerRapport = (id: number, decision: "valide" | "rejete", action?: string) =>
  apiClient.patch(`/locationinterne/maintenance/rapports/${id}/valider/`, { decision, action });

// ─── Component ────────────────────────────────────────────────────────────────
export default function ITManagerMaintenancePage() {
  const [rapports, setRapports]     = useState<RapportIT[]>([]);
  const [loading, setLoading]       = useState(true);
  const [filter, setFilter]         = useState<string>("all");
  const [search, setSearch]         = useState("");
  const [expanded, setExpanded]     = useState<number | null>(null);
  const [actionLoading, setAction]  = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchRapports(["soumis", "brouillon", "valide", "rejete"])
      .then(r => setRapports(Array.isArray(r.data) ? r.data : []))
      .catch(() => setRapports([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = rapports.filter(r => {
    const matchFilter = filter === "all" || r.statut === filter || (filter === "alerte" && r.seuil_alerte_pct >= 50);
    const matchSearch = !search || r.equipement_nom.toLowerCase().includes(search.toLowerCase()) || r.technicien_nom.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const alerteCount = rapports.filter(r => r.seuil_alerte_pct >= 50).length;
  const soumisCount = rapports.filter(r => r.statut === "soumis").length;

  async function handleAction(id: number, decision: "valide" | "rejete", action?: "retrait" | "recond") {
    setAction(id);
    try {
      await validerRapport(id, decision, action);
      load();
    } catch (e) {
      alert("Erreur lors de l'action. Réessayez.");
    } finally {
      setAction(null);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: "32px 24px", fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />

      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "40px" }}>
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a", margin: "0 0 8px 0", letterSpacing: "-0.02em" }}>
            Gestion de la Maintenance
          </h1>
          <p style={{ fontSize: "15px", color: "#64748b", margin: 0 }}>
            Rapports techniciens · Analyse des coûts · Décisions de retrait
          </p>
        </div>
        <button onClick={load} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px", borderRadius: "12px", border: "1px solid #e2e8f0", background: "#fff", color: "#0f172a", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {/* ── KPI Strip ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "32px" }}>
        {[
          { label: "Rapports total",   value: rapports.length, color: "#6366f1", icon: Wrench },
          { label: "En attente",        value: soumisCount,     color: "#f59e0b", icon: Clock },
          { label: "Zone rouge (≥50%)", value: alerteCount,     color: "#dc2626", icon: AlertTriangle },
          { label: "Validés",           value: rapports.filter(r => r.statut === "valide").length, color: "#10b981", icon: CheckCircle2 },
        ].map((kpi, i) => (
          <div key={i} style={{ background: "#fff", borderRadius: "20px", border: "1px solid #f1f5f9", padding: "20px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: `${kpi.color}18`, color: kpi.color, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "14px" }}>
              <kpi.icon size={20} />
            </div>
            <div style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a" }}>{loading ? "…" : kpi.value}</div>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "4px" }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "24px", flexWrap: "wrap", alignItems: "center" }}>
        {/* Search */}
        <div style={{ flex: 1, minWidth: "200px", position: "relative" }}>
          <Search size={16} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher équipement ou technicien…"
            style={{ width: "100%", padding: "10px 14px 10px 40px", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "14px", outline: "none", background: "#fff", boxSizing: "border-box" }}
          />
        </div>
        {[
          { key: "all",    label: "Tous" },
          { key: "soumis", label: "En attente" },
          { key: "alerte", label: `🔴 Zone rouge (${alerteCount})` },
          { key: "valide", label: "Validés" },
          { key: "rejete", label: "Rejetés" },
        ].map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{
              padding: "9px 18px", borderRadius: "12px", border: "none", cursor: "pointer",
              fontWeight: 700, fontSize: "13px", transition: "all 0.2s",
              background: filter === f.key ? "#0f172a" : "#fff",
              color: filter === f.key ? "#fff" : "#64748b",
              boxShadow: filter === f.key ? "0 4px 12px rgba(15,23,42,0.2)" : "none",
              border: filter === f.key ? "none" : "1px solid #e2e8f0",
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ── Rapport Cards ── */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "80px 0", color: "#94a3b8", fontSize: "15px" }}>
          <RefreshCw size={32} style={{ margin: "0 auto 16px", display: "block", animation: "spin 1s linear infinite", opacity: 0.5 }} />
          Chargement des rapports…
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 0", color: "#94a3b8" }}>
          <Wrench size={48} style={{ margin: "0 auto 16px", display: "block", opacity: 0.3 }} />
          <p style={{ fontSize: "16px", fontWeight: 600 }}>Aucun rapport trouvé</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {filtered.map(r => {
            const alert = getAlertLevel(r.seuil_alerte_pct);
            const statutCfg = getStatutConfig(r.statut);
            const repairStatus = getStatutReparation(r.statut_apres_reparation);
            const isExpanded = expanded === r.id;
            const isLoading  = actionLoading === r.id;
            const costBarPct = Math.min(100, r.seuil_alerte_pct);

            return (
              <div key={r.id} style={{ background: "#fff", borderRadius: "20px", border: `1px solid ${r.seuil_alerte_pct >= 50 ? alert.border : "#f1f5f9"}`, boxShadow: "0 2px 8px rgba(0,0,0,0.04)", overflow: "hidden", transition: "box-shadow 0.2s" }}>
                {/* ── Card Header ── */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "20px 24px" }}>

                  {/* Alert indicator */}
                  <div style={{ width: "48px", height: "48px", borderRadius: "14px", background: alert.bg, color: alert.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {r.seuil_alerte_pct >= 50 ? <AlertTriangle size={22} /> : <Wrench size={22} />}
                  </div>

                  {/* Main info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                      <h3 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {r.equipement_nom}
                      </h3>
                      {/* Statut badge */}
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 10px", borderRadius: "999px", background: statutCfg.bg, color: statutCfg.color, fontSize: "11px", fontWeight: 700, flexShrink: 0 }}>
                        <statutCfg.icon size={11} />
                        {statutCfg.label}
                      </span>
                      {repairStatus && (
                        <span style={{ fontSize: "12px", fontWeight: 600, color: repairStatus.color, flexShrink: 0 }}>{repairStatus.label}</span>
                      )}
                    </div>
                    {/* Cost progress bar */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ flex: 1, height: "6px", background: "#f1f5f9", borderRadius: "999px", overflow: "hidden" }}>
                        <div style={{ width: `${costBarPct}%`, height: "100%", background: alert.color, borderRadius: "999px", transition: "width 0.6s ease" }} />
                      </div>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: alert.color, flexShrink: 0 }}>
                        {r.seuil_alerte_pct}% valeur achat
                      </span>
                    </div>
                    <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px", display: "flex", gap: "16px" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><User size={12} /> {r.technicien_nom}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><Calendar size={12} /> {new Date(r.date_generation).toLocaleDateString("fr-FR")}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><DollarSign size={12} /> Cette intervention : <strong style={{ color: "#0f172a" }}>{Number(r.cout_intervention).toLocaleString("fr-FR")} DT</strong></span>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}><TrendingUp size={12} /> Cumulé : <strong style={{ color: alert.color }}>{r.total_cout_equipement.toLocaleString("fr-FR")} DT</strong> / {Number(r.valeur_achat).toLocaleString("fr-FR")} DT</span>
                    </div>
                  </div>

                  {/* Expand toggle */}
                  <button
                    onClick={() => setExpanded(isExpanded ? null : r.id)}
                    style={{ width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#f8fafc", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", flexShrink: 0 }}
                  >
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>

                {/* ── Expandable Details ── */}
                {isExpanded && (
                  <div style={{ borderTop: "1px solid #f1f5f9", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
                    {/* Diagnostic */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                      <div style={{ padding: "16px", background: "#f8fafc", borderRadius: "14px" }}>
                        <p style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em", margin: "0 0 8px 0" }}>Observations techniques</p>
                        <p style={{ fontSize: "14px", color: "#1e293b", margin: 0, lineHeight: 1.6 }}>{r.diagnostic || "—"}</p>
                      </div>
                      <div style={{ padding: "16px", background: r.seuil_alerte_pct >= 50 ? alert.bg : "#f8fafc", borderRadius: "14px", border: r.seuil_alerte_pct >= 50 ? `1px solid ${alert.border}` : "1px solid #f1f5f9" }}>
                        <p style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em", margin: "0 0 8px 0" }}>Recommandation technicien</p>
                        <p style={{ fontSize: "14px", color: r.seuil_alerte_pct >= 50 ? alert.color : "#1e293b", margin: 0, lineHeight: 1.6, fontWeight: r.seuil_alerte_pct >= 50 ? 600 : 400 }}>
                          {r.recommandation_technicien || "—"}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons — only for submitted rapports */}
                    {r.statut === "soumis" && (
                      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                        <button
                          disabled={isLoading}
                          onClick={() => handleAction(r.id, "valide")}
                          style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", borderRadius: "12px", border: "none", background: "linear-gradient(135deg, #10b981, #059669)", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", opacity: isLoading ? 0.5 : 1 }}
                        >
                          <CheckCircle2 size={15} /> Valider le rapport
                        </button>
                        <button
                          disabled={isLoading}
                          onClick={() => handleAction(r.id, "rejete")}
                          style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", borderRadius: "12px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", fontWeight: 700, fontSize: "13px", cursor: "pointer", opacity: isLoading ? 0.5 : 1 }}
                        >
                          <XCircle size={15} /> Rejeter
                        </button>

                        {r.seuil_alerte_pct >= 50 && (
                          <>
                            <div style={{ width: "1px", background: "#e2e8f0", margin: "0 4px" }} />
                            <button
                              disabled={isLoading}
                              onClick={() => handleAction(r.id, "valide", "retrait")}
                              style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", borderRadius: "12px", border: "none", background: "linear-gradient(135deg, #dc2626, #b91c1c)", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", opacity: isLoading ? 0.5 : 1 }}
                            >
                              <Archive size={15} /> Retirer du service
                            </button>
                            <button
                              disabled={isLoading}
                              onClick={() => handleAction(r.id, "valide", "recond")}
                              style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 20px", borderRadius: "12px", border: "none", background: "linear-gradient(135deg, #8b5cf6, #7c3aed)", color: "#fff", fontWeight: 700, fontSize: "13px", cursor: "pointer", opacity: isLoading ? 0.5 : 1 }}
                            >
                              <RotateCcw size={15} /> Reconditionner
                            </button>
                          </>
                        )}
                        {isLoading && <span style={{ fontSize: "13px", color: "#94a3b8", alignSelf: "center" }}>Traitement…</span>}
                      </div>
                    )}

                    {/* Already decided */}
                    {r.statut !== "soumis" && r.statut !== "brouillon" && (
                      <div style={{ padding: "12px 16px", borderRadius: "12px", background: statutCfg.bg, color: statutCfg.color, fontSize: "13px", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                        <statutCfg.icon size={16} />
                        Rapport {statutCfg.label.toLowerCase()} — aucune action requise
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
