import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { QueryClient, QueryClientProvider, keepPreviousData } from '@tanstack/react-query';
import { attachQueryCachePersistence } from './lib/queryCache';

if (typeof window !== 'undefined' && localStorage.getItem('erp_theme') === 'dark') {
  document.documentElement.classList.add('dark-mode');
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000, // Keep route & module data warm for 2 min for 0ms tab switches
      gcTime: 20 * 60 * 1000, // Retain inactive queries in memory for 20 min
      placeholderData: keepPreviousData, // Never flash empty tables when switching filters/tabs
      retry: (failureCount, error: any) => {
        const msg = String(error?.message || '').toLowerCase();
        if (msg.includes('401') || msg.includes('403') || msg.includes('404') || msg.includes('unauthorized') || msg.includes('forbidden')) {
          return false;
        }
        return failureCount < 2;
      },
      retryDelay: (attempt) => Math.min(400 * 2 ** attempt, 3000),
      refetchInterval: 5 * 60 * 1000, // Quiet background sync every 5 minutes
      refetchOnWindowFocus: false, // Stop jarring loading flashes when alt-tabbing back from Excel
      refetchOnReconnect: true, // Instant resync when factory Wi-Fi reconnects
    },
  },
});

attachQueryCachePersistence(queryClient);

// Register edge-grade Service Worker after initial render for 0ms repeat asset & font loads
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Non-fatal in restricted iframe sandboxes
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
