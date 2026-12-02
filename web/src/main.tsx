import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createTheme, MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import { ApiError } from './api/client';
import { EmpresaProvider } from './empresa/EmpresaContext';
import { AppLayout } from './layout/AppLayout';
import { EscolhaEmpresa } from './pages/EscolhaEmpresa';
import { Dashboard } from './pages/Dashboard';
import { Agendamentos } from './pages/Agendamentos';
import { NovoAgendamento } from './pages/NovoAgendamento';
import { Clientes } from './pages/Clientes';
import { Profissionais } from './pages/Profissionais';
import { Servicos } from './pages/Servicos';
import './lib/format';

const tema = createTheme({
  primaryColor: 'indigo',
  primaryShade: 7,
  defaultRadius: 'md',
  colors: {
    indigo: [
      '#f0f2ff', '#e3e7ff', '#c7d0ff', '#a8b5fc', '#8698f8',
      '#687af0', '#5265e4', '#4354cd', '#3846ac', '#2d3888',
    ],
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // Só repete quando o problema pode ser passageiro (rede ou servidor).
      retry: (tentativas, erro) =>
        tentativas < 1 &&
        erro instanceof ApiError &&
        (erro.status === 0 || erro.status >= 500),
    },
  },
});

const router = createBrowserRouter([
  { path: '/', element: <EscolhaEmpresa /> },
  {
    path: '/app',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'agendamentos', element: <Agendamentos /> },
      { path: 'agendamentos/novo', element: <NovoAgendamento /> },
      { path: 'clientes', element: <Clientes /> },
      { path: 'profissionais', element: <Profissionais /> },
      { path: 'servicos', element: <Servicos /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={tema}>
      <QueryClientProvider client={queryClient}>
        <ModalsProvider>
          <Notifications position="top-right" />
          <EmpresaProvider>
            <RouterProvider router={router} />
          </EmpresaProvider>
        </ModalsProvider>
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
