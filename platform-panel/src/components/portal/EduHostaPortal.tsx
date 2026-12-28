import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import portalClient from '../../api/portalClient';
import EduHostaShell from './eduhosta/EduHostaShell';
import EduHostaLanding from './eduhosta/EduHostaLanding';
import EduHostaAuthCard from './eduhosta/EduHostaAuthCard';
import EduHostaDashboard from './eduhosta/EduHostaDashboard';
import EduHostaPublicPay from './eduhosta/EduHostaPublicPay';
import {
  DEFAULT_EDUHOSTA_BRANDING,
  type BrandPortalData,
  type PortalUser,
  type WebHostInvoice,
  type WebHostService,
} from './eduhosta/types';

interface EduHostaPortalProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export default function EduHostaPortal({ currentPath, navigate }: EduHostaPortalProps) {
  // Public instant payment link: /pay/:invoiceNumber (no login required)
  const payMatch = currentPath.match(/^\/pay\/([^/]+)$/);
  if (payMatch) {
    return <EduHostaPublicPay invoiceNumber={decodeURIComponent(payMatch[1])} navigate={navigate} />;
  }

  const isClientView =
    currentPath.startsWith('/portal') ||
    currentPath.startsWith('/client') ||
    currentPath.startsWith('/login') ||
    currentPath.startsWith('/register');

  const [portalData, setPortalData] = useState<BrandPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(true);

  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('portal_token'));
  const [authUser, setAuthUser] = useState<PortalUser | null>(() => {
    try {
      const raw = localStorage.getItem('portal_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [services, setServices] = useState<WebHostService[]>([]);
  const [invoices, setInvoices] = useState<WebHostInvoice[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [pendingOrderPlanId, setPendingOrderPlanId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('order') : null
  );
  const [pendingOrderDomain, setPendingOrderDomain] = useState<string | null>(null);

  useEffect(() => {
    const loadBrand = async () => {
      setLoadingPortal(true);
      try {
        const res = await axios.get('/api/public/brand-portal', {
          params: { productId: 'web-sekolah' },
        });
        if (res.data?.success && res.data?.data) {
          setPortalData(res.data.data);
          const b = res.data.data.branding;
          document.title = `${b.brandName || 'EDUHOSTA'} — ${b.tagline || 'Managed School Web Hosting'}`;
        } else {
          document.title = 'EDUHOSTA — Managed School Web Hosting & Cloud Portal';
        }
      } catch {
        document.title = 'EDUHOSTA — Managed School Web Hosting & Cloud Portal';
      } finally {
        setLoadingPortal(false);
      }
    };
    loadBrand();
  }, []);

  const loadWebhostOverview = useCallback(async () => {
    if (!localStorage.getItem('portal_token')) return;
    setLoadingOverview(true);
    try {
      const res = await portalClient.get('/api/portal/webhost-overview');
      if (res.data?.success && res.data?.data) {
        setServices(res.data.data.services || []);
        setInvoices(res.data.data.invoices || []);
        if (res.data.data.user) {
          setAuthUser(res.data.data.user);
          localStorage.setItem('portal_user', JSON.stringify(res.data.data.user));
        }
      }
    } catch (err: any) {
      if (err.response?.status === 401) {
        localStorage.removeItem('portal_token');
        localStorage.removeItem('portal_user');
        setAuthToken(null);
        setAuthUser(null);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (isClientView && authToken) {
      loadWebhostOverview();
    }
  }, [isClientView, authToken, loadWebhostOverview]);

  const handleAuthSuccess = (token: string, user: PortalUser) => {
    localStorage.setItem('portal_token', token);
    localStorage.setItem('portal_user', JSON.stringify(user));
    setAuthToken(token);
    setAuthUser(user);
    navigate('/portal');
  };

  const handleLogout = () => {
    localStorage.removeItem('portal_token');
    localStorage.removeItem('portal_user');
    setAuthToken(null);
    setAuthUser(null);
    setServices([]);
    setInvoices([]);
    navigate('/portal');
  };

  const brand = portalData?.branding || DEFAULT_EDUHOSTA_BRANDING;

  return (
    <EduHostaShell
      brand={brand}
      isClientView={isClientView}
      isAuthenticated={Boolean(authToken)}
      navigate={navigate}
      onLogout={handleLogout}
    >
      {!isClientView ? (
        <EduHostaLanding
          brand={brand}
          plans={portalData?.plans || []}
          loadingPlans={loadingPortal}
          onOpenPortal={() => navigate('/portal')}
          onOrderPlan={(planId, domain) => {
            setPendingOrderPlanId(planId);
            if (domain) setPendingOrderDomain(domain);
            navigate('/portal');
          }}
        />
      ) : !authToken ? (
        <EduHostaAuthCard
          brand={brand}
          googleClientId={portalData?.googleClientId || null}
          initialMode={currentPath.startsWith('/register') ? 'register' : 'login'}
          onAuthSuccess={handleAuthSuccess}
        />
      ) : (
        <EduHostaDashboard
          brand={brand}
          plans={portalData?.plans || []}
          user={authUser}
          services={services}
          invoices={invoices}
          loading={loadingOverview}
          initialOrderPlanId={pendingOrderPlanId}
          initialOrderDomain={pendingOrderDomain}
          onConsumeInitialOrder={() => {
            setPendingOrderPlanId(null);
            setPendingOrderDomain(null);
          }}
          onRefresh={loadWebhostOverview}
        />
      )}
    </EduHostaShell>
  );
}
