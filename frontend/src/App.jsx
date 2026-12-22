import { Link, Route, Routes } from 'react-router-dom';
import { Layout, Protected } from './components/Layout.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';
import { ApplicantsPage, EmployerDashboard, JobFormPage } from './pages/EmployerPages.jsx';
import JobDetailPage from './pages/JobDetailPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import { ApplicationsPage, SavedPage } from './pages/SeekerPages.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<JobsPage />} />
        <Route path="jobs/:id" element={<JobDetailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        <Route path="saved" element={<Protected role="seeker"><SavedPage /></Protected>} />
        <Route path="applications" element={<Protected role="seeker"><ApplicationsPage /></Protected>} />

        <Route path="employer" element={<Protected role="employer"><EmployerDashboard /></Protected>} />
        <Route path="employer/jobs/new" element={<Protected role="employer"><JobFormPage /></Protected>} />
        <Route path="employer/jobs/:id/edit" element={<Protected role="employer"><JobFormPage /></Protected>} />
        <Route path="employer/jobs/:id/applicants" element={<Protected role="employer"><ApplicantsPage /></Protected>} />

        <Route path="*" element={<p className="py-20 text-center text-slate-600">Page not found. <Link className="text-indigo-700 underline" to="/">Back to jobs</Link></p>} />
      </Route>
    </Routes>
  );
}
