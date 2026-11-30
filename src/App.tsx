/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DrishtiProvider, useDrishti } from './context/DrishtiContext';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { CitizenDashboardPage } from './pages/CitizenDashboardPage';
import { VoiceReportPage } from './pages/VoiceReportPage';
import { ImageReportPage } from './pages/ImageReportPage';
import { CivicMapPage } from './pages/CivicMapPage';
import { ExploreNearbyPage } from './pages/ExploreNearbyPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { CitizenProfilePage } from './pages/CitizenProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AIInsightsPage } from './pages/AIInsightsPage';
import { SettingsPage } from './pages/SettingsPage';

const PageRouter: React.FC = () => {
  const { page } = useDrishti();

  switch (page) {
    case 'landing':
      return <LandingPage />;
    case 'auth':
      return <AuthPage />;
    case 'dashboard':
      return <CitizenDashboardPage />;
    case 'report-voice':
      return <VoiceReportPage />;
    case 'report-image':
      return <ImageReportPage />;
    case 'map':
      return <CivicMapPage />;
    case 'explore':
      return <ExploreNearbyPage />;
    case 'track':
      return <TrackComplaintPage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'profile':
      return <CitizenProfilePage />;
    case 'admin':
      return <AdminDashboardPage />;
    case 'insights':
      return <AIInsightsPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <LandingPage />;
  }
};

export default function App() {
  return (
    <DrishtiProvider>
      <AppShell>
        <PageRouter />
      </AppShell>
    </DrishtiProvider>
  );
}
