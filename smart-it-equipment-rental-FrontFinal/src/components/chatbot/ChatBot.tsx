/**
 * @file ChatBot.tsx
 * @description Floating AI assistant powered by Gemini + RAG
 *
 * Architecture RAG :
 *  1. Au démarrage → buildRagKnowledgeBase() collecte les données de toutes les APIs
 *  2. Ces données sont injectées dans le System Prompt de Gemini
 *  3. Gemini répond en se basant sur les vraies données de la plateforme
 *  4. Retry automatique + fallback local si quota 429 atteint
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MessageCircle, X, Send, Bot, User, Minimize2, Maximize2,
  Sparkles, AlertCircle, RefreshCw, Database, CheckCircle2, WifiOff,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { buildRagKnowledgeBase, buildSystemPrompt, RagKnowledgeBase } from '@/services/ragService';

// ─── Local FAQ fallback (used when Gemini quota is exceeded) ─────────────────
const LOCAL_FAQ: Record<string, string> = {
  'location|louer|réserver|demande': `Pour louer un équipement :\n1️⃣ Allez dans **Catalogue > Équipements**\n2️⃣ Sélectionnez l'équipement et vos dates\n3️⃣ Votre demande sera validée par le Responsable IT\n4️⃣ Signez le contrat → Payez → Location active !`,
  'prix|tarif|coût|dt|dinar': `Les prix sont en **Dinars Tunisiens (DT)**.\nDes remises dynamiques s'appliquent selon la durée de location.\nConsultez le catalogue pour voir les tarifs détaillés.`,
  'pénalité|retard|amende|caution': `Pénalités de retard : **5% par jour**, plafonné à **200%** du prix total.\nLa caution est retenue en cas de dommages constatés par le technicien.`,
  'contrat|signer|signature': `Le contrat est généré automatiquement après validation.\nSignez-le électroniquement depuis **Mes Contrats** dans le menu.`,
  'score|confiance|réputation': `Votre score (0–100) reflète votre fiabilité :\n🟢 80–100 : Excellent\n🟡 50–79 : Standard\n🔴 < 50 : Locations bloquées`,
  'retour|restituer|rendre': `Pour restituer un équipement :\n1️⃣ Déclarez le retour dans **Mes réservations**\n2️⃣ Un technicien vérifie l'état\n3️⃣ Validation → caution remboursée si pas de dommage`,
  'contact|support|aide|problème': `📧 **support@itpark.tn**\n📞 **+216 71 000 000**\n⏰ Lun–Ven, 8h–18h`,
  'prolonger|extension|rallonge': `Pour prolonger : allez dans **Mes réservations** → **Demander une prolongation**.\nLa demande est soumise à disponibilité et validée par le Responsable IT.`,
};

function getLocalFallback(query: string): string {
  const q = query.toLowerCase();
  for (const [keys, answer] of Object.entries(LOCAL_FAQ)) {
    if (keys.split('|').some(k => q.includes(k))) return answer;
  }
  return `Je suis temporairement en mode hors-ligne (quota API atteint).\n\nVoici ce que je peux vous aider :\n• **louer** — Comment faire une location\n• **prix** — Tarifs et remises\n• **pénalité** — Retards et amendes\n• **contrat** — Signature électronique\n• **contact** — Joindre le support\n\n_Réessayez dans quelques minutes pour les réponses IA complètes._`;
}

// ─── Retry with exponential backoff ─────────────────────────────────────────
async function callWithRetry(
  fn: () => Promise<any>,
  maxRetries = 3,
  baseDelay = 2000
): Promise<any> {
  let lastError: any;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const is429 = err?.status === 429 || err?.message?.includes('429') || err?.message?.includes('quota');
      if (!is429) throw err; // Only retry on rate limit errors
      if (attempt < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, attempt); // 2s, 4s, 8s
        console.warn(`Rate limit hit. Retrying in ${delay}ms... (attempt ${attempt + 1}/${maxRetries})`);
        await new Promise(res => setTimeout(res, delay));
      }
    }
  }
  throw lastError;
}

interface Message {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: Date;
}

type RagStatus = 'idle' | 'loading' | 'ready' | 'error';
type ApiMode = 'ollama' | 'fallback';
async function callOllamaREST(
  messages: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemPrompt: string,
): Promise<string> {
  const ollamaBase = (import.meta.env.VITE_OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
  const url = `${ollamaBase}/api/generate`;
  
  // Format history for Llama 3
  let prompt = `${systemPrompt}\n\n`;
  for (const msg of messages) {
    const role = msg.role === 'user' ? 'User' : 'Assistant';
    const text = msg.parts.map(p => p.text).join('\n');
    prompt += `${role}: ${text}\n`;
  }
  prompt += `Assistant:\n`;

  const body = {
    model: "llama3",
    prompt: prompt,
    stream: false
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const error: any = new Error(err?.error?.message || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  
  const data = await res.json();
  return data.response || 'Pas de réponse.';
}

const ChatBot: React.FC = () => {
  const { user } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [ragStatus, setRagStatus] = useState<RagStatus>('idle');
  const [apiMode, setApiMode] = useState<ApiMode>('ollama');
  const [knowledgeBase, setKnowledgeBase] = useState<RagKnowledgeBase | null>(null);
  const lastSentRef = useRef<number>(0);

  // ─── Draggable Logic ────────────────────────────────────────────────────────
  const [pos, setPos] = useState(() => {
    const saved = localStorage.getItem('chatbot-pos');
    return saved ? JSON.parse(saved) : { x: 0, y: 0 }; // relative to default bottom-right
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, startPos: { x: 0, y: 0 } });

  const handleDragStart = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPos: { ...pos }
    };
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const newPos = {
        x: dragRef.current.startPos.x - dx, // subtracting because we use right
        y: dragRef.current.startPos.y - dy  // subtracting because we use bottom
      };
      setPos(newPos);
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        localStorage.setItem('chatbot-pos', JSON.stringify(pos));
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, pos]);

  // REST-based conversation history (replaces SDK chatRef)
  const systemPromptRef = useRef<string>('');
  const historyRef = useRef<Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>>([])
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isClient = user?.role === 'CLIENT';
  
  // Extract a clean name (not the full email)
  const rawName = (user?.firstName && user?.lastName)
    ? `${user.firstName} ${user.lastName}`
    : (user?.firstName || user?.username || user?.email?.split('@')[0] || '');
    
  // Capitalize first letter
  const userName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: `Bonjour${userName ? ` **${userName}**` : ''} ! 👋`,
      timestamp: new Date(),
    },
  ]);

  // ─── RAG: Build knowledge base & discover working model ─────────────────────
  const initializeRAG = useCallback(async () => {
    setRagStatus('loading');
    try {
      const kb = await buildRagKnowledgeBase(isClient);
      setKnowledgeBase(kb);
      const systemPrompt = buildSystemPrompt(kb, user?.role, userName);
      systemPromptRef.current = systemPrompt;
      historyRef.current = [];

      // Discover Ollama
      await callOllamaREST([{ role: 'user', parts: [{ text: 'ping' }] }], 'Réponds juste: ok');

      setApiMode('ollama');
      setRagStatus('ready');
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant' as const,
          content: `✅ **Données chargées !** Modèle: \`llama3\`\n\nJe connais :\n• 📦 Le catalogue d'équipements en temps réel\n• 🏷️ Les tarifs et remises\n• 📊 Les statistiques du parc\n• 📜 Toutes les règles métier\n\nComment puis-je vous aider ?`,
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      console.error('RAG initialization failed:', error);
      setRagStatus('error');
      setApiMode('fallback');
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant' as const,
          content: `🔌 **Mode hors-ligne** : Ollama non accessible.\n\nAssurez-vous que Llama3 tourne en arrière plan.\nJe reste disponible pour les questions générales. Tapez votre question !`,
          timestamp: new Date(),
        },
      ]);
    }
  }, [user?.role, userName, isClient]);

  // Load RAG on first open
  useEffect(() => {
    if (isOpen && ragStatus === 'idle') {
      initializeRAG();
    }
  }, [isOpen, ragStatus, initializeRAG]);

  // Refresh RAG manually
  const handleRefreshRAG = async () => {
    setMessages(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: `🔄 Rechargement des données en cours...`,
        timestamp: new Date(),
      },
    ]);
    setRagStatus('idle');
    await initializeRAG();
  };

  // Scroll to bottom
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && !isMinimized && ragStatus === 'ready') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized, ragStatus]);

  // ─── Send message (REST + throttle + retry + fallback) ──────────────────────
  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isTyping) return;

    const now = Date.now();
    if (now - lastSentRef.current < 2000) {
      setMessages(prev => [...prev, {
        id: now.toString(), role: 'assistant',
        content: '⏳ Patientez une seconde avant d\'envoyer un nouveau message.',
        timestamp: new Date(),
      }]);
      return;
    }
    lastSentRef.current = now;

    const userMsg: Message = { id: now.toString(), role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      if (apiMode === 'ollama') {
        historyRef.current = [...historyRef.current, { role: 'user', parts: [{ text }] }];
        const responseText = await callOllamaREST(historyRef.current, systemPromptRef.current);
        historyRef.current = [...historyRef.current, { role: 'model', parts: [{ text: responseText }] }];
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(), role: 'assistant',
          content: responseText, timestamp: new Date(),
        }]);
      } else {
        throw new Error('fallback');
      }
    } catch (error: any) {
      if (apiMode === 'fallback' || error?.message === 'fallback' || error?.message?.includes('fetch failed')) {
        setApiMode('fallback');
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(), role: 'assistant',
          content: `🔌 **Mode hors-ligne** (Ollama inaccessible)\n\n${getLocalFallback(text)}`,
          timestamp: new Date(),
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(), role: 'assistant',
          content: '⚠️ Erreur. Réessayez ou contactez **support@itpark.tn**.',
          timestamp: new Date(),
        }]);
      }
    } finally {
      setIsTyping(false);
    }
  };

  // ─── Quick reply handler ─────────────────────────────────────────────────────
  const handleQuickReply = (text: string) => {
    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    lastSentRef.current = Date.now();

    historyRef.current = [...historyRef.current, { role: 'user', parts: [{ text }] }];
    const callPromise = apiMode === 'ollama'
      ? callOllamaREST(historyRef.current, systemPromptRef.current)
      : Promise.reject(new Error('fallback'));

    callPromise
      .then(responseText => {
        historyRef.current = [...historyRef.current, { role: 'model', parts: [{ text: responseText }] }];
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(), role: 'assistant',
          content: responseText, timestamp: new Date(),
        }]);
      })
      .catch(() => {
        setApiMode('fallback');
        setMessages(prev => [...prev, {
          id: Date.now().toString(), role: 'assistant',
          content: `🔌 **Mode hors-ligne**\n\n${getLocalFallback(text)}`,
          timestamp: new Date(),
        }]);
      })
      .finally(() => setIsTyping(false));
  };

  // ─── Render markdown-style bold ─────────────────────────────────────────────
  const renderContent = (text: string) => {
    return text.split('\n').map((line, lineIdx, arr) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={lineIdx}>
          {parts.map((part, i) => i % 2 === 1 ? <strong key={i}>{part}</strong> : part)}
          {lineIdx < arr.length - 1 && <br />}
        </span>
      );
    });
  };

  // ─── RAG Status Badge ────────────────────────────────────────────────────────
  const RagBadge = () => {
    if (ragStatus === 'loading') return (
      <div className="flex items-center gap-1.5">
        <RefreshCw className="w-3 h-3 animate-spin text-amber-300" />
        <span className="text-[10px] text-amber-200">Chargement des données...</span>
      </div>
    );
    if (apiMode === 'fallback') return (
      <div className="flex items-center gap-1.5">
        <WifiOff className="w-3 h-3 text-amber-300" />
        <span className="text-[10px] text-amber-200">Mode hors-ligne (quota atteint)</span>
      </div>
    );
    if (ragStatus === 'ready') return (
      <div className="flex items-center gap-1.5">
        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
        <span className="text-[10px] text-emerald-200">RAG · llama3 · {knowledgeBase?.lastUpdated}</span>
      </div>
    );
    if (ragStatus === 'error') return (
      <div className="flex items-center gap-1.5">
        <AlertCircle className="w-3 h-3 text-red-300" />
        <span className="text-[10px] text-red-200">Mode dégradé</span>
      </div>
    );
    if (apiMode === 'ollama') return (
      <div className="flex items-center gap-1.5">
        <Database className="w-3 h-3 text-orange-200" />
        <span className="text-[10px] text-orange-200">Llama 3 (Ollama)</span>
      </div>
    );
    return null;
  };

  const quickReplies = [
    'Quels équipements sont disponibles ?',
    'Quel est le prix des laptops ?',
    'Comment louer un équipement ?',
    'Expliquez les pénalités',
  ];

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Floating trigger button */}
      {!isOpen && (
        <button
          id="chatbot-trigger"
          onMouseDown={handleDragStart}
          onClick={(e) => {
            if (dragRef.current.startX !== e.clientX) return; // ignore click if dragged
            setIsOpen(true);
          }}
          className={`fixed z-50 w-14 h-14 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-2xl shadow-indigo-300/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all duration-200 ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab'}`}
          style={{
            bottom: `${24 + pos.y}px`,
            right: `${24 + pos.x}px`,
          }}
          aria-label="Ouvrir l'assistant IA"
        >
          <MessageCircle className="w-6 h-6" />
          <span className="absolute w-full h-full rounded-full bg-indigo-400 opacity-25 animate-ping" />
        </button>
      )}

      {/* Chat window */}
      {isOpen && (
        <div
          className={`fixed z-50 flex flex-col bg-white rounded-3xl shadow-2xl shadow-slate-200/60 border border-slate-100 overflow-hidden transition-all duration-300 ${
            isMinimized ? 'h-16 w-[340px]' : 'w-[390px] h-[620px]'
          } ${isDragging ? 'transition-none opacity-90' : ''}`}
          style={{
            bottom: `${24 + pos.y}px`,
            right: `${24 + pos.x}px`,
            maxHeight: 'calc(100vh - 80px)'
          }}
        >
          {/* Header */}
          <div
            onMouseDown={handleDragStart}
            className={`flex items-center gap-3 px-5 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 flex-shrink-0 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm text-white leading-tight">Assistant IT Park</p>
              <RagBadge />
            </div>
            <div className="flex items-center gap-1" onMouseDown={e => e.stopPropagation()}>
              {/* Refresh RAG */}
              {ragStatus === 'ready' && (
                <button
                  onClick={handleRefreshRAG}
                  title="Rafraîchir les données"
                  className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center transition-colors text-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setIsMinimized(m => !m)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center transition-colors text-white"
              >
                {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center transition-colors text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gradient-to-b from-slate-50/50 to-white">
                {messages.map(msg => (
                  <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center shadow-sm ${
                      msg.role === 'assistant'
                        ? 'bg-gradient-to-br from-indigo-500 to-violet-500'
                        : 'bg-gradient-to-br from-slate-600 to-slate-800'
                    }`}>
                      {msg.role === 'assistant' ? <Bot className="w-4 h-4 text-white" /> : <User className="w-4 h-4 text-white" />}
                    </div>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-tr-sm'
                        : 'bg-white text-slate-700 border border-slate-100 rounded-tl-sm'
                    }`}>
                      <p className="whitespace-pre-wrap break-words">{renderContent(msg.content)}</p>
                      <p className={`text-[10px] mt-2 ${msg.role === 'user' ? 'text-indigo-200' : 'text-slate-400'}`}>
                        {msg.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}

                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5 shadow-sm">
                      {[0, 150, 300].map(delay => (
                        <span
                          key={delay}
                          className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick replies (only at start) */}
              {messages.length <= 3 && ragStatus === 'ready' && !isTyping && (
                <div className="px-4 pb-2 flex flex-wrap gap-2 flex-shrink-0">
                  {quickReplies.map(qr => (
                    <button
                      key={qr}
                      onClick={() => handleQuickReply(qr)}
                      className="px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 rounded-full transition-colors"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              )}

              {/* Input bar */}
              <div className="px-4 pb-4 pt-2 flex-shrink-0 border-t border-slate-50">
                  <div className={`flex items-center gap-2 bg-slate-50 border rounded-2xl px-4 py-2.5 transition-all ${
                    ragStatus !== 'loading'
                      ? 'border-slate-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100'
                      : 'border-slate-100 opacity-60'
                  }`}>
                  <Sparkles className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                    placeholder={ragStatus === 'loading' ? 'Chargement des données...' : 'Posez votre question...'}
                    className="flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 outline-none"
                    disabled={isTyping || ragStatus === 'loading'}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!input.trim() || isTyping || ragStatus === 'loading'}
                    className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 flex items-center justify-center transition-colors flex-shrink-0"
                  >
                    <Send className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
                <p className="text-center text-[10px] text-slate-300 mt-2">
                  Propulsé par <span className="text-indigo-400 font-semibold">Llama 3 (Ollama)</span> + <span className="text-violet-400 font-semibold">RAG</span>
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default ChatBot;
