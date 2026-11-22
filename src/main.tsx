import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

if (typeof window !== 'undefined' && localStorage.getItem('erp_theme') === 'dark') {
  document.documentElement.classList.add('dark-mode');
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // Keep route data warm for 1 min for instant navigation
      gcTime: 10 * 60 * 1000,
      retry: 1,
      refetchInterval: 5 * 60 * 1000, // Auto-refresh every 5 minutes
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
