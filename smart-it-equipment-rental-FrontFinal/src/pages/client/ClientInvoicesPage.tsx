// src/pages/client/ClientInvoicesPage.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText, Download, Printer, Eye, Search,
  AlertCircle, Loader2,
  ArrowLeft, TrendingUp, Calendar,
} from 'lucide-react';
import axios from 'axios';

// ── Axios instance with auth token ────────────────────────────────────────────
const api = axios.create({ baseURL: 'http://localhost:8000' });
api.interceptors.request.use((cfg) => {
  try {
    const auth = localStorage.getItem('it-park-auth');
    if (auth) {
      const token = JSON.parse(auth)?.state?.accessToken;
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return cfg;
});

// ── Types ─────────────────────────────────────────────────────────────────────
interface Facture {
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
}



// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (v: string | number) =>
  `${parseFloat(String(v)).toFixed(2)} DT`;

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────
const ClientInvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const [factures, setFactures]   = useState<Facture[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [search, setSearch]       = useState('');

  // ── Fetch ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    api.get('/api/location_externe/factures/mes/')
      .then((r) => setFactures(r.data?.results ?? r.data ?? []))
      .catch((e) => {
        const msg = e?.response?.data?.error || e?.response?.data?.detail || 'Impossible de charger vos factures.';
        setError(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Computed ──────────────────────────────────────────────────────────────
  const filtered = factures.filter((f) => {
    const matchSearch = search === '' ||
      f.numero.toLowerCase().includes(search.toLowerCase()) ||
      String(f.location_id).includes(search);
    return matchSearch;
  });

  const total     = factures.reduce((s, f) => s + parseFloat(f.montant_ttc), 0);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50/30 px-4 py-8 sm:px-8">

      {/* Header */}
      <div className="max-w-5xl mx-auto mb-8">
        <button
          onClick={() => navigate('/client/dashboard')}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-700 font-semibold mb-6 transition-colors"
        >
          <ArrowLeft size={15} /> Tableau de bord
        </button>

        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Mes Factures</h1>
            <p className="text-slate-500 mt-1 text-sm">Historique de toutes vos factures de location</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <KpiCard
            icon={<FileText size={20} />}
            label="Total factures"
            value={String(factures.length)}
            color="indigo"
          />
          <KpiCard
            icon={<TrendingUp size={20} />}
            label="Montant total TTC"
            value={fmt(total)}
            color="amber"
          />
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-5xl mx-auto">

        {/* Search + Filter bar */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-5 py-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher par numéro ou N° location…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 rounded-xl text-sm font-medium text-slate-700 border border-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-400 transition"
            />
          </div>
        </div>

        {/* Content */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-24 flex flex-col items-center gap-3 text-slate-400">
              <Loader2 size={32} className="animate-spin text-indigo-400" />
              <span className="text-sm font-medium">Chargement des factures…</span>
            </div>
          ) : error ? (
            <div className="py-20 text-center space-y-3 px-6">
              <AlertCircle size={36} className="text-rose-400 mx-auto" />
              <p className="text-sm text-rose-500 font-medium">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="text-xs text-indigo-500 hover:underline font-semibold"
              >
                Réessayer
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-24 text-center space-y-3">
              <FileText size={40} className="text-slate-200 mx-auto" />
              <p className="text-sm font-semibold text-slate-500">Aucune facture trouvée</p>
              <p className="text-xs text-slate-400">Vos factures apparaîtront ici après paiement.</p>
            </div>
          ) : (
            <>
              {/* Table header */}
              <div className="hidden sm:grid grid-cols-12 gap-3 px-6 py-3 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <div className="col-span-4">N° Facture</div>
                <div className="col-span-2">Location</div>
                <div className="col-span-3">Émission</div>
                <div className="col-span-2 text-right">Montant TTC</div>
                <div className="col-span-1 text-right">Action</div>
              </div>

              {/* Rows */}
              <div className="divide-y divide-slate-50">
                {filtered.map((f) => {
                  return (
                    <div
                      key={f.id}
                      className="sm:grid sm:grid-cols-12 sm:gap-3 flex flex-col gap-2 px-6 py-4 hover:bg-indigo-50/20 transition-colors group"
                    >
                      {/* N° Facture */}
                      <div className="col-span-4 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                          <FileText size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-black text-slate-800">{f.numero}</p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            Échéance : {fmtDate(f.date_echeance)}
                          </p>
                        </div>
                      </div>

                      {/* Location */}
                      <div className="col-span-2 flex items-center">
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
                          #{f.location_id}
                        </span>
                      </div>

                      {/* Date émission */}
                      <div className="col-span-3 flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar size={12} className="shrink-0" />
                        {fmtDate(f.date_emission)}
                      </div>

                      {/* Montant TTC */}
                      <div className="col-span-2 flex items-center justify-end">
                        <p className="text-sm font-black text-slate-800">{fmt(f.montant_ttc)}</p>
                      </div>

                      {/* Actions */}
                      <div className="col-span-1 flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/client/rentals/${f.location_id}/facture`)}
                          className="p-2 rounded-xl text-indigo-400 hover:bg-indigo-100 transition-colors"
                          title="Voir la facture"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          onClick={() => navigate(`/client/rentals/${f.location_id}/facture?print=1`)}
                          className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 transition-colors"
                          title="Imprimer"
                        >
                          <Printer size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer total */}
              <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 to-cyan-50 border-t border-indigo-100 flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {filtered.length} facture{filtered.length > 1 ? 's' : ''} affichée{filtered.length > 1 ? 's' : ''}
                </p>
                <p className="text-sm font-black text-indigo-700">
                  Total : {fmt(filtered.reduce((s, f) => s + parseFloat(f.montant_ttc), 0))}
                </p>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
};

// ── KPI Card ─────────────────────────────────────────────────────────────────
const COLOR_MAP: Record<string, string> = {
  indigo:  'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber:   'bg-amber-50 text-amber-600',
};

const KpiCard: React.FC<{ icon: React.ReactNode; label: string; value: string; color: string }> = ({
  icon, label, value, color,
}) => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-5 py-4 flex items-center gap-4">
    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${COLOR_MAP[color] ?? ''}`}>
      {icon}
    </div>
    <div>
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
      <p className="text-xl font-black text-slate-800 mt-0.5">{value}</p>
    </div>
  </div>
);

export default ClientInvoicesPage;
