// src/pages/admin/AdminInvoicesPage.tsx
import React, { useEffect, useState } from 'react';
import {
  FileText, Search, Download, Eye, RefreshCw, TrendingUp,
  Calendar, CheckCircle, Clock, XCircle, AlertTriangle,
  DollarSign, Filter, Printer
} from 'lucide-react';
import { PageHeader, Button, Badge } from '@/components/ui';
import apiClient from '@/lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────
interface AdminFacture {
  id: number;
  numero: string;
  statut: 'PAYEE' | 'EN_ATTENTE' | 'RETARD' | 'ANNULEE';
  montant_ht: string;
  montant_tva: string;
  montant_ttc: string;
  date_emission: string;
  date_echeance: string | null;
  date_paiement: string | null;
  pdf_url: string | null;
  location_id: number;
  client_email?: string;
  client_nom?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (v: string | number) => `${parseFloat(String(v)).toFixed(2)} DT`;
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const STATUT_CONFIG: Record<string, { label: string; color: string; dot: string; icon: React.ReactNode }> = {
  PAYEE:      { label: 'Payée',      color: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', icon: <CheckCircle size={11} /> },
  EN_ATTENTE: { label: 'En attente', color: 'bg-orange-50 text-orange-700 border-orange-200',   dot: 'bg-orange-400 animate-pulse', icon: <Clock size={11} /> },
  RETARD:     { label: 'En retard',  color: 'bg-rose-50 text-rose-700 border-rose-200',         dot: 'bg-rose-500', icon: <AlertTriangle size={11} /> },
  ANNULEE:    { label: 'Annulée',    color: 'bg-slate-50 text-slate-500 border-slate-200',      dot: 'bg-slate-400', icon: <XCircle size={11} /> },
};

// ── Page ─────────────────────────────────────────────────────────────────────
const AdminInvoicesPage: React.FC = () => {
  const [factures, setFactures] = useState<AdminFacture[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [search, setSearch]     = useState('');
  const [filterStatut, setFilterStatut] = useState<string>('all');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const fetchFactures = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/location_externe/admin/factures/');
      setFactures(res.data?.results ?? res.data ?? []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Impossible de charger les factures.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFactures(); }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const filtered = factures.filter(f => {
    const matchSearch = search === '' ||
      f.numero.toLowerCase().includes(search.toLowerCase()) ||
      (f.client_email || '').toLowerCase().includes(search.toLowerCase()) ||
      (f.client_nom || '').toLowerCase().includes(search.toLowerCase()) ||
      String(f.location_id).includes(search);
    const matchStatut = filterStatut === 'all' || f.statut === filterStatut;
    return matchSearch && matchStatut;
  });

  const total     = filtered.reduce((s, f) => s + parseFloat(f.montant_ttc), 0);
  const totalPaid = filtered.filter(f => f.statut === 'PAYEE').reduce((s, f) => s + parseFloat(f.montant_ttc), 0);
  const pending   = filtered.filter(f => f.statut === 'EN_ATTENTE').length;
  const overdue   = filtered.filter(f => f.statut === 'RETARD').length;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-medium text-white
          ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}>
          {toast.msg}
        </div>
      )}

      <PageHeader
        title="Gestion des Factures"
        subtitle="Vue globale de toutes les factures clients"
        breadcrumb={['Administration', 'Factures']}
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
            size="sm"
            onClick={fetchFactures}
            disabled={loading}
          >
            Actualiser
          </Button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total factures',  value: String(factures.length), icon: <FileText size={18} />, bg: 'bg-indigo-50', text: 'text-indigo-600', border: 'border-indigo-100' },
          { label: 'Montant encaissé', value: fmt(totalPaid),          icon: <DollarSign size={18} />, bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100' },
          { label: 'En attente',      value: String(pending),          icon: <Clock size={18} />, bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-100' },
          { label: 'En retard',       value: String(overdue),          icon: <AlertTriangle size={18} />, bg: 'bg-rose-50', text: 'text-rose-600', border: 'border-rose-100' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl border ${s.border} p-4 flex items-center gap-3`}>
            <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center ${s.text} flex-shrink-0`}>
              {s.icon}
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-56 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher par n°, client, location..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 bg-slate-50 focus:bg-white transition-colors"
            />
          </div>
          <div className="flex items-center gap-1 bg-slate-50 rounded-xl p-1 border border-slate-200">
            {(['all', 'PAYEE', 'EN_ATTENTE', 'RETARD', 'ANNULEE'] as const).map(s => (
              <button
                key={s}
                onClick={() => setFilterStatut(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all
                  ${filterStatut === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {s === 'all' ? 'Tous' : STATUT_CONFIG[s]?.label ?? s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Liste des factures</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading ? 'Chargement...' : `${filtered.length} facture${filtered.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                {['N° Facture', 'Client', 'Location', 'Émission', 'Échéance', 'Montant TTC', 'Statut', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-slate-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={8} className="px-5 py-12 text-center">
                  <RefreshCw size={28} className="mx-auto mb-2 text-slate-300 animate-spin" />
                  <p className="text-sm text-slate-400">Chargement des factures...</p>
                </td></tr>
              ) : error ? (
                <tr><td colSpan={8} className="px-5 py-12 text-center">
                  <AlertTriangle size={28} className="mx-auto mb-2 text-rose-400" />
                  <p className="text-sm text-rose-500">{error}</p>
                  <button onClick={fetchFactures} className="mt-2 text-xs text-indigo-500 hover:underline font-semibold">Réessayer</button>
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-12 text-center text-sm text-slate-400">
                  <FileText size={32} className="mx-auto mb-2 text-slate-200" />
                  Aucune facture trouvée
                </td></tr>
              ) : filtered.map(f => {
                const cfg = STATUT_CONFIG[f.statut] ?? STATUT_CONFIG['EN_ATTENTE'];
                return (
                  <tr key={f.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                          <FileText size={14} className="text-indigo-600" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{f.numero}</p>
                          <p className="text-[10px] text-slate-400">ID: #{f.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-semibold text-slate-700">{f.client_nom || '—'}</p>
                      <p className="text-[10px] text-slate-400">{f.client_email || '—'}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
                        #{f.location_id}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar size={11} />
                        {fmtDate(f.date_emission)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className={`text-xs font-medium ${f.statut === 'RETARD' ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                        {fmtDate(f.date_echeance)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-black text-slate-900">{fmt(f.montant_ttc)}</p>
                      <p className="text-[10px] text-slate-400">HT: {fmt(f.montant_ht)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full border ${cfg.color}`}>
                        {cfg.icon} {cfg.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {f.pdf_url && (
                          <a
                            href={f.pdf_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 hover:bg-indigo-50 rounded-lg text-slate-400 hover:text-indigo-600 transition-colors"
                            title="Voir PDF"
                          >
                            <Eye size={14} />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/30 flex items-center justify-between">
          <p className="text-xs text-slate-400">{filtered.length} facture{filtered.length !== 1 ? 's' : ''} affichée{filtered.length !== 1 ? 's' : ''}</p>
          <p className="text-sm font-black text-indigo-700">Total affiché : {fmt(total)}</p>
        </div>
      </div>
    </div>
  );
};

export default AdminInvoicesPage;
