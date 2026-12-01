// components/YouMightLike/YouMightLike.tsx

import { useEffect, useState, useCallback, useRef, JSX } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { StatCard } from "@/components/ui";
import api from "@/lib/api";
import { Computer } from "lucide-react";
import { Equipment } from "@/types";

// ── Types ────────────────────────────────────────────────────



interface RecommendationsResponse {
  recommendations: Equipment[];
  user_has_history: boolean;
  source: "cache" | "computed";
}

interface YouMightLikeState {
  items: Equipment[];
  loading: boolean;
  error: string | null;
  userHasHistory: boolean;
  source: "cache" | "computed" | null;
}

// ── Constante ────────────────────────────────────────────────

const CARD_COUNT = 8;

// ── Composant ────────────────────────────────────────────────

export default function YouMightLike(): JSX.Element | null {
  const navigate = useNavigate();
  const abortCtrlRef = useRef<AbortController | null>(null);

  const [state, setState] = useState<YouMightLikeState>({
    items: [],
    loading: true,
    error: null,
    userHasHistory: true,
    source: null,
  });

  // ── Fetch des recommandations ────────────────────────────────
  const fetchRecommendations = useCallback(async (): Promise<void> => {
    abortCtrlRef.current?.abort();
    abortCtrlRef.current = new AbortController();

    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const response = await api.get<RecommendationsResponse>("/recommendations/", {
        signal: abortCtrlRef.current.signal,
      });
      const data = response.data;

      setState({
        items: data.recommendations,
        loading: false,
        error: null,
        userHasHistory: data.user_has_history,
        source: data.source,
      });
    } catch (err) {
      if (axios.isCancel(err) || (err instanceof Error && err.name === "CanceledError")) return;

      let message = "Impossible de charger les recommandations.";

      if (axios.isAxiosError(err)) {
        if (err.response) {
          message =
            (err.response.data as { error?: string })?.error ??
            `Erreur serveur (${err.response.status})`;
        } else if (err.request) {
          message = "Problème réseau. Vérifiez votre connexion.";
        }
      }

      setState((s) => ({ ...s, loading: false, error: message }));
    }
  }, []);

  useEffect(() => {
    fetchRecommendations();
    return () => abortCtrlRef.current?.abort();
  }, [fetchRecommendations]);

  // ── Clic sur une fiche — track signal "view" ────────────────
  const handleCardClick = useCallback(
    (equipment: Equipment): void => {
      api
        .post("/interactions/", {
          equipment_id: equipment.id,
          interaction_type: "view",
        })
        .catch(() => {});

      navigate(`/equipment/${equipment.id}`);
    },
    [navigate]
  );

  // ── Renders conditionnels ────────────────────────────────────

  if (state.loading) {
    return (
      <section aria-busy="true" aria-label="Chargement des recommandations" className="space-y-4">
        <h2 className="text-base font-semibold text-slate-700">Vous pourriez aimer</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: CARD_COUNT }, (_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-100 bg-white p-4 flex flex-col gap-3 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 bg-slate-100 rounded" />
                <div className="w-10 h-10 rounded-xl bg-slate-100" />
              </div>
              <div className="h-7 w-16 bg-slate-100 rounded" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (state.error) {
    return (
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-700">Vous pourriez aimer</h2>
        <div className="flex flex-col items-center gap-3 py-8 text-slate-400">
          <p className="text-sm">{state.error}</p>
          <button
            onClick={fetchRecommendations}
            className="text-xs text-indigo-500 hover:underline"
          >
            Réessayer
          </button>
        </div>
      </section>
    );
  }

  if (!state.items.length) return null;

  return (
    <section aria-label="Recommandations personnalisées" className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-700">
          {state.userHasHistory ? "Vous pourriez aimer" : "Les plus populaires en ce moment"}
        </h2>

        {/* Badge source — visible uniquement en développement */}
        {import.meta.env.DEV && (
          <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
            {state.source === "cache" ? "depuis le cache" : "calculé à l'instant"}
          </span>
        )}
      </div>

      {/* Message cold start */}
      {!state.userHasHistory && (
        <p className="text-xs text-slate-400">
          Louez quelques équipements pour des suggestions personnalisées.
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {state.items.map((item) => (
          <div
            key={item.id}
            onClick={() => handleCardClick(item)}
            className="cursor-pointer"
          >
            <StatCard
              title={item.nom}
              value={`${item.prix.toFixed(2)} € / jour`}
              icon={<Computer size={18} />}
              iconBg="bg-indigo-50"
              subtitle={`${item.marque} · ${item.categorie}`}
            />
          </div>
        ))}
      </div>
    </section>
  );
}