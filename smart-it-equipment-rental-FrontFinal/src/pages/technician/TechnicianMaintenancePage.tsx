// src/pages/technician/TechnicianMaintenancePage.tsx
import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Wrench, Monitor, Laptop, Server, Printer, Globe, Smartphone,
  Package, RefreshCw, Calendar, Clock, Activity, ChevronRight,
  FileText, AlertCircle
} from 'lucide-react'
import apiClient from '@/lib/apiClient'

// ─── Types ────────────────────────────────────────────────────────────────────
interface MaintenanceEquipment {
  id: number
  nom: string
  marque: string
  modele: string
  statut: string
  categorie: { nom: string } | string
  dateAchat?: string
  compteurUtilisation?: number
  total_rental_days?: number
  derniereMaintenance?: string
  prix?: number
  valeur_achat?: number
  photos?: { image: string }[]
  image?: string
  main_image_url?: string
  maintenance_periods?: {
    id: number
    date_debut: string
    date_fin: string
    motif: string
    created_by_name?: string
  }[]
}

// ─── Category Icons ───────────────────────────────────────────────────────────
const CAT_ICONS: Record<string, React.ElementType> = {
  'Ordinateur portable': Laptop,
  'Ordinateur fixe': Monitor,
  'Serveur': Server,
  'Imprimante': Printer,
  'Réseau': Globe,
  'Téléphone': Smartphone,
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ statut }: { statut: string }) {
  const isMaint = statut?.toUpperCase() === 'MAINTENANCE'
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '6px',
      padding: '4px 12px', borderRadius: '999px',
      background: isMaint ? '#fef3c7' : '#f1f5f9',
      color: isMaint ? '#92400e' : '#64748b',
      fontSize: '11px', fontWeight: 800, letterSpacing: '0.04em',
      border: `1px solid ${isMaint ? '#fde68a' : '#e2e8f0'}`,
    }}>
      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isMaint ? '#f59e0b' : '#94a3b8', flexShrink: 0 }} />
      {isMaint ? 'EN MAINTENANCE' : statut}
    </span>
  )
}

// ─── Equipment Card ───────────────────────────────────────────────────────────
function EquipmentCard({ eq, onCreateReport }: { eq: MaintenanceEquipment; onCreateReport: (eq: MaintenanceEquipment) => void }) {
  const catName = typeof eq.categorie === 'object' ? eq.categorie?.nom : (eq.categorie ?? 'Autre')
  const Icon = CAT_ICONS[catName] ?? Package
  const photoUrl = eq.photos && eq.photos.length > 0 ? eq.photos[0].image : (eq.image || eq.main_image_url || null)
  const lastPeriod = eq.maintenance_periods?.slice(-1)[0]

  return (
    <div style={{
      background: '#fff', borderRadius: '24px',
      border: '1px solid #fde68a',
      boxShadow: '0 2px 12px rgba(245,158,11,0.08)',
      overflow: 'hidden', display: 'flex', flexDirection: 'column',
      transition: 'box-shadow 0.2s, transform 0.2s',
    }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 32px rgba(245,158,11,0.18)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 12px rgba(245,158,11,0.08)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; }}
    >
      {/* Orange top accent */}
      <div style={{ height: '4px', background: 'linear-gradient(90deg, #f59e0b, #fbbf24)' }} />

      <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '14px',
            background: '#fef3c7', color: '#92400e',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, overflow: 'hidden',
          }}>
            {photoUrl ? (
              <img src={photoUrl} alt={eq.nom} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '14px' }} />
            ) : (
              <Icon size={22} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: '0 0 4px 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {eq.nom}
            </h3>
            <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>{eq.marque} {eq.modele}</p>
          </div>
          <StatusBadge statut={eq.statut} />
        </div>

        {/* Info Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          {[
            { icon: Calendar, label: 'Acquisition', value: eq.dateAchat || '—' },
            { icon: Activity,  label: 'Cycles de location', value: `${eq.compteurUtilisation || 0} cycles` },
            { icon: Clock,     label: 'Jours de location',  value: `${eq.total_rental_days || 0} jours` },
            { icon: Wrench,    label: 'Dernière maintenance', value: eq.derniereMaintenance || '—' },
          ].map((item, i) => (
            <div key={i} style={{ padding: '10px 12px', background: '#fafafa', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94a3b8', marginBottom: '5px' }}>
                <item.icon size={12} />
                <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{item.label}</span>
              </div>
              <p style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{item.value}</p>
            </div>
          ))}
        </div>

        {/* Maintenance Period Info */}
        {lastPeriod && (
          <div style={{ padding: '12px 14px', background: '#fffbeb', borderRadius: '14px', border: '1px solid #fde68a' }}>
            <p style={{ fontSize: '11px', fontWeight: 700, color: '#92400e', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertCircle size={12} /> INTERVENTION PLANIFIÉE
            </p>
            <p style={{ fontSize: '12px', color: '#78350f', margin: 0 }}>
              📅 {lastPeriod.date_debut} → {lastPeriod.date_fin}
            </p>
            {lastPeriod.motif && (
              <p style={{ fontSize: '12px', color: '#92400e', margin: '4px 0 0 0', fontStyle: 'italic' }}>
                Motif : {lastPeriod.motif}
              </p>
            )}
          </div>
        )}
      </div>

      {/* CTA Button */}
      <div style={{ padding: '0 20px 20px' }}>
        <button
          onClick={() => onCreateReport(eq)}
          style={{
            width: '100%', padding: '12px', borderRadius: '14px',
            border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
            background: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
            color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            boxShadow: '0 4px 12px rgba(245,158,11,0.3)',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 6px 20px rgba(245,158,11,0.4)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 12px rgba(245,158,11,0.3)'; }}
        >
          <FileText size={15} />
          Créer un Rapport
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}

// ─── Create Report Modal ──────────────────────────────────────────────────────
function CreateReportModal({ eq, onClose }: { eq: MaintenanceEquipment; onClose: () => void }) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async () => {
    setLoading(true)
    setError('')
    try {
      // Create a retour first (or find existing one) and generate a rapport brouillon
      const { data } = await apiClient.post('/locationinterne/maintenance/rapports/creer/', {
        equipement_id: eq.id,
      })
      // Navigate to the diagnostic page with the new rapport id
      navigate(`/technician/diagnostic/${data.rapport_id}`)
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.detail || 'Erreur lors de la création du rapport.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
    }} onClick={onClose}>
      <div style={{
        background: '#fff', borderRadius: '24px', padding: '32px',
        maxWidth: '440px', width: '100%', position: 'relative',
        boxShadow: '0 20px 60px rgba(0,0,0,0.15)'
      }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#fef3c7', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileText size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Créer un Rapport</h2>
            <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>{eq.nom}</p>
          </div>
        </div>

        <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.6, marginBottom: '24px' }}>
          Un rapport de maintenance sera créé pour cet équipement. Vous pourrez y saisir vos observations, 
          le coût d'intervention et votre recommandation technique.
        </p>

        {error && (
          <div style={{ padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', marginBottom: '16px' }}>
            <p style={{ color: '#dc2626', fontSize: '13px', margin: 0 }}>⚠️ {error}</p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#64748b', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
          >
            Annuler
          </button>
          <button
            onClick={handleCreate}
            disabled={loading}
            style={{
              flex: 2, padding: '12px', borderRadius: '12px', border: 'none',
              background: loading ? '#fde68a' : 'linear-gradient(135deg, #f59e0b, #fbbf24)',
              color: '#fff', fontWeight: 700, fontSize: '13px', cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            }}
          >
            {loading ? (
              <>
                <span style={{ width: '14px', height: '14px', border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                Création…
              </>
            ) : (
              <><FileText size={15} /> Créer le rapport</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TechnicianMaintenancePage() {
  const [equipments, setEquipments] = useState<MaintenanceEquipment[]>([])
  const [loading, setLoading]       = useState(true)
  const [selected, setSelected]     = useState<MaintenanceEquipment | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    // Fetch equipment filtered to MAINTENANCE status
    apiClient.get('/catalogue/AfficheCatalogue/', { params: { statut: 'MAINTENANCE', page_size: 100 } })
      .then(res => {
        const items = res.data?.results ?? res.data ?? []
        setEquipments(Array.isArray(items) ? items : [])
      })
      .catch(() => setEquipments([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '32px 24px', fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {selected && <CreateReportModal eq={selected} onClose={() => setSelected(null)} />}

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '40px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '999px', background: '#fef3c7', color: '#92400e', fontSize: '12px', fontWeight: 700, marginBottom: '12px' }}>
            <Wrench size={14} />
            MAINTENANCES EN COURS
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px 0', letterSpacing: '-0.02em' }}>
            Équipements à traiter
          </h1>
          <p style={{ fontSize: '15px', color: '#64748b', margin: 0 }}>
            Liste des équipements déclarés en maintenance par le Responsable IT
          </p>
        </div>
        <button
          onClick={load}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#fff', color: '#0f172a', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
        >
          <RefreshCw size={16} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} /> Actualiser
        </button>
      </div>

      {/* ── KPIs ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '36px' }}>
        {[
          { label: 'En attente', value: loading ? '…' : equipments.length, color: '#f59e0b', icon: Wrench },
          { label: 'Planifiées', value: loading ? '…' : equipments.filter(e => e.maintenance_periods && e.maintenance_periods.length > 0).length, color: '#6366f1', icon: Calendar },
          { label: 'Rapports à créer', value: loading ? '…' : equipments.length, color: '#dc2626', icon: FileText },
        ].map((kpi, i) => (
          <div key={i} style={{ background: '#fff', borderRadius: '20px', border: '1px solid #f1f5f9', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: `${kpi.color}18`, color: kpi.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
              <kpi.icon size={20} />
            </div>
            <div style={{ fontSize: '30px', fontWeight: 800, color: '#0f172a' }}>{kpi.value}</div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: '4px' }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* ── Grid ── */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '24px' }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ height: '340px', background: '#fff', borderRadius: '24px', border: '1px solid #f1f5f9', animation: 'pulse 2s infinite' }} />
          ))}
        </div>
      ) : equipments.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '100px 0' }}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}>✅</div>
          <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>Aucun équipement en maintenance</h3>
          <p style={{ fontSize: '14px', color: '#64748b' }}>
            Le Responsable IT n'a pas encore planifié d'interventions.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '24px' }}>
          {equipments.map(eq => (
            <EquipmentCard key={eq.id} eq={eq} onCreateReport={setSelected} />
          ))}
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  )
}
