// src/pages/technician/TechnicienNotifications.tsx
// SCRUM-59 : Notifications technicien (contrôles, maintenances, retours)

import { useEffect, useState, useCallback } from 'react';
import {
  notificationService,
  Notification,
  NotifType,
  NOTIF_TYPE_ICON,
  NOTIF_TYPE_COLOR,
  formatDate,
} from '@/services/notificationService';

const TECH_TYPES: NotifType[] = ['TECH_CONTROLE', 'TECH_MAINTENANCE', 'TECH_RETOUR'];

const TYPE_INFO: Record<string, { label: string; desc: string; accent: string }> = {
  TECH_CONTROLE:    { label: 'Contrôle',    desc: 'Nouveau contrôle à effectuer',        accent: '#3b82f6' },
  TECH_MAINTENANCE: { label: 'Maintenance', desc: 'Maintenance planifiée proche',         accent: '#8b5cf6' },
  TECH_RETOUR:      { label: 'Retour',      desc: 'Équipement retourné – diagnostic requis', accent: '#06b6d4' },
};

export default function TechnicienNotifications() {
  const [notifs, setNotifs]   = useState<Notification[]>([]);
  const [unread, setUnread]   = useState(0);
  const [filter, setFilter]   = useState<NotifType | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.getMesNotifications({ per_page: 50 });
      setNotifs(res.results);
      setUnread(res.unread);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleMarkAll = async () => {
    await notificationService.markAllRead();
    setNotifs((p) => p.map((n) => ({ ...n, is_read: true, statut: 'READ' as any })));
    setUnread(0);
  };

  const handleMarkOne = async (n: Notification) => {
    if (n.is_read) return;
    await notificationService.markRead([n.id]);
    setNotifs((p) => p.map((x) => x.id === n.id ? { ...x, is_read: true } : x));
    setUnread((c) => Math.max(0, c - 1));
  };

  const displayed = filter === 'all'
    ? notifs
    : notifs.filter((n) => n.type_notif === filter);

  return (
    <div style={styles.page}>
      {/* ── Header ── */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>🔧 Mes Notifications Technicien</h1>
          <p style={styles.subtitle}>Contrôles, maintenances planifiées et retours d'équipements</p>
        </div>
        {unread > 0 && (
          <div style={styles.headerRight}>
            <span style={styles.badge}>{unread} non lue{unread > 1 ? 's' : ''}</span>
            <button style={styles.btnRead} onClick={handleMarkAll}>Tout marquer lu</button>
          </div>
        )}
      </div>

      {/* ── Catégories ── */}
      <div style={styles.catRow}>
        {TECH_TYPES.map((t) => {
          const count = notifs.filter((n) => n.type_notif === t).length;
          const info  = TYPE_INFO[t];
          return (
            <div
              key={t}
              style={{
                ...styles.catCard,
                borderTop: `3px solid ${info.accent}`,
                cursor: 'pointer',
                outline: filter === t ? `2px solid ${info.accent}` : 'none',
              }}
              onClick={() => setFilter(filter === t ? 'all' : t)}
            >
              <span style={{ fontSize: 28 }}>{NOTIF_TYPE_ICON[t]}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: info.accent }}>{count}</span>
              <span style={styles.catLabel}>{info.label}</span>
              <span style={styles.catDesc}>{info.desc}</span>
            </div>
          );
        })}
      </div>

      {/* ── Filtre rapide ── */}
      <div style={styles.filterRow}>
        <button
          style={{ ...styles.filterBtn, ...(filter === 'all' ? styles.filterActive : {}) }}
          onClick={() => setFilter('all')}
        >
          Toutes ({notifs.length})
        </button>
        {TECH_TYPES.map((t) => (
          <button
            key={t}
            style={{
              ...styles.filterBtn,
              ...(filter === t ? { ...styles.filterActive, background: TYPE_INFO[t].accent, border: `1px solid ${TYPE_INFO[t].accent}` } : {}),
            }}
            onClick={() => setFilter(filter === t ? 'all' : t)}
          >
            {NOTIF_TYPE_ICON[t]} {TYPE_INFO[t].label} ({notifs.filter((n) => n.type_notif === t).length})
          </button>
        ))}
      </div>

      {/* ── Liste ── */}
      {loading ? (
        <div style={styles.empty}>Chargement…</div>
      ) : displayed.length === 0 ? (
        <div style={styles.emptyBox}>
          <div style={{ fontSize: 48 }}>✅</div>
          <p style={{ fontWeight: 600, color: '#374151', marginTop: 12 }}>Aucune notification</p>
          <p style={{ color: '#9ca3af', fontSize: 14 }}>Tout est à jour dans votre file de travail.</p>
        </div>
      ) : (
        <div style={styles.list}>
          {displayed.map((n) => {
            const info   = TYPE_INFO[n.type_notif] ?? { accent: '#6b7280', label: n.type_label };
            return (
              <div
                key={n.id}
                style={{
                  ...styles.card,
                  borderLeft: `4px solid ${info.accent}`,
                  opacity: n.is_read ? 0.65 : 1,
                  cursor: n.is_read ? 'default' : 'pointer',
                }}
                onClick={() => handleMarkOne(n)}
              >
                <span style={{ fontSize: 30, flexShrink: 0 }}>
                  {NOTIF_TYPE_ICON[n.type_notif as NotifType]}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={styles.cardHead}>
                    <span style={styles.cardTitle}>{n.titre}</span>
                    {!n.is_read && <span style={styles.dot} />}
                    <span style={{ ...styles.typeBadge, background: info.accent + '18', color: info.accent }}>
                      {info.label}
                    </span>
                  </div>

                  {n.nom_equipement && (
                    <div style={styles.equip}>🖥️ {n.nom_equipement}</div>
                  )}
                  <p style={styles.msg}>{n.message}</p>

                  <div style={styles.foot}>
                    <span style={styles.date}>{formatDate(n.created_at)}</span>
                    {n.is_read
                      ? <span style={styles.readLabel}>✓ Lu</span>
                      : <span style={styles.unreadLabel}>● Non lu — cliquer pour marquer lu</span>
                    }
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page:        { padding: '24px', maxWidth: 860, margin: '0 auto', fontFamily: 'system-ui, sans-serif' },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title:       { fontSize: 22, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle:    { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },
  headerRight: { display: 'flex', alignItems: 'center', gap: 10 },
  badge:       { background: '#ef4444', color: '#fff', borderRadius: 99, padding: '4px 12px', fontSize: 13, fontWeight: 600 },
  btnRead:     { padding: '8px 16px', borderRadius: 8, border: '1px solid #d1d5db', background: '#f9fafb', cursor: 'pointer', fontSize: 13 },
  catRow:      { display: 'flex', gap: 12, marginBottom: 20 },
  catCard:     { flex: 1, background: '#fff', borderRadius: 12, padding: '18px 16px', display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 4, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', transition: 'all 0.15s' },
  catLabel:    { fontWeight: 600, fontSize: 14, color: '#374151' },
  catDesc:     { fontSize: 11, color: '#9ca3af', textAlign: 'center' as const },
  filterRow:   { display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' as const },
  filterBtn:   { padding: '6px 14px', borderRadius: 99, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', fontSize: 13 },
  filterActive:{ background: '#1d4ed8', color: '#fff', border: '1px solid #1d4ed8' },
  empty:       { textAlign: 'center' as const, padding: 40, color: '#9ca3af' },
  emptyBox:    { textAlign: 'center' as const, padding: 60, background: '#f9fafb', borderRadius: 16, border: '1px dashed #e5e7eb' },
  list:        { display: 'flex', flexDirection: 'column' as const, gap: 10 },
  card:        { display: 'flex', gap: 14, background: '#fff', borderRadius: 12, padding: '16px 18px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', transition: 'opacity 0.2s' },
  cardHead:    { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' as const },
  cardTitle:   { fontWeight: 600, fontSize: 14, color: '#111827', flex: 1 },
  dot:         { width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', display: 'inline-block', flexShrink: 0 },
  typeBadge:   { fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 99 },
  equip:       { fontSize: 13, color: '#4b5563', marginBottom: 6 },
  msg:         { fontSize: 13, color: '#6b7280', margin: '0 0 10px', lineHeight: 1.5, whiteSpace: 'pre-line' as const },
  foot:        { display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' as const },
  date:        { fontSize: 12, color: '#9ca3af' },
  readLabel:   { fontSize: 12, color: '#10b981' },
  unreadLabel: { fontSize: 12, color: '#3b82f6' },
};