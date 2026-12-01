// src/pages/admin/NotificationHistorique.tsx
// SCRUM-60 : Historique complet des notifications (admin)

import { useEffect, useState, useCallback } from 'react';
import {
  notificationService,
  Notification,
  HistoriqueFilters,
  HistoriqueResponse,
  NotifType,
  NotifStatus,
  NOTIF_TYPE_ICON,
  formatDate,
} from '@/services/notificationService';

const STATUT_COLOR: Record<string, { bg: string; text: string }> = {
  PENDING:   { bg: '#fef3c7', text: '#92400e' },
  SENT:      { bg: '#dbeafe', text: '#1e40af' },
  DELIVERED: { bg: '#d1fae5', text: '#065f46' },
  READ:      { bg: '#f3f4f6', text: '#6b7280' },
  FAILED:    { bg: '#fee2e2', text: '#991b1b' },
};

const STATUT_ICON: Record<string, string> = {
  PENDING: '🕐', SENT: '📤', DELIVERED: '📬', READ: '✅', FAILED: '❌',
};

export default function NotificationHistorique() {
  const [data, setData]         = useState<HistoriqueResponse | null>(null);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [filters, setFilters]   = useState<HistoriqueFilters>({});
  const [search, setSearch]     = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.getHistorique({
        ...filters,
        search: search || undefined,
        page,
        per_page: 20,
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [filters, search, page]);

  useEffect(() => { load(); }, [load]);

  const handleFilter = (key: keyof HistoriqueFilters, val: string) => {
    setFilters((f) => ({ ...f, [key]: val || undefined }));
    setPage(1);
  };

  const clearFilters = () => { setFilters({}); setSearch(''); setPage(1); };

  const totalPages = data ? Math.ceil(data.total / 20) : 1;

  return (
    <div style={styles.page}>
      {/* ── Header ── */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>📜 Historique des Notifications</h1>
          <p style={styles.subtitle}>Log complet — audit de toutes les communications système</p>
        </div>
        <button style={styles.refreshBtn} onClick={load}>🔄 Actualiser</button>
      </div>

      {/* ── Stat cards ── */}
      {data && (
        <div style={styles.statsRow}>
          <StatCard icon="📊" label="Total" value={data.total} color="#374151" bg="#f9fafb" />
          {Object.entries(data.par_statut).map(([s, n]) => {
            const c = STATUT_COLOR[s] ?? { bg: '#f3f4f6', text: '#374151' };
            return (
              <StatCard
                key={s} icon={STATUT_ICON[s] ?? '📨'}
                label={s} value={n}
                color={c.text} bg={c.bg}
              />
            );
          })}
        </div>
      )}

      {/* ── Filtres ── */}
      <div style={styles.filtersBox}>
        {/* Recherche */}
        <input
          style={styles.searchInput}
          placeholder="🔍  Rechercher par nom, email, équipement…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />

        {/* Type */}
        <select style={styles.select} value={filters.type_notif ?? ''} onChange={(e) => handleFilter('type_notif', e.target.value)}>
          <option value="">Tous les types</option>
          <option value="EXPIRATION_48H">⏰ Expiration 48h</option>
          <option value="EXPIRATION_24H">🔔 Expiration 24h</option>
          <option value="EXPIRATION_JOUR">🚨 Expiration Jour J</option>
          <option value="RETARD_J1">⚠️ Retard J+1</option>
          <option value="RETARD_J3">🔴 Retard J+3</option>
          <option value="RETARD_J7">🚨 Retard J+7</option>
          <option value="TECH_CONTROLE">🔧 Contrôle Technicien</option>
          <option value="TECH_MAINTENANCE">🗓️ Maintenance</option>
          <option value="TECH_RETOUR">📦 Retour Équipement</option>
          <option value="GENERAL">ℹ️ Général</option>
        </select>

        {/* Statut */}
        <select style={styles.select} value={filters.statut ?? ''} onChange={(e) => handleFilter('statut', e.target.value)}>
          <option value="">Tous les statuts</option>
          <option value="PENDING">🕐 En attente</option>
          <option value="SENT">📤 Envoyé</option>
          <option value="DELIVERED">📬 Livré</option>
          <option value="READ">✅ Lu</option>
          <option value="FAILED">❌ Échoué</option>
        </select>

        {/* Canal */}
        <select style={styles.select} value={filters.canal ?? ''} onChange={(e) => handleFilter('canal', e.target.value)}>
          <option value="">Tous les canaux</option>
          <option value="IN_APP">📱 In-App</option>
          <option value="EMAIL">📧 Email</option>
          <option value="SMS">💬 SMS</option>
          <option value="PUSH">🔔 Push</option>
        </select>

        {/* Dates */}
        <input
          type="date" style={styles.dateInput}
          value={filters.date_from ?? ''}
          onChange={(e) => handleFilter('date_from', e.target.value)}
          placeholder="Date début"
          title="Date début"
        />
        <input
          type="date" style={styles.dateInput}
          value={filters.date_to ?? ''}
          onChange={(e) => handleFilter('date_to', e.target.value)}
          placeholder="Date fin"
          title="Date fin"
        />

        <button style={styles.clearBtn} onClick={clearFilters}>✕ Réinitialiser</button>
      </div>

      {/* ── Résumé par type ── */}
      {data && Object.keys(data.par_type).length > 0 && (
        <div style={styles.typeRow}>
          {Object.entries(data.par_type).map(([t, n]) => (
            <div
              key={t}
              style={{ ...styles.typeChip, cursor: 'pointer' }}
              onClick={() => handleFilter('type_notif', filters.type_notif === t ? '' : t)}
            >
              <span>{NOTIF_TYPE_ICON[t as NotifType] ?? '📨'}</span>
              <span style={{ fontWeight: 600 }}>{n}</span>
              <span style={{ fontSize: 11, color: '#9ca3af' }}>{t}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Table ── */}
      {loading ? (
        <div style={styles.empty}>Chargement…</div>
      ) : !data || data.results.length === 0 ? (
        <div style={styles.emptyBox}>
          <div style={{ fontSize: 48 }}>📭</div>
          <p style={{ fontWeight: 600, marginTop: 12 }}>Aucune notification trouvée</p>
          <p style={{ color: '#9ca3af', fontSize: 14 }}>Essayez d'ajuster vos filtres.</p>
        </div>
      ) : (
        <>
          <div style={styles.tableWrap}>
            {/* Header */}
            <div style={styles.tHead}>
              <span style={{ width: 32 }}></span>
              <span style={{ flex: 2 }}>Destinataire</span>
              <span style={{ flex: 2 }}>Titre</span>
              <span style={{ flex: 1.5 }}>Type</span>
              <span style={{ flex: 1 }}>Canal</span>
              <span style={{ flex: 1 }}>Statut</span>
              <span style={{ flex: 1.5 }}>Date</span>
            </div>
            {/* Rows */}
            {data.results.map((n) => {
              const sc = STATUT_COLOR[n.statut] ?? { bg: '#f3f4f6', text: '#374151' };
              return (
                <div key={n.id} style={styles.tRow}>
                  <span style={{ width: 32, fontSize: 18 }}>
                    {NOTIF_TYPE_ICON[n.type_notif as NotifType] ?? '📨'}
                  </span>
                  <span style={{ flex: 2, fontSize: 13 }}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{n.destinataire_nom}</div>
                    <div style={{ color: '#9ca3af', fontSize: 12 }}>{n.destinataire_email}</div>
                  </span>
                  <span style={{ flex: 2 }}>
                    <div style={{ fontWeight: 500, fontSize: 13, color: '#374151' }}>{n.titre}</div>
                    {n.nom_equipement && (
                      <div style={{ fontSize: 12, color: '#9ca3af' }}>🖥️ {n.nom_equipement}</div>
                    )}
                  </span>
                  <span style={{ flex: 1.5 }}>
                    <span style={styles.typeChipSmall}>{n.type_label}</span>
                  </span>
                  <span style={{ flex: 1, fontSize: 13, color: '#6b7280' }}>{n.canal_label}</span>
                  <span style={{ flex: 1 }}>
                    <span style={{ ...styles.statutBadge, background: sc.bg, color: sc.text }}>
                      {STATUT_ICON[n.statut]} {n.statut_label}
                    </span>
                  </span>
                  <span style={{ flex: 1.5, fontSize: 12, color: '#9ca3af' }}>
                    {formatDate(n.created_at)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div style={styles.pagination}>
            <button
              style={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >← Précédent</button>
            <span style={styles.pageInfo}>Page {page} / {totalPages} — {data.total} résultats</span>
            <button
              style={styles.pageBtn}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >Suivant →</button>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color, bg }: {
  icon: string; label: string; value: number; color: string; bg: string;
}) {
  return (
    <div style={{ background: bg, borderRadius: 10, padding: '14px 18px', minWidth: 100, textAlign: 'center' as const }}>
      <div style={{ fontSize: 20, marginBottom: 2 }}>{icon}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 11, color: '#9ca3af' }}>{label}</div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page:         { padding: '24px', maxWidth: 1100, margin: '0 auto', fontFamily: 'system-ui, sans-serif' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title:        { fontSize: 22, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle:     { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },
  refreshBtn:   { padding: '8px 16px', borderRadius: 8, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', fontSize: 13 },
  statsRow:     { display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' as const },
  filtersBox:   { display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' as const, background: '#f9fafb', padding: '14px 16px', borderRadius: 12, border: '1px solid #e5e7eb' },
  searchInput:  { flex: 2, minWidth: 200, padding: '8px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, outline: 'none' },
  select:       { padding: '8px 12px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13, background: '#fff', cursor: 'pointer' },
  dateInput:    { padding: '8px 10px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13 },
  clearBtn:     { padding: '8px 14px', borderRadius: 8, border: '1px solid #fca5a5', background: '#fff', color: '#dc2626', cursor: 'pointer', fontSize: 13 },
  typeRow:      { display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' as const },
  typeChip:     { display: 'flex', alignItems: 'center', gap: 6, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 99, padding: '4px 12px', fontSize: 13 },
  typeChipSmall:{ background: '#f3f4f6', color: '#6b7280', borderRadius: 6, padding: '2px 8px', fontSize: 11 },
  empty:        { textAlign: 'center' as const, padding: 40, color: '#9ca3af' },
  emptyBox:     { textAlign: 'center' as const, padding: 60, background: '#f9fafb', borderRadius: 16, border: '1px dashed #e5e7eb' },
  tableWrap:    { background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' },
  tHead:        { display: 'flex', padding: '12px 20px', background: '#f9fafb', borderBottom: '1px solid #e5e7eb', fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' as const, gap: 12, alignItems: 'center' },
  tRow:         { display: 'flex', padding: '14px 20px', borderBottom: '1px solid #f3f4f6', alignItems: 'center', gap: 12 },
  statutBadge:  { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 99, fontSize: 12, fontWeight: 600 },
  pagination:   { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 20 },
  pageBtn:      { padding: '8px 16px', borderRadius: 8, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', fontSize: 13 },
  pageInfo:     { fontSize: 13, color: '#6b7280' },
};