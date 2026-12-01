import React, { useState } from 'react';
import { 
  XCircle, Loader, CheckCircle, AlertTriangle 
} from 'lucide-react';
import { Button } from '@/components/ui';
import { locationAPI } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { LocationRequest } from '@/types/location';

interface ProlongationModalProps {
  request: LocationRequest | { id: number; equipment: { nom: string }; end_date: string };
  onClose: () => void;
  onSuccess: () => void;
}

export const ProlongationModal: React.FC<ProlongationModalProps> = ({ request, onClose, onSuccess }) => {
  const [newEndDate, setNewEndDate] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{ is_available: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const minDate = new Date(request.end_date);
  minDate.setDate(minDate.getDate() + 1);
  const minDateStr = minDate.toISOString().split('T')[0];

  const handleCheck = async () => {
    if (!newEndDate) return;
    setChecking(true);
    try {
      const result = await locationAPI.checkProlongation(request.id, newEndDate);
      setCheckResult(result);
    } catch {
      setCheckResult(null);
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async () => {
    if (!newEndDate) return;
    setLoading(true);
    setError('');
    try {
      const result = await locationAPI.prolongRequest(request.id, newEndDate);
      setSuccess(result.message);
      setTimeout(() => { onSuccess(); onClose(); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la prolongation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">Prolonger la location</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <XCircle size={20} />
          </button>
        </div>

        <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
          <p className="font-semibold text-slate-700">{request.equipment.nom}</p>
          <p className="text-slate-500">
            Fin actuelle : <span className="font-medium text-slate-700">{formatDate(request.end_date)}</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nouvelle date de fin
          </label>
          <div className="flex gap-2">
            <input
              type="date" min={minDateStr} value={newEndDate}
              onChange={e => { setNewEndDate(e.target.value); setCheckResult(null); }}
              className="flex-1 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <Button size="sm" variant="secondary" onClick={handleCheck} disabled={!newEndDate || checking}>
              {checking ? <Loader size={13} className="animate-spin" /> : 'Vérifier'}
            </Button>
          </div>
        </div>

        {checkResult && (
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
            checkResult.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
          }`}>
            {checkResult.is_available ? <CheckCircle size={13} /> : <AlertTriangle size={13} />}
            {checkResult.message}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 rounded-lg text-xs text-rose-700">
            <XCircle size={13} /> {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg text-xs text-emerald-700">
            <CheckCircle size={13} /> {success}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">Annuler</Button>
          <Button
            onClick={handleSubmit}
            disabled={!newEndDate || loading || (checkResult !== null && !checkResult.is_available)}
            className="flex-1"
          >
            {loading ? <Loader size={13} className="animate-spin" /> : 'Prolonger'}
          </Button>
        </div>
      </div>
    </div>
  );
};
