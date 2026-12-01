import React, { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import ChatBot from '@/components/chatbot/ChatBot';

const AppShell: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <div className={cn('flex-1 flex flex-col min-h-screen transition-all duration-[250ms]', collapsed ? 'ml-16' : 'ml-64')}>
        <Header />
        <main className="flex-1 p-6 animate-fade-in">
          <Outlet />
        </main>
        <footer className="px-6 py-3 border-t border-slate-100 text-xs text-slate-400">
          © 2026 IT Park · Equipment Manager Platform · v1.0.0
        </footer>
      </div>
      <ChatBot />
    </div>
  );
};

export default AppShell;

