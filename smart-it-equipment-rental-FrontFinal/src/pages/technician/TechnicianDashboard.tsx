import React from 'react';
import { Wrench, ClipboardList, AlertTriangle, CheckCircle, Plus, Upload, Camera } from 'lucide-react';
import { StatCard, SectionCard, StatusBadge, Button, Badge, PageHeader, Card } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { mockMaintenanceReports, mockIncidents, mockEquipments } from '@/data/mockData';
import { formatDate, timeAgo } from '@/lib/utils';

import { getEquipmentCatalog } from '@/services/AdminApi';
import type { Equipment } from '@/types';

const TechnicianDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [equipments, setEquipments] = React.useState<Equipment[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    getEquipmentCatalog()
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : res.data?.results || [];
        setEquipments(data);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const myReports = mockMaintenanceReports.filter(m => m.technicianId === user?.id);
  const inProgressReports = myReports.filter(m => m.status === 'IN_PROGRESS');
  const myIncidents = mockIncidents.filter(i => i.assignedToId === user?.id);
  const maintenanceEquipments = equipments.filter(e => e.statut === 'MAINTENANCE');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Technicien"
        subtitle="Mes interventions et diagnostics"
        breadcrumb={['Technicien', 'Dashboard']}
        actions={<Button icon={<Plus size={15} />}>Créer un rapport</Button>}
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Maintenances en cours" value={inProgressReports.length} icon={<Wrench size={18} />} iconBg="bg-amber-50" subtitle="Ce mois" />
        <StatCard title="Incidents assignés" value={myIncidents.length} icon={<AlertTriangle size={18} />} iconBg="bg-rose-50" subtitle="À traiter" />
        <StatCard title="Terminées ce mois" value={myReports.filter(m => m.status === 'COMPLETED').length} icon={<CheckCircle size={18} />} iconBg="bg-emerald-50" subtitle="Rapport clôturé" />
        <StatCard title="Retours à contrôler" value={0} icon={<ClipboardList size={18} />} iconBg="bg-cyan-50" subtitle="Checklist en attente" />
      </div>

      {/* Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Mes interventions en cours" action={<Button variant="ghost" size="sm">Voir tout</Button>}>
          <div className="divide-y divide-slate-50">
            {inProgressReports.map(m => (
              <div key={m.id} className="px-5 py-4 hover:bg-slate-50/50">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Wrench size={15} className="text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800">{m.equipment?.nom}</p>

                    <p className="text-xs text-slate-500 mt-0.5">{m.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'} · Planifiée {formatDate(m.scheduledDate)}</p>
                    {m.diagnosis && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{m.diagnosis}</p>}
                    {/* Checklist progress */}
                    {m.checklist && (
                      <div className="mt-2">
                        <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                          <span>Checklist</span>
                          <span>{m.checklist.filter(c => c.checked).length}/{m.checklist.length}</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5">
                          <div
                            className="bg-amber-400 h-1.5 rounded-full transition-all"
                            style={{ width: `${(m.checklist.filter(c => c.checked).length / m.checklist.length) * 100}%` }}
                          />
                        </div>
                        <div className="mt-2 space-y-1">
                          {m.checklist.map(item => (
                            <div key={item.id} className="flex items-center gap-2 text-xs">
                              <span className={`w-3 h-3 rounded flex items-center justify-center flex-shrink-0 ${item.checked ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-300'}`}>
                                {item.checked ? '✓' : ''}
                              </span>
                              <span className={item.checked ? 'line-through text-slate-300' : 'text-slate-600'}>{item.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="primary" className="flex-1 justify-center">Mettre à jour</Button>
                  <Button size="sm" variant="secondary" icon={<Camera size={13} />}>Photos</Button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Incidents assignés */}
        <SectionCard title="Incidents assignés" action={<Badge variant="danger" dot>{myIncidents.length}</Badge>}>
          <div className="divide-y divide-slate-50">
            {myIncidents.map(inc => (
              <div key={inc.id} className="px-5 py-4 hover:bg-slate-50/50">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-slate-800">{inc.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{inc.description}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{timeAgo(inc.createdAt)}</p>
                  </div>
                  <div className="flex flex-col gap-1 items-end">
                    <StatusBadge status={inc.severity} />
                    <StatusBadge status={inc.status} />
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="success" className="flex-1 justify-center">Résoudre</Button>
                  <Button size="sm" variant="ghost">Détail</Button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Equipment to diagnose + Upload Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SectionCard className="lg:col-span-2" title="Équipements à diagnostiquer" subtitle="En attente d'intervention">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">Chargement...</div>
          ) : (
            <div className="divide-y divide-slate-50">
              {maintenanceEquipments.map(eq => (
                <div key={eq.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50/50">
                  <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0">
                    <Wrench size={15} className="text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800">{eq.nom}</p>
                    <p className="text-xs text-slate-400">{eq.categorie.nom}</p>

                  </div>
                  <div className="flex gap-1.5">
                    <button className="px-2.5 py-1 text-xs bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors">Bon état</button>
                    <button className="px-2.5 py-1 text-xs bg-amber-50 text-amber-700 rounded-lg font-medium hover:bg-amber-100 transition-colors">À réparer</button>
                    <button className="px-2.5 py-1 text-xs bg-rose-50 text-rose-600 rounded-lg font-medium hover:bg-rose-100 transition-colors">Hors service</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>


        {/* Upload zone */}
        <Card className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-slate-800">Upload photos</p>
          <div className="flex-1 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center gap-3 py-10 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all cursor-pointer">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Upload size={20} className="text-indigo-400" />
            </div>
            <div className="text-center">
              <p className="text-xs font-medium text-slate-700">Glisser-déposer ou cliquer</p>
              <p className="text-[10px] text-slate-400 mt-0.5">JPG, PNG, HEIC · Max 10 Mo</p>
            </div>
          </div>
          <Button size="sm" variant="primary" className="w-full justify-center" icon={<Camera size={13} />}>
            Prendre une photo
          </Button>
        </Card>
      </div>
    </div>
  );
};

export default TechnicianDashboard;