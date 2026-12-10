import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ToastProvider } from './components/ui';
import { ActivityPage } from './pages/ActivityPage';
import { AddExpensePage } from './pages/AddExpensePage';
import { BalancesPage } from './pages/BalancesPage';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPage } from './pages/GroupsPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { AppStoreProvider } from './store/AppStore';

export default function App() {
  return (
    <AppStoreProvider>
      <ToastProvider>
        {/* HashRouter keeps the prototype working on any static host without server rewrites. */}
        <HashRouter>
          <ScrollToTop />
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="groups" element={<GroupsPage />} />
              <Route path="groups/:groupId" element={<GroupDetailPage />} />
              <Route path="add" element={<AddExpensePage />} />
              <Route path="balances" element={<BalancesPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </ToastProvider>
    </AppStoreProvider>
  );
}
