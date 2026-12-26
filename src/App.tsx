import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/DashboardPage';
import { StylesPage } from '@/pages/StylesPage';
import { SamplesPage } from '@/pages/SamplesPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { MaterialsPage } from '@/pages/MaterialsPage';
import { ProductionPage } from '@/pages/ProductionPage';
import { PackingPage } from '@/pages/PackingPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="styles" element={<StylesPage />} />
          <Route path="samples" element={<SamplesPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="materials" element={<MaterialsPage />} />
          <Route path="production" element={<ProductionPage />} />
          <Route path="packing" element={<PackingPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
