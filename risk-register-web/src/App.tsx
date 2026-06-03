import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './app/auth/RequireAuth'
import { AppShell } from './app/layout/AppShell'
import { LoginPage } from './app/pages/LoginPage'
import { UnitEntryChooserPage } from './app/pages/UnitEntryChooserPage'
import { UnitRegisterPage } from './app/pages/UnitRegisterPage'
import { DraftsPage } from './app/pages/DraftsPage'
import { HistoryPage } from './app/pages/HistoryPage'
import { MyRegisterHubPage } from './app/pages/MyRegisterHubPage'
import { MyDraftsHubPage } from './app/pages/MyDraftsHubPage'
import { MyHistoryHubPage } from './app/pages/MyHistoryHubPage'
import { AdminCreateUserPage } from './app/pages/AdminCreateUserPage'
import { AdminUserTrackingPage } from './app/pages/AdminUserTrackingPage'
import { AdminActivityLogPage } from './app/pages/AdminActivityLogPage'
import { AdminOrgStructurePage } from './app/pages/AdminOrgStructurePage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/register" replace />} />
          <Route path="/register" element={<MyRegisterHubPage />} />
          <Route path="/drafts" element={<MyDraftsHubPage />} />
          <Route path="/history" element={<MyHistoryHubPage />} />
          <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
          <Route path="/admin/create" element={<AdminCreateUserPage />} />
          <Route path="/admin/users" element={<AdminUserTrackingPage />} />
          <Route path="/admin/logs" element={<AdminActivityLogPage />} />
          <Route path="/admin/org" element={<AdminOrgStructurePage />} />

          <Route path="/unit/:unitId" element={<UnitRegisterPage />} />
          <Route path="/unit/:unitId/choose" element={<UnitEntryChooserPage />} />
          <Route path="/unit/:unitId/drafts" element={<DraftsPage />} />
          <Route path="/unit/:unitId/history" element={<HistoryPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
