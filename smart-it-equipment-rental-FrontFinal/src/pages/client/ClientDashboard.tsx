import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  ShoppingCart, CreditCard, Star, AlertCircle,
  Package, CheckCircle, ArrowRight, Computer, PenLine, FileText, AlertTriangle, Bell, X,
} from 'lucide-react';
import { StatCard, SectionCard, StatusBadge, Button, Badge, Card, PageHeader } from '@/components/ui';
import { mockInvoices, mockPenalties } from '@/data/mockData';
import { formatCurrency, formatDate } from '@/lib/utils';
import { getEquipmentCatalog } from '@/services/AdminApi';
import { getMesDemandes, getMesPenalites, LocationExterneItem, Penalite } from '@/services/locationExterneApi';
import type { Equipment } from '@/types';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

const SCORE_HISTORY: { date: string; score: number }[] = [];

const ClientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [recommendedEquipment, setRecommendedEquipment] = React.useState<Equipment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [rentals, setRentals] = React.useState<LocationExterneItem[]>([]);
  const [penalties, setPenalties] = React.useState<Penalite[]>([]);
  const [bannerDismissed, setBannerDismissed] = React.useState(false);

  React.useEffect(() => {
    getEquipmentCatalog({ statut: 'DISPONIBLE' })
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
        setRecommendedEquipment(data.filter(Boolean).slice(0, 4));
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));

    getMesDemandes()
      .then(r => setRentals(r.data.results))
      .catch(() => {});

    getMesPenalites()
      .then(r => setPenalties(r.data.results ?? []))
      .catch(() => {});
  }, []);

  // Active (unpaid) penalties to notify the client
  const unpaidPenalties = penalties.filter(p => !['SOLDEE'].includes(p.statut));
  const totalUnpaid = unpaidPenalties.reduce((s, p) => s + parseFloat(p.montant), 0);
  const newPenalties = unpaidPenalties.filter(p => p.statut === 'EN_ATTENTE' || p.statut === 'NOTIFIEE');

  const score = user?.client_score ?? { score: 70, level: 'SILVER', onTimeReturns: 0, totalRentals: 0 };
  const activeRentals    = rentals.filter(r => r.statut === 'ACTIVE');
  const overdueRentals   = rentals.filter(r => r.statut === 'TERMINEE');
  const pendingInvoices  = mockInvoices.filter(i => i?.status === 'SENT' || i?.status === 'OVERDUE');
  const contractRentals  = rentals.filter(r => ['VALIDEE', 'EN_ATTENTE_PAIEMENT', 'ACTIVE', 'PAYEE'].includes(r.statut));

  const scoreColor = score.score >= 90 ? 'text-emerald-600' : score.score >= 70 ? 'text-indigo-600' : 'text-amber-600';
  const scoreLabel = score.level === 'PLATINUM' ? '🏆 Platine' : score.level === 'GOLD' ? '🥇 Or' : score.level === 'SILVER' ? '🥈 Argent' : '🥉 Bronze';

  return (
    <div className="space-y-6">

      {/* ── Penalty Notification Banner ──────────────────────────────────────── */}
      {!bannerDismissed && newPenalties.length > 0 && (
        <div className="relative overflow-hidden bg-gradient-to-r from-rose-600 to-red-600 rounded-2xl px-5 py-4 flex items-start gap-4 shadow-lg shadow-rose-100">
          {/* Decorative circles */}
          <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10" />
          <div className="absolute -right-2 top-3 w-14 h-14 rounded-full bg-white/10" />

          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Bell size={20} className="text-white" />
          </div>

          <div className="flex-1 min-w-0 z-10">
            <p className="text-white font-bold text-sm">
              {newPenalties.length === 1
                ? '⚠️ Une nouvelle pénalité a été émise contre vous'
                : `⚠️ ${newPenalties.length} nouvelles pénalités ont été émises`}
            </p>
            <p className="text-white/85 text-xs mt-1">
              Montant total dû :{' '}
              <span className="font-black text-white">{totalUnpaid.toFixed(2)} DT</span>
              {' '}· Vous pouvez contester dans les 30 jours.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {newPenalties.slice(0, 3).map(p => (
                <span key={p.id} className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/20 rounded-lg text-[11px] text-white font-semibold">
                  <AlertTriangle size={10} />
                  {p.type_penalite === 'RETARD' ? 'Retard' : p.type_penalite === 'DEGRADATION' ? 'Dégradation' : p.type_penalite === 'PERTE' ? 'Perte' : 'Autre'}
                  &nbsp;— {parseFloat(p.montant).toFixed(2)} DT
                </span>
              ))}
            </div>
            <button
              onClick={() => navigate('/client/penalties')}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 bg-white text-rose-700 font-bold text-xs rounded-lg hover:bg-rose-50 transition-colors shadow-sm"
            >
              Voir mes pénalités <ArrowRight size={12} />
            </button>
          </div>

          <button
            onClick={() => setBannerDismissed(true)}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors z-10 flex-shrink-0"
            title="Fermer"
          >
            <X size={14} className="text-white" />
          </button>
        </div>
      )}


      <PageHeader
        title="Mon Espace Client"
        subtitle="Gérez vos locations, contrats et factures"
        breadcrumb={['Client', 'Tableau de bord']}
        actions={
          <Button icon={<ShoppingCart size={15} />} onClick={() => navigate('/catalog')}>Réserver un équipement</Button>
        }
      />

      {/* Score + KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">

        <Card className="flex flex-col items-center justify-center text-center py-6 gap-2 card-hover">
          <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center">
            <Star size={28} className="text-indigo-500" />
          </div>
          <p className={`text-4xl font-black ${scoreColor}`}>{score?.score ?? 0}</p>
          <p className="text-xs text-slate-500 font-medium">Indice de confiance</p>
          <Badge variant="success">{scoreLabel || 'N/A'}</Badge>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1">
            <div className="bg-indigo-500 h-1.5 rounded-full transition-all" style={{ width: `${score?.score ?? 0}%` }} />
          </div>
          <p className="text-[10px] text-slate-400">{score?.onTimeReturns ?? 0}/{score?.totalRentals ?? 0} retours à l'heure</p>
        </Card>

        <StatCard title="Locations actives" value={activeRentals.length} icon={<Package size={18} />} iconBg="bg-indigo-50" subtitle="En cours" />
        <StatCard title="Factures en attente" value={pendingInvoices.length} icon={<CreditCard size={18} />} iconBg="bg-amber-50" subtitle={`Total : ${formatCurrency(pendingInvoices.reduce((s, i) => s + (i?.total ?? 0), 0))}`} />
        <StatCard title="Locations en retard" value={overdueRentals.length} icon={<AlertCircle size={18} />} iconBg="bg-rose-50"
          delta={overdueRentals.length > 0 ? "Retours urgents" : "Aucun retard"} deltaPositive={overdueRentals.length === 0} />
      </div>

      {/* Score Evolution + Active Rentals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Score evolution */}
        <SectionCard title="Évolution de mon score" subtitle="6 derniers mois">
          <div className="p-4 pt-2">
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={SCORE_HISTORY}>
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 10, border: '1px solid #f1f5f9' }} formatter={(v) => [`${v}/100`, 'Score']} />
                <Area type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={2} fill="url(#scoreGrad)" dot={{ fill: '#6366f1', r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Mes réservations actives */}
        <SectionCard className="lg:col-span-2" title="Mes réservations en cours" action={<Button variant="ghost" size="sm" onClick={() => navigate('/client/rentals')}>Voir tout</Button>}>
          {activeRentals.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">Aucune location active</div>
          ) : (
            <div className="divide-y divide-slate-50">
              {activeRentals.map(r => (
                <div key={r.id} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50/50 cursor-pointer" onClick={() => navigate(`/client/rentals/${r.id}`)}>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                    <Computer size={18} className="text-indigo-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800">Demande #{r.id}</p>
                    <p className="text-xs text-slate-400">{r.date_debut} → {r.date_fin} · {r.nb_equipements} équip.</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">{formatCurrency(parseFloat(r.montant_ttc))}</p>
                    <StatusBadge status={r.statut} className="mt-0.5" />
                  </div>
                  <ArrowRight size={16} className="text-slate-300 flex-shrink-0" />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Invoices + Contracts + Penalties */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Factures */}
        <SectionCard title="Mes factures" action={<Button variant="ghost" size="sm">Voir tout</Button>}>
          <div className="divide-y divide-slate-50">
            {mockInvoices.map(inv => (
              <div key={inv.id} className="px-5 py-3 hover:bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">{inv.number}</p>
                  <StatusBadge status={inv.status} />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <p className="text-xs text-slate-400">Échéance {formatDate(inv.dueDate)}</p>
                  <p className="text-xs font-bold text-slate-900">{formatCurrency(inv.total)}</p>
                </div>
                {inv.status === 'OVERDUE' && (
                  <Button size="sm" variant="primary" className="mt-2 w-full justify-center">Payer maintenant</Button>
                )}
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Contrats */}
        <SectionCard title="Mes contrats" action={<Button variant="ghost" size="sm" onClick={() => navigate('/client/rentals')}>Voir tout</Button>}>
          <div className="divide-y divide-slate-50">
            {contractRentals.length === 0 ? (
              <div className="py-8 text-center">
                <FileText size={28} className="text-slate-200 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Aucun contrat pour le moment</p>
                <button
                  onClick={() => navigate('/client/rentals/new')}
                  className="mt-3 text-xs text-indigo-500 hover:underline font-medium"
                >
                  Faire une demande de location
                </button>
              </div>
            ) : contractRentals.map(r => {
              const needsSign = r.statut === 'VALIDEE' && !r.contrat_signe && !r.contrat_general_signe;
              const isSigned  = r.contrat_signe || r.contrat_general_signe;
              return (
                <div
                  key={r.id}
                  className="px-5 py-4 hover:bg-slate-50/50 cursor-pointer"
                  onClick={() => {
                    if (needsSign) navigate(`/client/contrat/${r.id}/signer`);
                    else navigate(`/client/rentals/${r.id}`);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isSigned ? 'bg-emerald-50' : needsSign ? 'bg-purple-50' : 'bg-slate-50'
                      }`}>
                        {isSigned ? (
                          <CheckCircle size={14} className="text-emerald-500" />
                        ) : needsSign ? (
                          <PenLine size={14} className="text-purple-500" />
                        ) : (
                          <FileText size={14} className="text-slate-400" />
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-800">LOC-{String(r.id).padStart(4, '0')}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      needsSign ? 'bg-purple-100 text-purple-700' :
                      isSigned  ? 'bg-emerald-100 text-emerald-700' :
                                  'bg-slate-100 text-slate-500'
                    }`}>
                      {needsSign ? '✏ À signer' : isSigned ? '✓ Signé' : r.statut.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">{r.date_debut} → {r.date_fin}</p>
                  <p className="text-xs font-bold text-slate-900 mt-1">{parseFloat(r.montant_ttc).toFixed(2)} DT</p>
                  {needsSign && (
                    <p className="text-[10px] text-purple-600 mt-1 font-medium">Cliquez pour signer →</p>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Pénalités */}
        <SectionCard title="Pénalités" action={<Badge variant={mockPenalties.length > 0 ? 'danger' : 'success'}>{mockPenalties.length}</Badge>}>
          <div className="divide-y divide-slate-50">
            {mockPenalties.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle size={28} className="text-emerald-400 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Aucune pénalité</p>
              </div>
            ) : mockPenalties.map(p => (
              <div key={p.id} className="px-5 py-3 hover:bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <StatusBadge status={p.status} />
                  <p className="text-xs font-bold text-rose-600">{formatCurrency(p.amount)}</p>
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{p.reason}</p>
                {p.status === 'CONTESTED' && (
                  <p className="text-[10px] text-amber-600 mt-1">En cours de contestation</p>
                )}
                <button className="mt-2 text-xs text-indigo-600 font-medium hover:underline">
                  {p.status === 'PENDING' ? 'Contester' : 'Voir le dossier'} →
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Recommended Equipment */}
      <SectionCard
        title="Catalogue recommandé"
        subtitle="Équipements disponibles adaptés à votre profil"
        action={<Button variant="secondary" size="sm" icon={<ArrowRight size={14} />} onClick={() => navigate('/catalog')}>Voir tout le catalogue</Button>}
      >
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            <div className="col-span-full py-12 text-center text-slate-400">Chargement des recommandations...</div>
          ) : recommendedEquipment.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400">Aucun équipement disponible pour le moment.</div>
          ) : (
            recommendedEquipment.map(eq => (
              <div key={eq.id} className="border border-slate-100 rounded-xl p-4 hover:border-indigo-200 hover:shadow-sm transition-all cursor-pointer group" onClick={() => navigate(`/client/catalog/${eq.id}`)}>
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-50 to-cyan-50 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <Computer size={20} className="text-indigo-500" />
                </div>
                <p className="text-xs font-semibold text-slate-800 line-clamp-2 leading-tight">
                  {eq.nom ?? 'Équipement sans nom'}
                </p>
                {/* FIX: optional chaining on eq.categorie */}
                <p className="text-[10px] text-slate-400 mt-1">
                  {eq.marque ?? '—'} · {eq.categorie?.nom ?? 'Non classé'}
                </p>
                <div className="flex items-center justify-between mt-3">
                  <p className="text-sm font-bold text-indigo-600">
                    {eq.prix != null ? formatCurrency(eq.prix) : '—'}
                    <span className="text-xs font-normal text-slate-400">/j</span>
                  </p>
                  <StatusBadge status={eq.statut} />
                </div>
                <Button size="sm" variant="secondary" className="w-full mt-3 justify-center">Réserver</Button>
              </div>
            ))
          )}
        </div>
      </SectionCard>
    </div>
  );
};

export default ClientDashboard;