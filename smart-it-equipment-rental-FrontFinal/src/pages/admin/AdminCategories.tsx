import React, { useEffect, useState } from 'react';
import {
  Plus, Pencil, Trash2, Tag, Check, X, Loader2
} from 'lucide-react';
import { Button, PageHeader, SectionCard } from '@/components/ui';
import {
  getCategories,
  createCategorie,
  updateCategorie,
  deleteCategorie,
} from '@/services/AdminApi';
import { Category } from '@/types';



const AdminCategories: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // --- Inline create state ---
  const [showCreate, setShowCreate] = useState(false);
  const [createNom, setCreateNom] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // --- Inline edit state ---
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNom, setEditNom] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // --- Delete state ---
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // ── Fetch ──────────────────────────────────────────────
  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await getCategories();
      setCategories(Array.isArray(res.data) ? res.data : res.data.results ?? []);
    } catch {
      setError('Impossible de charger les catégories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  // ── Create ─────────────────────────────────────────────
  const handleCreate = async () => {
    if (!createNom.trim()) return;
    try {
      setCreating(true);
      const res = await createCategorie({ nom: createNom, description: createDesc });
      setCategories(prev => [...prev, res.data]);
      setCreateNom('');
      setCreateDesc('');
      setShowCreate(false);
    } catch {
      alert('Erreur lors de la création.');
    } finally {
      setCreating(false);
    }
  };

  // ── Edit ───────────────────────────────────────────────
  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditNom(cat.nom);
    setEditDesc(cat.description ?? '');
  };

  const cancelEdit = () => setEditingId(null);

  const handleSave = async (id: number) => {
    if (!editNom.trim()) return;
    try {
      setSaving(true);
      const res = await updateCategorie(id, { nom: editNom, description: editDesc });
      setCategories(prev => prev.map(c => c.id === id ? res.data : c));
      setEditingId(null);
    } catch {
      alert('Erreur lors de la modification.');
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────
 const handleDelete = async (id: number) => {
  if (!confirm('Supprimer cette catégorie ?')) return;

  try {
    setDeletingId(id);
    await deleteCategorie(id);

    setCategories(prev => prev.filter(c => c.id !== id));

  } catch (error: any) {
    // 🔥 RÉCUPÉRER MESSAGE BACKEND
    const message =
      error?.response?.data?.error ||
      "Erreur lors de la suppression.";

    alert(message); // tu peux remplacer par toast après

  } finally {
    setDeletingId(null);
  }
};

  // ── UI ─────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestion des catégories"
        subtitle="Créez et organisez les catégories d'équipements"
        breadcrumb={['Administration', 'Catégories']}
        actions={
          <Button
            icon={<Plus size={15} />}
            onClick={() => { setShowCreate(true); setEditingId(null); }}
          >
            Nouvelle catégorie
          </Button>
        }
      />

      <SectionCard>
        {/* ── Create row ── */}
        {showCreate && (
          <div className="px-6 pt-5 pb-4 border-b border-slate-100 bg-indigo-50/40">
            <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-3">
              Nouvelle catégorie
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                autoFocus
                type="text"
                placeholder="Nom *"
                value={createNom}
                onChange={e => setCreateNom(e.target.value)}
                className="flex-1 rounded-lg border border-indigo-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <input
                type="text"
                placeholder="Description (optionnel)"
                value={createDesc}
                onChange={e => setCreateDesc(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={handleCreate}
                  disabled={creating || !createNom.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  Créer
                </button>
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 text-sm transition"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Table ── */}
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-slate-400 text-sm">
            <Loader2 size={18} className="animate-spin" /> Chargement...
          </div>
        ) : error ? (
          <div className="py-12 text-center text-red-500 text-sm">{error}</div>
        ) : categories.length === 0 && !showCreate ? (
          <div className="py-16 flex flex-col items-center gap-3 text-slate-400">
            <Tag size={36} strokeWidth={1.2} />
            <p className="text-sm">Aucune catégorie. Commencez par en créer une.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-slate-50">
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Nom</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-4 text-right text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map(cat => (
                  <tr key={cat.id} className="hover:bg-slate-50 group transition">
                    {editingId === cat.id ? (
                      /* ── Edit row ── */
                      <>
                        <td className="px-6 py-3">
                          <input
                            autoFocus
                            value={editNom}
                            onChange={e => setEditNom(e.target.value)}
                            className="w-full rounded-lg border border-indigo-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          />
                        </td>
                        <td className="px-6 py-3">
                          <input
                            value={editDesc}
                            onChange={e => setEditDesc(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          />
                        </td>
                        <td className="px-6 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleSave(cat.id)}
                              disabled={saving}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 transition"
                            >
                              {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                              Enregistrer
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 text-xs transition"
                            >
                              Annuler
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      /* ── Display row ── */
                      <>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                              <Tag size={13} className="text-indigo-500" />
                            </span>
                            <span className="font-semibold text-slate-800">{cat.nom}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-500 text-sm">
                          {cat.description || <span className="text-slate-300 italic">—</span>}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition">
                            <button
                              onClick={() => startEdit(cat)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                              title="Modifier"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(cat.id)}
                              disabled={deletingId === cat.id}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition disabled:opacity-40"
                              title="Supprimer"
                            >
                              {deletingId === cat.id
                                ? <Loader2 size={14} className="animate-spin" />
                                : <Trash2 size={14} />
                              }
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-6 py-4 border-t text-xs text-slate-500">
              Total : <span className="font-semibold">{categories.length}</span> catégorie{categories.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default AdminCategories;
