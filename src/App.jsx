import { Navigate, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import ShopPage from './pages/ShopPage'
import FeaturesPage from './pages/FeaturesPage'
import ExperiencePage from './pages/ExperiencePage'
import PreOrderPage from './pages/PreOrderPage'
import LegalPage from './pages/LegalPage'
import AccountPage from './pages/AccountPage'
import JoinPage from './pages/JoinPage'
import VerifiedPage from './pages/VerifiedPage'
import ContactPage from './pages/ContactPage'
import BlogPage from './pages/BlogPage'
import EnterprisePage from './pages/EnterprisePage'
import ProductPage from './pages/ProductPage'
import { StoreProvider } from './context/StoreContext'
import { LAUNCH_MODE } from './config/launch'

export default function App() {
  return (
    <StoreProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          {!LAUNCH_MODE && (
            <>
              <Route path="shop" element={<ShopPage />} />
              <Route path="product/:id" element={<ProductPage />} />
              <Route path="features" element={<FeaturesPage />} />
              <Route path="blog" element={<BlogPage />} />
              <Route path="experience" element={<ExperiencePage />} />
              <Route path="enterprise" element={<EnterprisePage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="join" element={<JoinPage />} />
              <Route path="verified" element={<VerifiedPage />} />
            </>
          )}
          <Route path="waitlist" element={<PreOrderPage />} />
          <Route path="pre-order" element={<Navigate to="/waitlist" replace />} />
          <Route path="cart" element={<Navigate to="/waitlist" replace />} />
          <Route path="terms" element={<LegalPage page="terms" />} />
          <Route path="privacy" element={<LegalPage page="privacy" />} />
          <Route path="accessibility" element={<LegalPage page="accessibility" />} />
          <Route path="returns" element={<LegalPage page="returns" />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </StoreProvider>
  )
}
