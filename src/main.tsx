import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

declare global {
  interface Window {
    __OBEGA_MOUNTED__?: boolean;
  }
}

class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error.message || 'Erro inesperado na aplicação.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('O Bega Runtime Error:', error, info);
  }

  handleResetData = () => {
    try {
      localStorage.removeItem('obega_voxel_state_v1');
      sessionStorage.removeItem('obega_admin_session_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#141413] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1E1E1C] border border-white/15 rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#FF5A00]">O Bega encontrou um erro</h1>
            <p className="text-xs text-white/75 break-words">{this.state.message}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-[#FF5A00] text-white text-xs font-bold cursor-pointer"
              >
                Recarregar aplicação
              </button>
              <button
                type="button"
                onClick={this.handleResetData}
                className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-semibold cursor-pointer hover:bg-white/20"
              >
                Repor dados locais
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  window.__OBEGA_MOUNTED__ = true;
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
