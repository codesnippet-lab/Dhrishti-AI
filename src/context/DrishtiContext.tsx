import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AIAnalysisResult,
  CivicComplaint,
  CivicLocation,
  CivicNotification,
  ComplaintStatus,
  IssueCategory,
  LanguageCode,
  MunicipalDepartment,
  SeverityLevel,
  UserAccount,
} from '../types/civic';
import {
  createSeedComplaints,
  createSeedNotifications,
  DEMO_USERS,
} from '../data/seedComplaints';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { analyzeComplaintClientFallback } from '../lib/localFallbackEngine';

export type AppPage =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'report-voice'
  | 'report-image'
  | 'map'
  | 'explore'
  | 'track'
  | 'notifications'
  | 'profile'
  | 'admin'
  | 'insights'
  | 'settings';

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface SubmitComplaintInput {
  title: string;
  description: string;
  originalTranscript?: string;
  language: LanguageCode;
  category: IssueCategory;
  department: MunicipalDepartment;
  severity: SeverityLevel;
  priority: string;
  suggestedAction: string;
  aiReasoning: string;
  analysisSource: 'gemini-ai' | 'local-rule-engine';
  location: CivicLocation;
  images: string[];
}

interface DrishtiContextValue {
  page: AppPage;
  navigate: (next: AppPage, complaintId?: string) => void;
  selectedComplaintId: string | null;
  setSelectedComplaintId: (id: string | null) => void;
  complaints: CivicComplaint[];
  notifications: CivicNotification[];
  user: UserAccount | null;
  aiConfigured: boolean;
  supabaseConfigured: boolean;
  loading: boolean;
  error: string | null;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (type: ToastNotice['type'], message: string) => void;
  preferredLanguage: LanguageCode;
  setPreferredLanguage: (lang: LanguageCode) => void;
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;
  emailAlertsEnabled: boolean;
  setEmailAlertsEnabled: (val: boolean) => void;
  loginDemo: (role: 'citizen' | 'admin') => void;
  loginWithEmail: (email: string, password: string, role?: 'citizen' | 'admin') => Promise<boolean>;
  registerCitizen: (input: {
    name: string;
    email: string;
    password: string;
    homeWard: string;
    preferredLanguage: LanguageCode;
  }) => Promise<boolean>;
  logout: () => void;
  updateProfile: (patch: Partial<UserAccount>) => void;
  submitComplaint: (input: SubmitComplaintInput) => Promise<CivicComplaint | null>;
  supportComplaint: (complaintId: string) => Promise<void>;
  updateComplaintAdmin: (
    complaintId: string,
    patch: {
      status?: ComplaintStatus;
      department?: MunicipalDepartment;
      severity?: SeverityLevel;
      note?: string;
      duplicateOfId?: string;
    }
  ) => Promise<void>;
  markNotificationRead: (id?: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
  analyzeTranscript: (payload: {
    transcript: string;
    language: LanguageCode;
    locationText?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => Promise<AIAnalysisResult>;
  analyzeImage: (payload: {
    imageBase64?: string;
    mimeType?: string;
    presetHint?: string;
    locationText?: string;
  }) => Promise<AIAnalysisResult>;
  // Guided hackathon demo walkthrough
  guidedDemoOpen: boolean;
  setGuidedDemoOpen: (open: boolean) => void;
  guidedStep: number;
  setGuidedStep: (step: number) => void;
  demoCreatedComplaintId: string | null;
  setDemoCreatedComplaintId: (id: string | null) => void;
}

const DrishtiContext = createContext<DrishtiContextValue | null>(null);

const USER_STORAGE_KEY = 'drishti_active_user_v1';
const SETTINGS_STORAGE_KEY = 'drishti_settings_v1';

export const DrishtiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [page, setPage] = useState<AppPage>('landing');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>('DRI-2026-101');
  const [complaints, setComplaints] = useState<CivicComplaint[]>(() => createSeedComplaints());
  const [notifications, setNotifications] = useState<CivicNotification[]>(() =>
    createSeedNotifications()
  );
  const [user, setUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as UserAccount) : null;
    } catch {
      return null;
    }
  });
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [preferredLanguage, setPreferredLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return (JSON.parse(saved).preferredLanguage as LanguageCode) || 'en-IN';
    } catch {
      // ignore
    }
    return 'en-IN';
  });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);

  const [guidedDemoOpen, setGuidedDemoOpen] = useState(false);
  const [guidedStep, setGuidedStep] = useState(1);
  const [demoCreatedComplaintId, setDemoCreatedComplaintId] = useState<string | null>(null);

  const pushToast = useCallback((type: ToastNotice['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setPreferredLanguage = useCallback((lang: LanguageCode) => {
    setPreferredLanguageState(lang);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ preferredLanguage: lang }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      setLoading(true);
      try {
        const [healthRes, complaintsRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/complaints'),
        ]);
        if (healthRes.ok && active) {
          const h = await healthRes.json();
          setAiConfigured(Boolean(h.aiConfigured));
        }
        if (complaintsRes.ok && active) {
          const data = await complaintsRes.json();
          if (Array.isArray(data.complaints)) setComplaints(data.complaints);
          if (Array.isArray(data.notifications)) setNotifications(data.notifications);
        }
        setError(null);
      } catch {
        if (active) {
          setError('Running with local browser dataset (backend sync unavailable).');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const navigate = useCallback((next: AppPage, complaintId?: string) => {
    if (complaintId) {
      setSelectedComplaintId(complaintId);
    }
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const persistUser = (account: UserAccount | null) => {
    setUser(account);
    try {
      if (account) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(account));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  };

  const loginDemo = useCallback(
    (role: 'citizen' | 'admin') => {
      const account = DEMO_USERS[role];
      persistUser(account);
      pushToast(
        'success',
        `Signed in as ${account.name} (${role === 'admin' ? 'Administrator' : 'Citizen Demo'}).`
      );
      setPage(role === 'admin' ? 'admin' : 'dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushToast]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, role: 'citizen' | 'admin' = 'citizen') => {
      if (!email.includes('@') || password.length < 4) {
        pushToast('error', 'Enter a valid email and a password of at least 4 characters.');
        return false;
      }

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error: authErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authErr) {
          pushToast('error', authErr.message);
          return false;
        }
        if (data.user) {
          const acc: UserAccount = {
            id: data.user.id,
            name: (data.user.user_metadata?.name as string) || email.split('@')[0],
            email,
            role,
            preferredLanguage,
            homeWard: 'Malleswaram Ward 45',
          };
          persistUser(acc);
          pushToast('success', `Welcome back, ${acc.name}.`);
          setPage(role === 'admin' ? 'admin' : 'dashboard');
          return true;
        }
      }

      const derivedName = email
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const acc: UserAccount = {
        id: `user-${email.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        name: derivedName || 'Citizen Member',
        email,
        role,
        preferredLanguage,
        homeWard: role === 'admin' ? 'Central Municipal Command' : 'Malleswaram Ward 45',
      };
      persistUser(acc);
      pushToast('success', `Signed in as ${acc.name}.`);
      setPage(role === 'admin' ? 'admin' : 'dashboard');
      return true;
    },
    [preferredLanguage, pushToast]
  );

  const registerCitizen = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      homeWard: string;
      preferredLanguage: LanguageCode;
    }) => {
      if (!input.name.trim() || !input.email.includes('@') || input.password.length < 4) {
        pushToast('error', 'Please complete name, valid email, and password (min 4 characters).');
        return false;
      }

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: input.email,
          password: input.password,
          options: { data: { name: input.name, homeWard: input.homeWard } },
        });
        if (signUpErr) {
          pushToast('error', signUpErr.message);
          return false;
        }
        if (data.user) {
          const acc: UserAccount = {
            id: data.user.id,
            name: input.name,
            email: input.email,
            role: 'citizen',
            preferredLanguage: input.preferredLanguage,
            homeWard: input.homeWard,
          };
          persistUser(acc);
          setPreferredLanguage(input.preferredLanguage);
          pushToast('success', 'Citizen account created and signed in.');
          setPage('dashboard');
          return true;
        }
      }

      const acc: UserAccount = {
        id: `user-${Date.now()}`,
        name: input.name.trim(),
        email: input.email.trim(),
        role: 'citizen',
        preferredLanguage: input.preferredLanguage,
        homeWard: input.homeWard,
      };
      persistUser(acc);
      setPreferredLanguage(input.preferredLanguage);
      pushToast('success', `Account registered for ${acc.name}.`);
      setPage('dashboard');
      return true;
    },
    [pushToast, setPreferredLanguage]
  );

  const logout = useCallback(() => {
    const supabase = getSupabaseClient();
    if (supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    persistUser(null);
    pushToast('info', 'Signed out of Drishti.');
    setPage('landing');
  }, [pushToast]);

  const updateProfile = useCallback(
    (patch: Partial<UserAccount>) => {
      if (!user) return;
      const updated = { ...user, ...patch };
      persistUser(updated);
      if (patch.preferredLanguage) {
        setPreferredLanguage(patch.preferredLanguage);
      }
      pushToast('success', 'Citizen profile updated.');
    },
    [user, pushToast, setPreferredLanguage]
  );

  const analyzeTranscript = useCallback(
    async (payload: {
      transcript: string;
      language: LanguageCode;
      locationText?: string;
      imageBase64?: string;
      imageMimeType?: string;
    }): Promise<AIAnalysisResult> => {
      try {
        const res = await fetch('/api/ai/analyze-complaint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          return res.json();
        }
      } catch {
        // Static deploy fallback
      }
      return analyzeComplaintClientFallback({
        transcript: payload.transcript,
        language: payload.language,
        locationText: payload.locationText,
      });
    },
    []
  );

  const analyzeImage = useCallback(
    async (payload: {
      imageBase64?: string;
      mimeType?: string;
      presetHint?: string;
      locationText?: string;
    }): Promise<AIAnalysisResult> => {
      try {
        const res = await fetch('/api/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          return res.json();
        }
      } catch {
        // Static deploy fallback
      }
      return analyzeComplaintClientFallback({
        transcript: payload.presetHint || 'Uploaded field photograph of civic infrastructure issue',
        imageHint: payload.presetHint,
        locationText: payload.locationText,
      });
    },
    []
  );

  const submitComplaint = useCallback(
    async (input: SubmitComplaintInput): Promise<CivicComplaint | null> => {
      const reporterId = user?.id || DEMO_USERS.citizen.id;
      const reporterName = user?.name || DEMO_USERS.citizen.name;

      try {
        const res = await fetch('/api/complaints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...input,
            reporterId,
            reporterName,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          const created = data.complaint as CivicComplaint;
          setComplaints((prev) => [created, ...prev]);
          if (Array.isArray(data.notifications)) {
            setNotifications((prev) => [...data.notifications, ...prev]);
          }
          setSelectedComplaintId(created.id);
          setDemoCreatedComplaintId(created.id);
          pushToast('success', `Complaint ${created.id} submitted to ${created.department}.`);
          return created;
        }
      } catch {
        // Static deploy fallback below
      }

      const now = new Date().toISOString();
      const id = `DRI-2026-${125 + complaints.filter((c) => !c.isDemoSeed).length}`;
      const localComplaint: CivicComplaint = {
        id,
        title: input.title,
        description: input.description,
        originalTranscript: input.originalTranscript,
        language: input.language,
        category: input.category,
        department: input.department,
        severity: input.severity,
        priority: input.priority as CivicComplaint['priority'],
        suggestedAction: input.suggestedAction,
        aiReasoning: input.aiReasoning,
        analysisSource: input.analysisSource,
        status: 'Submitted',
        location: input.location,
        images: input.images,
        reporterId,
        reporterName,
        supportCount: 1,
        supporterIds: [reporterId],
        createdAt: now,
        updatedAt: now,
        estimatedResolutionDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        isDemoSeed: false,
        timeline: [
          {
            id: `tl-${id}-1`,
            stage: 'Reported',
            message: 'Issue details captured by citizen.',
            actor: reporterName,
            actorRole: 'citizen',
            timestamp: now,
          },
          {
            id: `tl-${id}-2`,
            stage: 'Submitted',
            message: `Complaint ${id} structured and queued for ${input.department}.`,
            actor: 'Drishti Routing',
            actorRole: 'system',
            timestamp: now,
          },
        ],
      };
      setComplaints((prev) => [localComplaint, ...prev]);
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          complaintId: id,
          title: `Complaint Submitted (${id})`,
          message: `Your report "${localComplaint.title}" has been routed to ${input.department}.`,
          stage: 'Submitted',
          timestamp: now,
          read: false,
          targetRole: 'citizen',
        },
        ...prev,
      ]);
      setSelectedComplaintId(id);
      setDemoCreatedComplaintId(id);
      pushToast('success', `Complaint ${id} submitted to ${input.department}.`);
      return localComplaint;
    },
    [user, complaints, pushToast]
  );

  const supportComplaint = useCallback(
    async (complaintId: string) => {
      const activeUserId = user?.id || DEMO_USERS.citizen.id;
      const existing = complaints.find((c) => c.id === complaintId);
      if (existing?.supporterIds.includes(activeUserId)) {
        pushToast('info', 'You have already endorsed this civic issue.');
        return;
      }

      try {
        const res = await fetch(`/api/complaints/${encodeURIComponent(complaintId)}/support`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUserId }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          setComplaints((prev) =>
            prev.map((c) => (c.id === complaintId ? (data.complaint as CivicComplaint) : c))
          );
          pushToast('success', `Endorsed ${complaintId}. Community priority updated.`);
          return;
        }
      } catch {
        // Static deploy fallback
      }

      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                supportCount: c.supportCount + 1,
                supporterIds: [...c.supporterIds, activeUserId],
                updatedAt: new Date().toISOString(),
              }
            : c
        )
      );
      pushToast('success', `Endorsed ${complaintId}. Community priority updated.`);
    },
    [user, complaints, pushToast]
  );

  const updateComplaintAdmin = useCallback(
    async (
      complaintId: string,
      patch: {
        status?: ComplaintStatus;
        department?: MunicipalDepartment;
        severity?: SeverityLevel;
        note?: string;
        duplicateOfId?: string;
      }
    ) => {
      try {
        const res = await fetch(`/api/complaints/${encodeURIComponent(complaintId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...patch,
            actor: user?.name || DEMO_USERS.admin.name,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          setComplaints((prev) =>
            prev.map((c) => (c.id === complaintId ? (data.complaint as CivicComplaint) : c))
          );
          if (data.notification) {
            setNotifications((prev) => [data.notification as CivicNotification, ...prev]);
          }
          pushToast('success', `${complaintId} updated.`);
          return;
        }
      } catch {
        // Static deploy fallback
      }

      const now = new Date().toISOString();
      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          const nextStatus = patch.status || c.status;
          const nextDept = patch.department || c.department;
          const msg = patch.note?.trim() || `Status updated to ${nextStatus} (${nextDept}).`;
          return {
            ...c,
            status: nextStatus,
            department: nextDept,
            severity: patch.severity || c.severity,
            duplicateOfId:
              patch.duplicateOfId !== undefined ? patch.duplicateOfId || undefined : c.duplicateOfId,
            updatedAt: now,
            resolvedAt: nextStatus === 'Resolved' ? now : c.resolvedAt,
            timeline: [
              ...c.timeline,
              {
                id: `tl-${complaintId}-${c.timeline.length + 1}`,
                stage: nextStatus,
                message: msg,
                actor: user?.name || DEMO_USERS.admin.name,
                actorRole: 'admin',
                timestamp: now,
              },
            ],
          };
        })
      );
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          complaintId,
          title: `Status Update: ${patch.status || 'Updated'} (${complaintId})`,
          message: patch.note?.trim() || `Updated by ${user?.name || DEMO_USERS.admin.name}.`,
          stage: patch.status || 'Acknowledged',
          timestamp: now,
          read: false,
          targetRole: 'citizen',
        },
        ...prev,
      ]);
      pushToast('success', `${complaintId} updated.`);
    },
    [user, pushToast]
  );

  const markNotificationRead = useCallback(async (id?: string) => {
    try {
      const res = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
      }
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (id ? (n.id === id ? { ...n, read: true } : n) : { ...n, read: true }))
      );
    }
  }, []);

  const resetDemoData = useCallback(async () => {
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setComplaints(data.complaints);
        setNotifications(data.notifications);
        setDemoCreatedComplaintId(null);
        setGuidedStep(1);
        pushToast('success', 'Demo dataset restored to initial 24 civic records.');
      }
    } catch {
      setComplaints(createSeedComplaints());
      setNotifications(createSeedNotifications());
      pushToast('success', 'Local demo dataset reset.');
    }
  }, [pushToast]);

  return (
    <DrishtiContext.Provider
      value={{
        page,
        navigate,
        selectedComplaintId,
        setSelectedComplaintId,
        complaints,
        notifications,
        user,
        aiConfigured,
        supabaseConfigured: isSupabaseConfigured,
        loading,
        error,
        toasts,
        dismissToast,
        pushToast,
        preferredLanguage,
        setPreferredLanguage,
        reducedMotion,
        setReducedMotion,
        emailAlertsEnabled,
        setEmailAlertsEnabled,
        loginDemo,
        loginWithEmail,
        registerCitizen,
        logout,
        updateProfile,
        submitComplaint,
        supportComplaint,
        updateComplaintAdmin,
        markNotificationRead,
        resetDemoData,
        analyzeTranscript,
        analyzeImage,
        guidedDemoOpen,
        setGuidedDemoOpen,
        guidedStep,
        setGuidedStep,
        demoCreatedComplaintId,
        setDemoCreatedComplaintId,
      }}
    >
      {children}
    </DrishtiContext.Provider>
  );
};

export function useDrishti(): DrishtiContextValue {
  const ctx = useContext(DrishtiContext);
  if (!ctx) throw new Error('useDrishti must be used inside DrishtiProvider');
  return ctx;
}
