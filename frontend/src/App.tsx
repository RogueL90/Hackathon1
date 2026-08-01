import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BrowsePage from './pages/BrowsePage';
import CompanyDetailPage from './pages/CompanyDetailPage';
import SubmitReviewPage from './pages/SubmitReviewPage';
import VerifyPage from './pages/VerifyPage';
import ModerationPage from './pages/ModerationPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <div className="flex min-h-full flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<BrowsePage />} />
          <Route path="/company/:companyId" element={<CompanyDetailPage />} />
          <Route path="/submit" element={<SubmitReviewPage />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/moderation" element={<ModerationPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
