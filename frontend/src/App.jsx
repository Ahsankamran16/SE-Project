import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout, Placeholder, RequireRole } from './components/Layout';
import Login from './pages/auth/Login';
import ReviewerQueue from './pages/reviewer/ReviewerQueue';
import ReviewDetail from './pages/reviewer/ReviewDetail';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />

        <Route element={<RequireRole roles={['reviewer']} />}>
          <Route path="/reviewer" element={<ReviewerQueue />} />
          <Route path="/reviewer/applications/:id" element={<ReviewDetail />} />
        </Route>

        <Route element={<RequireRole roles={['customer']} />}>
          <Route path="/customer/*" element={<Placeholder title="Customer area" />} />
        </Route>
        <Route element={<RequireRole roles={['business_owner']} />}>
          <Route path="/owner/*" element={<Placeholder title="Business Owner area" />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Route>
    </Routes>
  );
}
