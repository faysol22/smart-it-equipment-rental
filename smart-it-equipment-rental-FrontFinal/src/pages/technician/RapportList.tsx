// src/pages/it-manager/RapportList.tsx
import React from 'react'
import { useNavigate } from 'react-router-dom'
import type { RapportListItem, EtatEquipement, ValiderRetourPayload, DiagnosticPayload } from '@/types/retour.types'
// src/hooks/useRetour.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getRapportList, scanQRCode, soumettreDiagnostic, validerRetour } from '@/services/retourApi'

{/*
// ── Scan QR ───────────────────────────────────────────────────
const useScanQR = (qr_uuid: string) =>
  useQuery({
    queryKey: ['scan-qr', qr_uuid],
    queryFn: () => scanQRCode(qr_uuid),
    enabled: !!qr_uuid,
    retry: false,
  })

// ── Valider retour ────────────────────────────────────────────
const useValiderRetour = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ValiderRetourPayload) => validerRetour(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rapports'] })
    },
  })
}
*/}
// ── Liste rapports brouillons ─────────────────────────────────
const useRapportList = () =>
  useQuery({
    queryKey: ['rapports'],
    queryFn: getRapportList,
  })

// ── Détail rapport ────────────────────────────────────────────

const etatConfig: Record<EtatEquipement, { label: string; color: string }> = {
  bon: { label: 'Bon état', color: 'bg-green-100 text-green-700' },
  reparer: { label: 'À réparer', color: 'bg-amber-100 text-amber-700' },
  hs: { label: 'Hors service', color: 'bg-red-100 text-red-700' },
}

const RapportList: React.FC = () => {
  const navigate = useNavigate()
  const { data: rapports, isLoading, isError, refetch } = useRapportList()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Chargement des rapports...</p>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center text-3xl">⚠️</div>
        <p className="text-slate-600 font-medium">Erreur lors du chargement</p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors"
        >
          Réessayer
        </button>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Rapports en attente</h1>
          <p className="text-slate-500 text-sm mt-1">
            {rapports?.length ?? 0} rapport(s) en attente de diagnostic technicien
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors"
        >
          🔄 Actualiser
        </button>
      </div>

      {/* Empty state */}
      {(!rapports || rapports.length === 0) && (
        <div className="flex flex-col items-center justify-center min-h-64 gap-4 bg-white rounded-2xl border border-slate-100 p-10">
          <div className="w-16 h-16 rounded-2xl bg-green-50 flex items-center justify-center text-3xl">✅</div>
          <p className="text-slate-700 font-semibold">Aucun rapport en attente</p>
          <p className="text-slate-400 text-sm">Tous les diagnostics sont à jour.</p>
        </div>
      )}

      {/* Table */}
      {rapports && rapports.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left px-6 py-4 text-slate-500 font-medium">#</th>
                <th className="text-left px-6 py-4 text-slate-500 font-medium">Équipement</th>
                <th className="text-left px-6 py-4 text-slate-500 font-medium">État constaté</th>
                <th className="text-left px-6 py-4 text-slate-500 font-medium">Date de création</th>
                <th className="text-right px-6 py-4 text-slate-500 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rapports.map((rapport: RapportListItem) => {
                const etat = etatConfig[rapport.etat_initial] ?? {
                  label: rapport.etat_initial,
                  color: 'bg-slate-100 text-slate-600',
                }
                return (
                  <tr key={rapport.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 text-slate-400 font-mono">#{rapport.id}</td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-slate-800">{rapport.equipement}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${etat.color}`}>
                        {etat.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {new Date(rapport.date_generation).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() =>
                          navigate(`/technician/diagnostic/${rapport.id}`)
                        }
                        className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 transition-colors"
                      >
                        Voir le rapport →
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default RapportList