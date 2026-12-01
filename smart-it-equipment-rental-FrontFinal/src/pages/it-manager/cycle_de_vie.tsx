import React, { useState, useEffect, useCallback, useRef } from "react";
import { 
  getEquipmentCatalog, 
  planifierMaintenance,
  getLifecycleStats
} from "@/services/AdminApi";
import { 
  Package, 
  Wrench, 
  RefreshCw, 
  Archive, 
  ChevronRight, 
  ChevronDown, 
  Calendar, 
  Activity, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Monitor, 
  Laptop, 
  Server, 
  Smartphone, 
  Printer, 
  Globe, 
  MousePointer2, 
  Info,
  ArrowRight,
  TrendingUp,
  Cpu,
  History,
  Settings2,
  X,
  Search,
  Eye,
  User,
  ChevronLeft,
  RotateCcw
} from "lucide-react";
import { getEquipementRapports } from "@/services/retourApi";
import apiClient from "@/lib/apiClient";

// ─── Design System ─────────────────────────────────────────────────────────────
const PHASES = ["location", "maintenance", "recond", "retrait"] as const;
type Phase = typeof PHASES[number];

const PHASE_CONFIG: Record<Phase, { label: string; icon: any; color: string; bg: string; border: string; text: string }> = {
  location: { 
    label: "En service", 
    icon: Activity, 
    color: "#10b981", 
    bg: "rgba(16, 185, 129, 0.08)", 
    border: "rgba(16, 185, 129, 0.2)",
    text: "#065f46" 
  },
  maintenance: { 
    label: "Maintenance", 
    icon: Wrench, 
    color: "#f59e0b", 
    bg: "rgba(245, 158, 11, 0.08)", 
    border: "rgba(245, 158, 11, 0.2)",
    text: "#92400e" 
  },
  recond: { 
    label: "Reconditionnement", 
    icon: RefreshCw, 
    color: "#8b5cf6", 
    bg: "rgba(139, 92, 246, 0.08)", 
    border: "rgba(139, 92, 246, 0.2)",
    text: "#5b21b6" 
  },
  retrait: { 
    label: "Hors service", 
    icon: Archive, 
    color: "#64748b", 
    bg: "rgba(100, 116, 139, 0.08)", 
    border: "rgba(100, 116, 139, 0.2)",
    text: "#334155" 
  },
};

const CAT_ICONS: Record<string, any> = {
  "Ordinateur portable": Laptop,
  "Ordinateur fixe": Monitor,
  "Écran": MousePointer2,
  "Serveur": Server,
  "Imprimante": Printer,
  "Réseau": Globe,
  "Téléphone": Smartphone,
};

// ─── Utilities ────────────────────────────────────────────────────────────────
function statutToPhase(statut: string): Phase {
  switch (statut?.toUpperCase()) {
    case "MAINTENANCE":  return "maintenance";
    case "HORS SERVICE": return "retrait";
    case "RECONDITIONNEMENT": return "recond";
    default:             return "location";
  }
}

function getWearPct(cycles: number, maxCycles = 100) {
  return Math.min(100, Math.round((cycles / maxCycles) * 100));
}

// ─── Health Score System ───────────────────────────────────────────────────────
// Score is computed by the backend (serializers.py → get_health_score).
// This function is a pure display adapter: it reads eq.health_score and adds UI colours.
function getHealthScore(eq: any): {
  score: number;
  ageScore: number;
  locationScore: number;
  maintenanceScore: number;
  nouveauteScore: number;
  badge: "vert" | "orange" | "rouge";
  badgeColor: string;
  badgeBg: string;
  recommendation: string;
  recommendationIcon: string;
} {
  const hs = eq.health_score ?? {};
  const score: number = hs.score ?? 0;

  let badgeColor: string;
  let badgeBg: string;
  let recommendationIcon: string;

  if (score < 30) {
    badgeColor = "#059669"; badgeBg = "#d1fae5"; recommendationIcon = "✅";
  } else if (score <= 60) {
    badgeColor = "#d97706"; badgeBg = "#fef3c7"; recommendationIcon = "🔧";
  } else {
    badgeColor = "#dc2626"; badgeBg = "#fee2e2"; recommendationIcon = "⚠️";
  }

  return {
    score,
    ageScore: hs.age_score ?? 0,
    locationScore: hs.location_score ?? 0,
    maintenanceScore: hs.maintenance_score ?? 0,
    nouveauteScore: hs.nouveaute_score ?? 0,
    badge: (hs.badge ?? (score < 30 ? "vert" : score <= 60 ? "orange" : "rouge")) as "vert" | "orange" | "rouge",
    badgeColor,
    badgeBg,
    recommendation: hs.recommendation ?? "—",
    recommendationIcon,
  };
}

function buildHistory(eq: any): { phase: Phase; date: string; note: string }[] {
  const history: { phase: Phase; date: string; note: string }[] = [];
  if (eq.dateAchat) {
    history.push({
      phase: "location",
      date: eq.dateAchat,
      note: `Acquisition initiale de l'équipement`,
    });
  }
  if (eq.derniereMaintenance) {
    history.push({
      phase: "maintenance",
      date: eq.derniereMaintenance,
      note: "Intervention technique préventive effectuée",
    });
  }
  const current = statutToPhase(eq.statut);
  if (current === "retrait") {
    history.push({ 
      phase: "retrait", 
      date: new Date().toISOString().slice(0, 10), 
      note: "Mise au rebut / Retrait définitif du parc" 
    });
  }
  return history.length > 0 ? history : [{ phase: current, date: new Date().toISOString().slice(0, 10), note: "Historique en cours de constitution" }];
}

// ─── Components ───────────────────────────────────────────────────────────────

const GlassCard: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; onClick?: (e: React.MouseEvent) => void; className?: string }> = ({ children, style, onClick, className }) => (
  <div 
    onClick={onClick}
    className={className}
    style={{
      background: "rgba(255, 255, 255, 0.8)",
      backdropFilter: "blur(12px)",
      WebkitBackdropFilter: "blur(12px)",
      border: "1px solid rgba(255, 255, 255, 0.3)",
      borderRadius: "24px",
      boxShadow: "0 8px 32px rgba(0, 0, 0, 0.04)",
      ...style
    }}
  >
    {children}
  </div>
);

const Badge: React.FC<{ phase: Phase }> = ({ phase }) => {
  const config = PHASE_CONFIG[phase];
  const Icon = config.icon;
  return (
    <div style={{
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      padding: "4px 12px",
      borderRadius: "999px",
      background: config.bg,
      border: `1px solid ${config.border}`,
      color: config.text,
      fontSize: "12px",
      fontWeight: 700,
      letterSpacing: "-0.01em"
    }}>
      <Icon size={12} strokeWidth={2.5} />
      {config.label}
    </div>
  );
};

const MaintenanceModal: React.FC<{ eq: any; onClose: () => void; onSuccess: () => void }> = ({ eq, onClose, onSuccess }) => {
  const today = new Date().toISOString().slice(0, 10);
  const [dateDebut, setDateDebut] = useState(today);
  const [dateFin, setDateFin] = useState("");
  const [motif, setMotif] = useState("Vérification préventive périodique");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateDebut || !dateFin) { setError("Veuillez renseigner les deux dates."); return; }
    if (dateFin < dateDebut) { setError("La date de fin doit être postérieure au début."); return; }
    setError(null);
    setLoading(true);
    try {
      await planifierMaintenance(eq.id, { date_debut: dateDebut, date_fin: dateFin, motif });
      setSuccess(true);
      setTimeout(() => { onSuccess(); onClose(); }, 1600);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? "Erreur lors de la planification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "20px"
    }} onClick={onClose}>
      <GlassCard style={{ width: "100%", maxWidth: "500px", padding: "40px", position: "relative" }} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: "absolute", top: "24px", right: "24px", background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
          <X size={24} />
        </button>

        <div style={{ marginBottom: "32px" }}>
          <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(99, 102, 241, 0.1)", color: "#6366f1", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px" }}>
            <Settings2 size={28} />
          </div>
          <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a", margin: "0 0 8px 0" }}>Planifier une maintenance</h2>
          <p style={{ fontSize: "14px", color: "#64748b", margin: 0 }}>{eq.nom} — {eq.marque} {eq.modele}</p>
        </div>

        {success ? (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: "#ecfdf5", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
              <CheckCircle2 size={40} />
            </div>
            <p style={{ fontSize: "18px", fontWeight: 700, color: "#065f46", margin: 0 }}>Planification validée !</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {error && (
              <div style={{ padding: "12px 16px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "12px", color: "#991b1b", fontSize: "13px", display: "flex", gap: "8px", alignItems: "center" }}>
                <AlertCircle size={16} /> {error}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.025em" }}>Début</label>
                <input type="date" min={today} value={dateDebut} onChange={e => setDateDebut(e.target.value)} required style={{ padding: "12px 16px", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "14px", outline: "none", background: "#f8fafc" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.025em" }}>Fin prévue</label>
                <input type="date" min={dateDebut} value={dateFin} onChange={e => setDateFin(e.target.value)} required style={{ padding: "12px 16px", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "14px", outline: "none", background: "#f8fafc" }} />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.025em" }}>Motif technique</label>
              <textarea value={motif} onChange={e => setMotif(e.target.value)} rows={3} style={{ padding: "12px 16px", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "14px", outline: "none", background: "#f8fafc", resize: "none" }} />
            </div>

            <button type="submit" disabled={loading} style={{
              marginTop: "8px", padding: "16px", borderRadius: "16px", border: "none",
              background: "linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)",
              color: "#fff", fontSize: "15px", fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
              boxShadow: "0 10px 20px rgba(79, 70, 229, 0.2)", transition: "all 0.2s"
            }}>
              {loading ? "Traitement..." : "Planifier l'intervention"}
            </button>
          </form>
        )}
      </GlassCard>
    </div>
  );
};

const DetailsModal: React.FC<{ eq: any; onClose: () => void; onPlanMaintenance: () => void; isDisponible: boolean }> = ({ eq, onClose, onPlanMaintenance, isDisponible }) => {
  const history = buildHistory(eq);

  // ── Availability calendar state ──────────────────────────────────────────────
  const today = new Date();
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [calYear, setCalYear]   = useState(today.getFullYear());
  const [availMap, setAvailMap] = useState<Record<string, "FREE" | "BUSY">>({});
  const [availLoading, setAvailLoading] = useState(false);
  const [rapports, setRapports] = useState<any[]>([]);
  const [rapportsLoading, setRapportsLoading] = useState(false);

  // Fetch rapports
  useEffect(() => {
    if (!eq?.id) return;
    setRapportsLoading(true);
    getEquipementRapports(eq.id)
      .then(res => setRapports(res))
      .catch(() => setRapports([]))
      .finally(() => setRapportsLoading(false));
  }, [eq?.id]);

  // Fetch availability whenever the shown month changes
  useEffect(() => {
    if (!eq?.id) return;
    const start = new Date(calYear, calMonth, 1);
    const end   = new Date(calYear, calMonth + 1, 0); // last day of month
    
    // Format locally to avoid UTC timezone shifts (e.g. 2026-05-01 becoming 2026-04-30)
    const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    
    setAvailLoading(true);
    // Use the robust apiClient to ensure auth token is passed correctly
    import("@/lib/apiClient").then(({ default: apiClient }) => {
      apiClient.get(`/catalogue/equipment/${eq.id}/availability/`, {
        params: { start: fmt(start), end: fmt(end) }
      })
      .then(res => setAvailMap(res.data?.equipement?.availability_map ?? {}))
      .catch(() => setAvailMap({}))
      .finally(() => setAvailLoading(false));
    });
  }, [eq?.id, calMonth, calYear]);

  // Build days array for the grid
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDow    = new Date(calYear, calMonth, 1).getDay(); // 0=Sun
  const startOffset = (firstDow + 6) % 7;                     // Mon-first
  const totalCells  = Math.ceil((daysInMonth + startOffset) / 7) * 7;
  const cells: (number | null)[] = Array.from({ length: totalCells }, (_, i) => {
    const d = i - startOffset + 1;
    return d >= 1 && d <= daysInMonth ? d : null;
  });
  const monthName = new Date(calYear, calMonth, 1)
    .toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
    else setCalMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
    else setCalMonth(m => m + 1);
  };

  const dayKey = (d: number) =>
    `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const todayStr = today.toISOString().slice(0, 10);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "20px"
    }} onClick={onClose}>
      <GlassCard style={{ width: "100%", maxWidth: "960px", padding: "32px", position: "relative", maxHeight: "92vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: "28px" }} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: "absolute", top: "24px", right: "24px", background: "none", border: "none", cursor: "pointer", color: "#64748b" }}>
          <X size={24} />
        </button>
        <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a", margin: 0 }}>Détails de l'équipement</h2>

        {/* ── 3-column main grid ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "32px" }}>

          {/* ── LEFT: Technical info + Health Score ── */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
              <Info size={16} style={{ color: "#6366f1" }} />
              <span style={{ fontSize: "12px", fontWeight: 800, color: "#1e293b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Informations Techniques</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {[
                { label: "Date d'achat",        value: eq.dateAchat || "—",                        icon: Calendar },
                { label: "Utilisations",         value: `${eq.compteurUtilisation || 0} cycles`,   icon: Cpu },
                { label: "Jours de location",   value: `${eq.total_rental_days || 0} jours`,       icon: History },
                { label: "Dernière maintenance", value: eq.derniereMaintenance || "—",              icon: Wrench },
                { label: "Prix journalier",      value: eq.prix ? `${eq.prix} DT` : "—",           icon: TrendingUp },
              ].map((item, idx) => (
                <div key={idx} style={{ padding: "16px", background: "#f8fafc", borderRadius: "16px", border: "1px solid #f1f5f9" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", marginBottom: "8px" }}>
                    <item.icon size={14} />
                    <span style={{ fontSize: "11px", fontWeight: 600 }}>{item.label}</span>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b" }}>{item.value}</div>
                </div>
              ))}
            </div>

            {/* Health Score Breakdown in Modal — score computed by backend */}
            {(() => {
              const hs = getHealthScore(eq);
              const breakdownItems = [
                { label: "Âge",        score: hs.ageScore,         weight: "50%" },
                { label: "Locations",  score: hs.locationScore,    weight: "20%" },
                { label: "Maintenance",score: hs.maintenanceScore, weight: "20%" },
                { label: "Nouveauté",  score: hs.nouveauteScore,   weight: "10%" },
              ];
              return (
                <div style={{ marginTop: "24px", padding: "20px", background: hs.badgeBg, borderRadius: "16px", border: `1px solid ${hs.badgeColor}33` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 800, color: hs.badgeColor, textTransform: "uppercase", letterSpacing: "0.05em" }}>Score de Santé Global</span>
                    <span style={{ fontSize: "28px", fontWeight: 900, color: hs.badgeColor }}>{hs.score}<span style={{ fontSize: "13px" }}>/100</span></span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {breakdownItems.map((item, i) => (
                      <div key={i}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b", marginBottom: "4px" }}>
                          <span style={{ fontWeight: 700 }}>{item.label} <span style={{ opacity: 0.6 }}>({item.weight})</span></span>
                          <span style={{ fontWeight: 800, color: item.score > 60 ? "#dc2626" : item.score > 30 ? "#d97706" : "#059669" }}>{item.score}%</span>
                        </div>
                        <div style={{ height: "4px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden" }}>
                          <div style={{ width: `${item.score}%`, height: "100%", background: item.score > 60 ? "#dc2626" : item.score > 30 ? "#d97706" : "#059669", borderRadius: "999px" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: "14px", fontSize: "12px", fontWeight: 700, color: hs.badgeColor, padding: "10px 14px", background: "white", borderRadius: "10px" }}>
                    {hs.recommendationIcon} {hs.recommendation}
                  </div>
                </div>
              );
            })()}

            {isDisponible && (
              <button
                onClick={onPlanMaintenance}
                style={{
                  marginTop: "24px", width: "100%", padding: "14px", borderRadius: "16px",
                  background: "#fff", border: "1px solid #e2e8f0", color: "#6366f1",
                  fontSize: "14px", fontWeight: 700, cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "#6366f1"; e.currentTarget.style.color = "#fff"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.color = "#6366f1"; }}
              >
                <Wrench size={16} />
                Planifier une maintenance préventive
              </button>
            )}
          </div>

          {/* ── RIGHT: Lifecycle + Availability ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>

            {/* Parcours de Vie */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
                <History size={16} style={{ color: "#6366f1" }} />
                <span style={{ fontSize: "12px", fontWeight: 800, color: "#1e293b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Parcours de Vie</span>
              </div>
              <div style={{ position: "relative", paddingLeft: "24px" }}>
                <div style={{ position: "absolute", left: "7px", top: "8px", bottom: "8px", width: "2px", background: "linear-gradient(to bottom, #6366f1, #e2e8f0)" }} />
                {history.map((h, i) => {
                  const config = PHASE_CONFIG[h.phase];
                  return (
                    <div key={i} style={{ position: "relative", marginBottom: i === history.length - 1 ? 0 : "24px" }}>
                      <div style={{ position: "absolute", left: "-21px", top: "4px", width: "10px", height: "10px", borderRadius: "50%", background: "#fff", border: `2.5px solid ${config.color}`, zIndex: 1 }} />
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 700, color: config.color }}>{config.label}</span>
                        <span style={{ fontSize: "11px", fontWeight: 600, color: "#94a3b8" }}>{h.date}</span>
                      </div>
                      <p style={{ fontSize: "12px", color: "#64748b", margin: 0, lineHeight: 1.5 }}>{h.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Disponibilité mini-calendar ── */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                <Calendar size={16} style={{ color: "#6366f1" }} />
                <span style={{ fontSize: "12px", fontWeight: 800, color: "#1e293b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Disponibilité</span>
              </div>

              {/* Month navigation */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                <button onClick={prevMonth} style={{ background: "none", border: "none", cursor: "pointer", color: "#6366f1", padding: "4px", borderRadius: "8px", display: "flex", alignItems: "center" }}>
                  <ChevronLeft size={18} />
                </button>
                <span style={{ fontSize: "13px", fontWeight: 800, color: "#1e293b", textTransform: "capitalize" }}>
                  {availLoading ? "Chargement…" : monthName}
                </span>
                <button onClick={nextMonth} style={{ background: "none", border: "none", cursor: "pointer", color: "#6366f1", padding: "4px", borderRadius: "8px", display: "flex", alignItems: "center" }}>
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Day-of-week headers */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px", marginBottom: "4px" }}>
                {["L","M","M","J","V","S","D"].map((d, i) => (
                  <div key={i} style={{ textAlign: "center", fontSize: "10px", fontWeight: 800, color: "#94a3b8", padding: "4px 0" }}>{d}</div>
                ))}
              </div>

              {/* Calendar cells */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px" }}>
                {cells.map((day, idx) => {
                  if (!day) return <div key={idx} />;
                  const key    = dayKey(day);
                  const status = availMap[key];
                  const isToday = key === todayStr;
                  const isPast  = key < todayStr;
                  let bg = "#f8fafc", color = "#94a3b8", border = "1px solid #f1f5f9";
                  if (status === "FREE")  { bg = "#dcfce7"; color = "#16a34a"; border = "1px solid #bbf7d0"; }
                  if (status === "BUSY")  { bg = "#fee2e2"; color = "#dc2626"; border = "1px solid #fecaca"; }
                  if (isPast && !isToday) { bg = "#f1f5f9"; color = "#cbd5e1"; border = "1px solid #e2e8f0"; }
                  if (isToday)            { border = "2px solid #6366f1"; }
                  return (
                    <div key={idx} style={{
                      textAlign: "center", fontSize: "11px", fontWeight: isToday ? 900 : 600,
                      padding: "5px 2px", borderRadius: "6px",
                      background: bg, color, border,
                      opacity: availLoading ? 0.4 : 1,
                      transition: "all 0.2s"
                    }}>
                      {day}
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div style={{ display: "flex", gap: "12px", marginTop: "12px", flexWrap: "wrap" }}>
                {[
                  { color: "#dcfce7", text: "#16a34a", border: "#bbf7d0", label: "Disponible" },
                  { color: "#fee2e2", text: "#dc2626", border: "#fecaca", label: "Occupé" },
                  { color: "#f1f5f9", text: "#94a3b8", border: "#e2e8f0", label: "Passé" },
                ].map((l, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <div style={{ width: "12px", height: "12px", borderRadius: "3px", background: l.color, border: `1px solid ${l.border}` }} />
                    <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>{l.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── RIGHT COLUMN: Maintenance History & Actions ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
             <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
                <Wrench size={16} style={{ color: "#6366f1" }} />
                <span style={{ fontSize: "12px", fontWeight: 800, color: "#1e293b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Historique Maintenance</span>
              </div>
              
              {/* Cost Progress Bar */}
              {(() => {
                const purchaseVal = Number(eq.valeur_achat || 0);
                const totalMaint = rapports.reduce((sum, r) => sum + Number(r.cout_intervention || 0), 0);
                const pct = purchaseVal > 0 ? Math.min(100, Math.round((totalMaint / purchaseVal) * 100)) : 0;
                const alertColor = pct >= 75 ? "#dc2626" : pct >= 50 ? "#d97706" : "#10b981";
                
                return purchaseVal > 0 ? (
                  <div style={{ padding: "16px", background: pct >= 50 ? "#fef2f2" : "#f8fafc", borderRadius: "16px", border: `1px solid ${pct >= 50 ? "#fecaca" : "#f1f5f9"}`, marginBottom: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b", marginBottom: "8px", fontWeight: 700 }}>
                      <span>CUMUL COÛTS VS ACHAT</span>
                      <span style={{ color: alertColor }}>{pct}%</span>
                    </div>
                    <div style={{ height: "6px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden", marginBottom: "8px" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: alertColor, borderRadius: "999px" }} />
                    </div>
                    <p style={{ fontSize: "11px", color: "#64748b", margin: 0 }}>
                      Total: <strong>{totalMaint.toLocaleString()} DT</strong> / {purchaseVal.toLocaleString()} DT
                    </p>
                  </div>
                ) : null;
              })()}

              <div style={{ maxHeight: "300px", overflowY: "auto", paddingRight: "8px" }}>
                {rapportsLoading ? (
                  <p style={{ fontSize: "12px", color: "#94a3b8" }}>Chargement...</p>
                ) : rapports.length === 0 ? (
                  <p style={{ fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>Aucune intervention enregistrée.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {rapports.map((r, i) => (
                      <div key={i} style={{ padding: "16px", background: "#fff", border: "1px solid #f1f5f9", borderRadius: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "#1e293b" }}>{new Date(r.date_generation).toLocaleDateString()}</span>
                            <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#e2e8f0" }} />
                            <span style={{ fontSize: "10px", color: "#64748b", display: "flex", alignItems: "center", gap: "3px" }}>
                              <Clock size={10} /> 
                              {(() => {
                                const min = r.duree_intervention;
                                if (!min) return "30 min";
                                if (min >= 1440) return `${Math.round(min / 1440 * 10) / 10} j`;
                                if (min >= 60) return `${Math.round(min / 60 * 10) / 10} h`;
                                return `${min} min`;
                              })()}
                            </span>
                          </div>
                          <span style={{ fontSize: "12px", fontWeight: 900, color: "#6366f1" }}>{Number(r.cout_intervention).toLocaleString()} DT</span>
                        </div>
                        
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ padding: "2px 8px", borderRadius: "6px", background: "#f1f5f9", fontSize: "10px", fontWeight: 700, color: "#475569", textTransform: "uppercase" }}>
                            {r.nature_panne === 'hardware' ? '💻 Matériel' : r.nature_panne === 'software' ? '⚙️ Logiciel' : r.nature_panne === 'network' ? '🌐 Réseau' : '❓ Autre'}
                          </span>
                          <span style={{ 
                            padding: "2px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700,
                            background: r.gravite === 'critique' ? '#fee2e2' : r.gravite === 'moyenne' ? '#fef3c7' : '#dcfce7',
                            color: r.gravite === 'critique' ? '#dc2626' : r.gravite === 'moyenne' ? '#d97706' : '#16a34a'
                          }}>
                            {r.gravite?.toUpperCase() || 'MOYENNE'}
                          </span>
                          {r.est_sous_garantie && (
                            <span style={{ padding: "2px 8px", borderRadius: "6px", background: "#ecfdf5", fontSize: "10px", fontWeight: 700, color: "#059669", border: "1px solid #bbf7d0" }}>
                              🛡️ GARANTIE
                            </span>
                          )}
                        </div>

                        <p style={{ fontSize: "11px", color: "#475569", margin: 0, lineHeight: 1.5 }}>
                          {r.recommandation_technicien || r.diagnostic}
                        </p>

                        {r.pieces_rechange && r.pieces_rechange.length > 0 && (
                          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "4px" }}>
                            {r.pieces_rechange.map((p: any, pi: number) => (
                              <span key={pi} style={{ fontSize: "9px", padding: "1px 6px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "4px", color: "#64748b" }}>
                                🧩 {p.nom} {p.sn ? `(SN: ${p.sn})` : ''}
                              </span>
                            ))}
                          </div>
                        )}

                        <div style={{ fontSize: "10px", color: "#94a3b8", display: "flex", justifyContent: "space-between", borderTop: "1px solid #f8fafc", paddingTop: "8px", marginTop: "4px" }}>
                          <span>Technicien: {r.technicien_nom}</span>
                          <span style={{ fontWeight: 800, color: r.statut_apres_reparation === "reussi" ? "#10b981" : "#dc2626" }}>
                            {r.statut_apres_reparation === "reussi" ? "✅ Réparé" : r.statut_apres_reparation === "temporaire" ? "⚠️ Temp" : "❌ Échec"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Decision Actions */}
              <div style={{ marginTop: "24px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <button
                  onClick={() => {
                    if (window.confirm("Voulez-vous vraiment retirer cet équipement du service ?")) {
                      apiClient.patch(`/catalogue/equipements/${eq.id}/put/`, { statut: "HORS SERVICE" }, { headers: { "Content-Type": "multipart/form-data" } })
                        .then(() => { onClose(); window.location.reload(); });
                    }
                  }}
                  style={{ width: "100%", padding: "12px", borderRadius: "12px", background: "#fef2f2", color: "#dc2626", border: "1px solid #fee2e2", fontSize: "13px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                >
                  <Archive size={14} /> Retirer du service
                </button>
                <button
                  onClick={() => {
                    apiClient.patch(`/catalogue/equipements/${eq.id}/put/`, { statut: "MAINTENANCE" }, { headers: { "Content-Type": "multipart/form-data" } })
                        .then(() => { onClose(); window.location.reload(); });
                  }}
                  style={{ width: "100%", padding: "12px", borderRadius: "12px", background: "#f5f3ff", color: "#7c3aed", border: "1px solid #ede9fe", fontSize: "13px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                >
                  <RotateCcw size={14} /> Reconditionner
                </button>
              </div>
            </div>

          </div>
        </div>
      </GlassCard>
    </div>
  );
};

const EquipmentCard: React.FC<{ eq: any; onRefresh: () => void }> = ({ eq, onRefresh }) => {
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const phase = statutToPhase(eq.statut);
  const wear = getWearPct(eq.total_rental_days ?? 0, 365);
  const catName = eq.categorie?.nom ?? eq.categorie ?? "Autre";
  const Icon = CAT_ICONS[catName] ?? Package;
  const isDisponible = eq.statut?.toUpperCase() === 'DISPONIBLE';
  const wearColor = wear < 30 ? "#10b981" : wear < 70 ? "#f59e0b" : "#ef4444";
  const photoUrl = eq.photos && eq.photos.length > 0 ? eq.photos[0].image : (eq.image || eq.main_image_url || null);

  return (
    <>
      {showMaintenanceModal && <MaintenanceModal eq={eq} onClose={() => setShowMaintenanceModal(false)} onSuccess={onRefresh} />}
      {showDetailsModal && <DetailsModal eq={eq} onClose={() => setShowDetailsModal(false)} onPlanMaintenance={() => { setShowDetailsModal(false); setShowMaintenanceModal(true); }} isDisponible={isDisponible} />}
      
      <GlassCard style={{ position: "relative", padding: "20px", display: "flex", flexDirection: "column", gap: "20px", border: "1px solid #e2e8f0" }}>
        {/* Ribbon */}
        <div style={{ position: "absolute", top: 0, right: 0, width: "40px", height: "40px", background: PHASE_CONFIG[phase].color, clipPath: "polygon(100% 0, 0 0, 100% 100%)", borderTopRightRadius: "24px" }} />
        
        {/* Top Header */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", paddingRight: "30px" }}>
          <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", flexShrink: 0, overflow: "hidden" }}>
            {photoUrl ? (
              <img src={photoUrl} alt={eq.nom} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <Icon size={20} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: "0 0 4px 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{eq.nom}</h3>
            <div style={{ fontSize: "12px", color: "#64748b", display: "flex", alignItems: "center", gap: "4px" }}>
              <User size={12} /> {eq.marque} {eq.modele}
            </div>
          </div>
          <div style={{ padding: "4px 10px", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "10px", fontWeight: 800, color: "#475569", background: "#fff", display: "flex", alignItems: "center", gap: "6px", zIndex: 1, textTransform: "uppercase", letterSpacing: "0.05em" }}>
             <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: PHASE_CONFIG[phase].color }} />
             {PHASE_CONFIG[phase].label}
          </div>
        </div>

        {/* Middle Info */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
           <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#64748b" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}><Calendar size={14} /> Acquisition</div>
              <div style={{ fontWeight: 700, color: "#0f172a" }}>{eq.dateAchat || "—"}</div>
           </div>
           
           <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#64748b" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}><Activity size={14} /> Cycles de location</div>
              <div style={{ fontWeight: 700, color: "#0f172a" }}>{eq.total_rental_cycles ?? eq.compteurUtilisation ?? 0} cycles</div>
           </div>

           <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#64748b" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}><History size={14} /> Jours de location</div>
              <div style={{ fontWeight: 700, color: "#0f172a" }}>{eq.total_rental_days || 0} jours</div>
           </div>

           {/* Health Score — score computed by backend */}
           {(() => {
             const hs = getHealthScore(eq);
             return (
               <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px", padding: "12px", background: hs.badgeBg, borderRadius: "12px", border: `1px solid ${hs.badgeColor}22` }}>
                 {/* Score Header */}
                 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                   <div style={{ fontSize: "11px", fontWeight: 800, color: hs.badgeColor, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: "5px" }}>
                     <Activity size={12} /> Score de Santé
                   </div>
                   <div style={{ fontSize: "18px", fontWeight: 900, color: hs.badgeColor }}>{hs.score}<span style={{ fontSize: "11px", fontWeight: 600 }}>/100</span></div>
                 </div>
                 {/* Score Bar */}
                 <div style={{ height: "5px", background: `${hs.badgeColor}30`, borderRadius: "999px", overflow: "hidden" }}>
                   <div style={{ width: `${hs.score}%`, height: "100%", background: hs.badgeColor, borderRadius: "999px", transition: "width 0.6s ease" }} />
                 </div>
                 {/* Recommendation */}
                 <div style={{ fontSize: "11px", color: hs.badgeColor, fontWeight: 600 }}>{hs.recommendationIcon} {hs.recommendation}</div>
               </div>
             );
           })()}
        </div>

        {/* Action */}
        <button 
           onClick={() => setShowDetailsModal(true)}
           style={{ width: "100%", padding: "12px", borderRadius: "10px", background: "#f8fafc", color: "#475569", border: "1px solid #f1f5f9", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", cursor: "pointer", transition: "all 0.2s" }}
           onMouseEnter={e => e.currentTarget.style.background = "#f1f5f9"}
           onMouseLeave={e => e.currentTarget.style.background = "#f8fafc"}
        >
           <Eye size={16} /> Détails
        </button>
      </GlassCard>
    </>
  );
};

// ─── Fleet-wide lifecycle stats shape ─────────────────────────────────────────
interface LifecycleStats {
  total: number;
  inService: number;
  maintenance: number;
  outOfService: number;
  totalCycles: number;
  totalDays: number;
  avgHealthScore: number;
}

export default function EquipmentLifecycle() {
  const [equipments, setEquipments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Phase>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [fleetStats, setFleetStats] = useState<LifecycleStats | null>(null);
  const itemsPerPage = 6;

  const fetchEquipments = useCallback(() => {
    setLoading(true);
    getEquipmentCatalog({ limit: 10000, page_size: 10000 })
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
        setEquipments(data);
      })
      .catch(() => setError("Impossible de charger le parc informatique."))
      .finally(() => setLoading(false));
  }, []);

  const fetchStats = useCallback(() => {
    setStatsLoading(true);
    getLifecycleStats()
      .then(res => setFleetStats(res.data))
      .catch(() => {/* silently ignore — cards will show fallback */})
      .finally(() => setStatsLoading(false));
  }, []);

  useEffect(() => {
    fetchEquipments();
    fetchStats();
  }, [fetchEquipments, fetchStats]);

  const handleRefresh = useCallback(() => {
    fetchEquipments();
    fetchStats();
  }, [fetchEquipments, fetchStats]);

  // Reset to first page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const filtered = filter === "all" ? equipments : equipments.filter(e => statutToPhase(e.statut) === filter);
  
  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginatedEquipments = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Stats from backend — fallback to local counts while loading
  const stats = {
    total:         fleetStats?.total         ?? equipments.length,
    inService:     fleetStats?.inService     ?? equipments.filter(e => statutToPhase(e.statut) === "location").length,
    maintenance:   fleetStats?.maintenance   ?? equipments.filter(e => statutToPhase(e.statut) === "maintenance").length,
    totalCycles:   fleetStats?.totalCycles   ?? 0,
    totalDays:     fleetStats?.totalDays     ?? 0,
    avgHealthScore: fleetStats?.avgHealthScore ?? 0,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: "40px 20px" }}>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      
      <div style={{ maxWidth: "1000px", margin: "0 auto", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        
        {/* Header Section */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "48px" }}>
          <div>
            <h1 style={{ fontSize: "32px", fontWeight: 800, color: "#0f172a", margin: "0 0 12px 0", letterSpacing: "-0.02em" }}>Cycle de Vie du Parc</h1>
            <p style={{ fontSize: "16px", color: "#64748b", margin: 0 }}>Gestion proactive et suivi technique de vos actifs informatiques.</p>
          </div>
          <button 
            onClick={handleRefresh}
            style={{ padding: "12px 20px", borderRadius: "14px", border: "1px solid #e2e8f0", background: "#fff", color: "#0f172a", fontSize: "14px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "8px", transition: "all 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"}
            onMouseLeave={e => e.currentTarget.style.background = "#fff"}
          >
            <RefreshCw size={16} className={(loading || statsLoading) ? "animate-spin" : ""} />
            Actualiser
          </button>
        </div>

        {/* Stats Grid — 6 real KPIs from backend */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "20px", marginBottom: "48px" }}>
          {[
            { label: "Actifs Totaux",        value: stats.total,          sub: "Inventaire complet",       icon: Package,    color: "#6366f1",  isLoading: loading },
            { label: "En Service",            value: stats.inService,      sub: "Opérationnels",            icon: Activity,   color: "#10b981", isLoading: loading },
            { label: "Maintenance",           value: stats.maintenance,    sub: "En intervention",          icon: Wrench,     color: "#f59e0b", isLoading: loading },
            { label: "Cycles de Location",    value: `${stats.totalCycles} cycles`, sub: "Total parc cumulé",  icon: RefreshCw,  color: "#8b5cf6", isLoading: statsLoading },
            { label: "Jours de Location",     value: `${stats.totalDays} jours`,    sub: "Total parc cumulé",  icon: Clock,      color: "#0ea5e9", isLoading: statsLoading },
            { label: "Score de Santé",        value: `${stats.avgHealthScore}/100`,  sub: "Indice d'usure moyen", icon: TrendingUp, color: stats.avgHealthScore < 30 ? "#10b981" : stats.avgHealthScore <= 60 ? "#f59e0b" : "#ef4444", isLoading: statsLoading },
          ].map((stat, i) => (
            <GlassCard key={i} style={{ padding: "24px" }}>
              <div style={{ width: "40px", height: "40px", borderRadius: "12px", background: `${stat.color}15`, color: stat.color, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                <stat.icon size={20} />
              </div>
              <div style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a", marginBottom: "4px" }}>{stat.isLoading ? "..." : stat.value}</div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>{stat.label}</div>
              <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "8px" }}>{stat.sub}</div>
            </GlassCard>
          ))}
        </div>

        {/* Filter Section */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "32px", overflowX: "auto", paddingBottom: "8px" }}>
          <button
            onClick={() => setFilter("all")}
            style={{
              padding: "10px 20px", borderRadius: "12px", border: "none",
              background: filter === "all" ? "#0f172a" : "#fff",
              color: filter === "all" ? "#fff" : "#64748b",
              fontSize: "14px", fontWeight: 700, cursor: "pointer", transition: "all 0.2s",
              boxShadow: filter === "all" ? "0 4px 12px rgba(15, 23, 42, 0.2)" : "none"
            }}
          >
            Tous les équipements
          </button>
          {PHASES.map(p => {
            const isActive = filter === p;
            const config = PHASE_CONFIG[p];
            return (
              <button
                key={p}
                onClick={() => setFilter(p)}
                style={{
                  padding: "10px 20px", borderRadius: "12px", border: "none",
                  background: isActive ? config.color : "#fff",
                  color: isActive ? "#fff" : "#64748b",
                  fontSize: "14px", fontWeight: 700, cursor: "pointer", transition: "all 0.2s",
                  display: "flex", alignItems: "center", gap: "8px",
                  boxShadow: isActive ? `0 4px 12px ${config.color}30` : "none"
                }}
              >
                <config.icon size={16} />
                {config.label}
              </button>
            );
          })}
        </div>

        {/* Equipment List */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "24px" }}>
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{ height: "200px", background: "#fff", borderRadius: "24px", animation: "pulse 2s infinite", border: "1px solid #e2e8f0" }} />
            ))
          ) : filtered.length === 0 ? (
            <div style={{ gridColumn: "1 / -1" }}>
              <GlassCard style={{ padding: "60px", textAlign: "center" }}>
                <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px", color: "#94a3b8" }}>
                  <Search size={32} />
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, color: "#1e293b", margin: "0 0 8px 0" }}>Aucun résultat</h3>
                <p style={{ color: "#64748b", margin: 0 }}>Aucun équipement ne correspond à ce filtre pour le moment.</p>
              </GlassCard>
            </div>
          ) : (
            paginatedEquipments.map(eq => <EquipmentCard key={eq.id} eq={eq} onRefresh={fetchEquipments} />)
          )}
        </div>

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", marginTop: "40px" }}>
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              style={{ padding: "8px", borderRadius: "10px", border: "1px solid #e2e8f0", background: currentPage === 1 ? "#f8fafc" : "#fff", color: currentPage === 1 ? "#94a3b8" : "#475569", cursor: currentPage === 1 ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}
            >
              <ChevronLeft size={20} />
            </button>
            
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#475569" }}>
              Page {currentPage} sur {totalPages}
            </span>
            
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              style={{ padding: "8px", borderRadius: "10px", border: "1px solid #e2e8f0", background: currentPage === totalPages ? "#f8fafc" : "#fff", color: currentPage === totalPages ? "#94a3b8" : "#475569", cursor: currentPage === totalPages ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}

        {/* Footer info */}
        {!loading && (
          <div style={{ marginTop: "40px", display: "flex", justifyContent: "space-between", alignItems: "center", color: "#94a3b8", fontSize: "13px" }}>
            <p>Affichage de {filtered.length} équipements sur {equipments.length}</p>
            <div style={{ display: "flex", gap: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }} />
                Bon état
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#f59e0b" }} />
                À surveiller
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#ef4444" }} />
                Critique
              </div>
            </div>
          </div>
        )}

      </div>
      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}