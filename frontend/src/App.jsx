import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout, RequireRole } from './components/Layout';
import CustomerLayout from './components/CustomerLayout';
import OwnerLayout from './components/OwnerLayout';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import ReviewerQueue from './pages/reviewer/ReviewerQueue';
import ReviewDetail from './pages/reviewer/ReviewDetail';
import CustomerDashboard from './pages/customer/CustomerDashboard';
import ApplicationForm from './pages/customer/ApplicationForm';
import ApplicationList from './pages/customer/ApplicationList';
import ApplicationDetail from './pages/customer/ApplicationDetail';
import Payment from './pages/customer/Payment';
import ReportView from './pages/customer/ReportView';
import OwnerDashboard from './pages/owner/OwnerDashboard';
import ScoreConfig from './pages/owner/ScoreConfig';
import Staff from './pages/owner/Staff';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        <Route element={<RequireRole roles={['reviewer']} />}>
          <Route path="/reviewer" element={<ReviewerQueue />} />
          <Route path="/reviewer/applications/:id" element={<ReviewDetail />} />
        </Route>

        <Route element={<RequireRole roles={['customer']} />}>
          <Route element={<CustomerLayout />}>
            <Route path="/customer" element={<CustomerDashboard />} />
            <Route path="/customer/apply" element={<ApplicationForm />} />
            <Route path="/customer/applications" element={<ApplicationList />} />
            <Route path="/customer/applications/:id" element={<ApplicationDetail />} />
            <Route path="/customer/applications/:id/edit" element={<ApplicationForm />} />
            <Route path="/customer/applications/:id/pay" element={<Payment />} />
            <Route path="/customer/applications/:id/report" element={<ReportView />} />
          </Route>
        </Route>

        <Route element={<RequireRole roles={['business_owner']} />}>
          <Route element={<OwnerLayout />}>
            <Route path="/owner" element={<OwnerDashboard />} />
            <Route path="/owner/score-config" element={<ScoreConfig />} />
            <Route path="/owner/staff" element={<Staff />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Route>
    </Routes>
  );
}
