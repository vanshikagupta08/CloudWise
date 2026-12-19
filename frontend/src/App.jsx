import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout';
import ToastContainer from './components/Toast';
import DashboardPage from './pages/DashboardPage';
import ResourcesPage from './pages/ResourcesPage';
import CalculatorPage from './pages/CalculatorPage';
import OptimizationsPage from './pages/OptimizationsPage';
import SimulatorPage from './pages/SimulatorPage';
import BudgetsPage from './pages/BudgetsPage';
import AdvisorPage from './pages/AdvisorPage';
import AutoScalingPage from './pages/AutoScalingPage';
import ErrorBoundary from './components/ErrorBoundary';
import { api } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('cloudwise-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [apiOnline, setApiOnline] = useState(true);
  const [badges, setBadges] = useState({ openOptimizations: 0, alertCount: 0 });
  const [resetting, setResetting] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('cloudwise-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type, title, message = '') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast]
  );

  const onDataChanged = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  // Poll health & sidebar badges lightly when data changes
  useEffect(() => {
    api
      .getDashboard({ provider: 'ALL', range: '12m' })
      .then((res) => {
        setApiOnline(true);
        setBadges({
          openOptimizations: res.summary.openOptimizations,
          alertCount: res.summary.alertCount,
        });
      })
      .catch(() => {
        setApiOnline(false);
      });
  }, [refreshKey]);

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all CloudWise resources, optimizations, budgets, and saved scenarios to the initial demo dataset?')) {
      return;
    }
    setResetting(true);
    try {
      await api.resetDemo();
      notify('success', 'Demo data restored', 'All metrics and recommendations have been reset.');
      onDataChanged();
    } catch (err) {
      notify('error', 'Reset failed', err.message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        providerFilter={providerFilter}
        onProviderFilterChange={setProviderFilter}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        badges={badges}
        apiOnline={apiOnline}
        onResetDemo={handleResetDemo}
        resetting={resetting}
      >
        {!apiOnline && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800/70 dark:bg-rose-500/10 dark:text-rose-200">
            <span>
              <strong>Backend API unreachable.</strong> Make sure the Express server is running on{' '}
              <code className="rounded bg-rose-100 px-1.5 py-0.5 dark:bg-rose-900/50">
                http://localhost:5000
              </code>
              .
            </span>
            <button
              type="button"
              onClick={onDataChanged}
              className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
            >
              Retry Connection
            </button>
          </div>
        )}

        <ErrorBoundary key={activeTab}>
        {activeTab === 'dashboard' && (
          <DashboardPage
            providerFilter={providerFilter}
            refreshKey={refreshKey}
            darkMode={darkMode}
            onNavigate={setActiveTab}
            onDataChanged={onDataChanged}
            notify={notify}
          />
        )}
        {activeTab === 'advisor' && <AdvisorPage darkMode={darkMode} notify={notify} />}
        {activeTab === 'autoscaling' && <AutoScalingPage darkMode={darkMode} notify={notify} />}
        {activeTab === 'resources' && (
          <ResourcesPage
            providerFilter={providerFilter}
            refreshKey={refreshKey}
            onDataChanged={onDataChanged}
            notify={notify}
          />
        )}
        {activeTab === 'calculator' && (
          <CalculatorPage darkMode={darkMode} notify={notify} />
        )}
        {activeTab === 'optimizations' && (
          <OptimizationsPage
            providerFilter={providerFilter}
            refreshKey={refreshKey}
            darkMode={darkMode}
            onDataChanged={onDataChanged}
            notify={notify}
          />
        )}
        {activeTab === 'simulator' && (
          <SimulatorPage refreshKey={refreshKey} darkMode={darkMode} notify={notify} />
        )}
        {activeTab === 'budgets' && (
          <BudgetsPage
            refreshKey={refreshKey}
            darkMode={darkMode}
            onDataChanged={onDataChanged}
            notify={notify}
          />
        )}
        </ErrorBoundary>
      </Layout>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
