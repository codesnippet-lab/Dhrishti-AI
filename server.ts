import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  AIAnalysisResult,
  CivicComplaint,
  CivicNotification,
  ComplaintStatus,
  IssueCategory,
  LanguageCode,
  MunicipalDepartment,
  SeverityLevel,
} from './src/types/civic';
import {
  CATEGORY_DEPARTMENT_MAP,
  createSeedComplaints,
  createSeedNotifications,
} from './src/data/seedComplaints';
import {
  analyzeComplaintLocally,
  generateLocalCivicInsights,
} from './server/civicEngine';

const STORE_FILE = '/tmp/drishti_civic_store.json';

interface StoreState {
  complaints: CivicComplaint[];
  notifications: CivicNotification[];
  nextSequence: number;
}

function loadStore(): StoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoreState;
      if (Array.isArray(parsed.complaints) && parsed.complaints.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read persisted store file, seeding fresh data:', err);
  }
  const initial: StoreState = {
    complaints: createSeedComplaints(),
    notifications: createSeedNotifications(),
    nextSequence: 125,
  };
  saveStore(initial);
  return initial;
}

function saveStore(state: StoreState) {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist store file:', err);
  }
}

let store: StoreState = loadStore();

function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.trim().length > 10);
}

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_CATEGORIES: IssueCategory[] = [
  'Road Infrastructure',
  'Street Lighting',
  'Waste Management',
  'Water Supply & Leaks',
  'Drainage & Flooding',
  'Public Infrastructure',
];

const VALID_DEPARTMENTS: MunicipalDepartment[] = [
  'Municipal Road Maintenance',
  'Urban Street Lighting Division',
  'Solid Waste & Sanitation',
  'Water Supply & Sewerage Board',
  'Stormwater & Drainage Authority',
  'Public Works & Parks',
];

const VALID_SEVERITIES: SeverityLevel[] = ['Critical', 'High', 'Medium', 'Low'];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Health & capabilities (never expose secret keys)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: hasConfiguredGeminiKey(),
      supabaseConfigured: Boolean(
        process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY
      ),
    });
  });

  // Get all complaints & notifications
  app.get('/api/complaints', (_req, res) => {
    res.json({
      complaints: store.complaints,
      notifications: store.notifications,
    });
  });

  // Create new complaint
  app.post('/api/complaints', (req, res) => {
    const body = req.body || {};
    if (!body.title || !body.description || !body.category) {
      res.status(400).json({ error: 'Title, description, and category are required.' });
      return;
    }

    const now = new Date().toISOString();
    const id = `DRI-2026-${store.nextSequence++}`;
    const estDays =
      body.severity === 'Critical'
        ? 1
        : body.severity === 'High'
        ? 2
        : body.severity === 'Medium'
        ? 4
        : 7;
    const estDate = new Date(Date.now() + estDays * 86400000).toISOString().slice(0, 10);

    const category: IssueCategory = VALID_CATEGORIES.includes(body.category)
      ? body.category
      : 'Public Infrastructure';
    const department: MunicipalDepartment = VALID_DEPARTMENTS.includes(body.department)
      ? body.department
      : CATEGORY_DEPARTMENT_MAP[category];
    const severity: SeverityLevel = VALID_SEVERITIES.includes(body.severity)
      ? body.severity
      : 'Medium';

    const newComplaint: CivicComplaint = {
      id,
      title: String(body.title).trim(),
      description: String(body.description).trim(),
      originalTranscript: body.originalTranscript ? String(body.originalTranscript) : undefined,
      language: (body.language as LanguageCode) || 'en-IN',
      category,
      department,
      severity,
      priority: body.priority || (severity === 'Critical' ? 'Urgent (P1)' : severity === 'High' ? 'High (P2)' : 'Normal (P3)'),
      suggestedAction:
        body.suggestedAction || 'Inspect site and execute standard municipal repair protocol.',
      aiReasoning:
        body.aiReasoning || 'Classified based on citizen submission details.',
      analysisSource: body.analysisSource === 'gemini-ai' ? 'gemini-ai' : 'local-rule-engine',
      status: 'Submitted',
      location: {
        address: body.location?.address || 'Manual Location Pin',
        ward: body.location?.ward || 'Central Civic Zone',
        lat: Number(body.location?.lat) || 12.9716,
        lng: Number(body.location?.lng) || 77.5946,
        isSimulated: Boolean(body.location?.isSimulated),
      },
      images: Array.isArray(body.images) ? body.images.slice(0, 4) : [],
      reporterId: body.reporterId || 'user-citizen-ananya',
      reporterName: body.reporterName || 'Ananya Sharma',
      supportCount: 1,
      supporterIds: [body.reporterId || 'user-citizen-ananya'],
      createdAt: now,
      updatedAt: now,
      estimatedResolutionDate: estDate,
      isDemoSeed: false,
      timeline: [
        {
          id: `tl-${id}-1`,
          stage: 'Reported',
          message: body.originalTranscript
            ? `Reported via voice (${body.language || 'en-IN'}) and captured on Drishti.`
            : 'Issue details and evidence captured by citizen.',
          actor: body.reporterName || 'Ananya Sharma',
          actorRole: 'citizen',
          timestamp: now,
        },
        {
          id: `tl-${id}-2`,
          stage: 'Submitted',
          message: `Complaint ${id} structured and queued for ${department}.`,
          actor: 'Drishti Routing',
          actorRole: 'system',
          timestamp: now,
        },
      ],
    };

    store.complaints = [newComplaint, ...store.complaints];

    const citizenNotif: CivicNotification = {
      id: `notif-${Date.now()}-c`,
      complaintId: id,
      title: `Complaint Submitted (${id})`,
      message: `Your report "${newComplaint.title}" has been routed to ${department}.`,
      stage: 'Submitted',
      timestamp: now,
      read: false,
      targetRole: 'citizen',
    };
    const adminNotif: CivicNotification = {
      id: `notif-${Date.now()}-a`,
      complaintId: id,
      title: `New ${severity} Ticket (${id})`,
      message: `Citizen reported ${category} issue at ${newComplaint.location.address}.`,
      stage: 'Submitted',
      timestamp: now,
      read: false,
      targetRole: 'admin',
    };

    store.notifications = [citizenNotif, adminNotif, ...store.notifications];
    saveStore(store);

    res.status(201).json({ complaint: newComplaint, notifications: [citizenNotif, adminNotif] });
  });

  // Admin update complaint (department, status, note, duplicate link)
  app.patch('/api/complaints/:id', (req, res) => {
    const { id } = req.params;
    const idx = store.complaints.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = store.complaints[idx];
    const body = req.body || {};
    const now = new Date().toISOString();

    const nextStatus: ComplaintStatus = body.status || existing.status;
    const nextDepartment: MunicipalDepartment = VALID_DEPARTMENTS.includes(body.department)
      ? body.department
      : existing.department;
    const nextSeverity: SeverityLevel = VALID_SEVERITIES.includes(body.severity)
      ? body.severity
      : existing.severity;

    const noteText =
      (body.note && String(body.note).trim()) ||
      (nextStatus !== existing.status
        ? `Status transitioned from ${existing.status} to ${nextStatus}.`
        : nextDepartment !== existing.department
        ? `Assigned to ${nextDepartment}.`
        : 'Administrative update recorded.');

    const updatedTimeline = [
      ...existing.timeline,
      {
        id: `tl-${id}-${existing.timeline.length + 1}`,
        stage: nextStatus,
        message: noteText,
        actor: body.actor || 'Rajesh Kulkarni, IAS',
        actorRole: 'admin' as const,
        timestamp: now,
      },
    ];

    const updated: CivicComplaint = {
      ...existing,
      status: nextStatus,
      department: nextDepartment,
      severity: nextSeverity,
      duplicateOfId:
        body.duplicateOfId !== undefined ? body.duplicateOfId || undefined : existing.duplicateOfId,
      updatedAt: now,
      resolvedAt: nextStatus === 'Resolved' ? now : existing.resolvedAt,
      timeline: updatedTimeline,
    };

    store.complaints[idx] = updated;

    const notif: CivicNotification = {
      id: `notif-${Date.now()}`,
      complaintId: id,
      title: `Status Update: ${nextStatus} (${id})`,
      message: `${nextDepartment}: ${noteText}`,
      stage: nextStatus,
      timestamp: now,
      read: false,
      targetRole: 'citizen',
    };
    store.notifications = [notif, ...store.notifications];
    saveStore(store);

    res.json({ complaint: updated, notification: notif });
  });

  // Community support / upvote (prevents duplicate voting per userId)
  app.post('/api/complaints/:id/support', (req, res) => {
    const { id } = req.params;
    const userId = String(req.body?.userId || '').trim();
    if (!userId) {
      res.status(400).json({ error: 'User ID is required to support a complaint.' });
      return;
    }

    const idx = store.complaints.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = store.complaints[idx];
    if (existing.supporterIds.includes(userId)) {
      res.status(409).json({
        error: 'You have already supported this complaint.',
        complaint: existing,
      });
      return;
    }

    const updated: CivicComplaint = {
      ...existing,
      supportCount: existing.supportCount + 1,
      supporterIds: [...existing.supporterIds, userId],
      updatedAt: new Date().toISOString(),
    };
    store.complaints[idx] = updated;
    saveStore(store);

    res.json({ complaint: updated });
  });

  // Mark notification read
  app.post('/api/notifications/read', (req, res) => {
    const { id, all } = req.body || {};
    if (all) {
      store.notifications = store.notifications.map((n) => ({ ...n, read: true }));
    } else if (id) {
      store.notifications = store.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
    }
    saveStore(store);
    res.json({ notifications: store.notifications });
  });

  // Reset hackathon demo data
  app.post('/api/demo/reset', (_req, res) => {
    store = {
      complaints: createSeedComplaints(),
      notifications: createSeedNotifications(),
      nextSequence: 125,
    };
    saveStore(store);
    res.json({
      complaints: store.complaints,
      notifications: store.notifications,
    });
  });

  // AI Complaint Structuring (Server-side Gemini + honest local fallback)
  app.post('/api/ai/analyze-complaint', async (req, res) => {
    const { transcript, language, locationText, imageBase64, imageMimeType, preferLocal } =
      req.body || {};

    if (!transcript || String(transcript).trim().length < 3) {
      res.status(400).json({ error: 'Please provide a voice transcript or issue description.' });
      return;
    }

    if (!hasConfiguredGeminiKey() || preferLocal) {
      const localResult = analyzeComplaintLocally({
        transcript: String(transcript),
        language: language as LanguageCode,
        locationText,
      });
      res.json(localResult);
      return;
    }

    try {
      const ai = getGeminiClient();
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (imageBase64 && imageMimeType) {
        const base64Clean = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: String(imageMimeType),
            data: base64Clean,
          },
        });
      }

      parts.push({
        text: `You are Drishti, a civic issue triage assistant for municipal governments in India.
Analyze the citizen's report (which may be in English, Hindi, Kannada, Tamil, Marathi, or Bengali) and output a clear, formal English municipal complaint while preserving key local context.
Citizen report (${language || 'en-IN'}): "${String(transcript)}"
Reported location: "${locationText || 'Not specified'}"

Choose category strictly from: ${VALID_CATEGORIES.join(', ')}.
Choose department strictly from: ${VALID_DEPARTMENTS.join(', ')}.
Choose severity strictly from: ${VALID_SEVERITIES.join(', ')}.
Explain concisely in "reasoning" why you chose that category and priority/severity.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
              department: { type: Type.STRING },
              severity: { type: Type.STRING },
              priority: { type: Type.STRING },
              suggestedAction: { type: Type.STRING },
              reasoning: { type: Type.STRING },
              estimatedResolutionDays: { type: Type.INTEGER },
              detectedLanguage: { type: Type.STRING },
            },
            required: [
              'title',
              'description',
              'category',
              'department',
              'severity',
              'priority',
              'suggestedAction',
              'reasoning',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const category: IssueCategory = VALID_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : 'Road Infrastructure';
      const department: MunicipalDepartment = VALID_DEPARTMENTS.includes(parsed.department)
        ? parsed.department
        : CATEGORY_DEPARTMENT_MAP[category];
      const severity: SeverityLevel = VALID_SEVERITIES.includes(parsed.severity)
        ? parsed.severity
        : 'Medium';

      const result: AIAnalysisResult = {
        title: parsed.title || 'Civic Infrastructure Issue',
        description: parsed.description || String(transcript),
        category,
        department,
        severity,
        priority: parsed.priority || (severity === 'Critical' ? 'Urgent (P1)' : severity === 'High' ? 'High (P2)' : 'Normal (P3)'),
        suggestedAction: parsed.suggestedAction || 'Inspect site and dispatch maintenance team.',
        reasoning: parsed.reasoning || 'Classified via Gemini multimodal civic triage.',
        estimatedResolutionDays: Number(parsed.estimatedResolutionDays) || 2,
        detectedLanguage: parsed.detectedLanguage || language || 'en-IN',
        source: 'gemini-ai',
      };

      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini AI request failed.';
      console.error('Gemini analyze-complaint error:', msg);
      const fallback = analyzeComplaintLocally({
        transcript: String(transcript),
        language: language as LanguageCode,
        locationText,
      });
      res.status(200).json({
        ...fallback,
        disclaimer: `AI service unavailable (${msg}). Showing transparent local rule-based suggestion.`,
      });
    }
  });

  // AI Image Analysis endpoint
  app.post('/api/ai/analyze-image', async (req, res) => {
    const { imageBase64, mimeType, presetHint, locationText } = req.body || {};

    if (!imageBase64 && !presetHint) {
      res.status(400).json({ error: 'Please upload or select an image to analyze.' });
      return;
    }

    if (!hasConfiguredGeminiKey() || !imageBase64) {
      const localResult = analyzeComplaintLocally({
        transcript: presetHint || 'Uploaded field photograph of civic infrastructure issue',
        imageHint: presetHint || '',
        locationText,
      });
      res.json({
        ...localResult,
        disclaimer:
          'Demo image analysis (local rule-based preview). Connect a Gemini API key in environment secrets for live vision inspection.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const base64Clean = String(imageBase64).replace(/^data:[^;]+;base64,/, '');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'image/jpeg'),
                data: base64Clean,
              },
            },
            {
              text: `You are Drishti, an urban municipal visual inspection AI.
Examine this citizen-submitted civic photograph carefully and identify the infrastructure issue.
Location context: ${locationText || 'Urban public area'}.
Choose category strictly from: ${VALID_CATEGORIES.join(', ')}.
Choose department strictly from: ${VALID_DEPARTMENTS.join(', ')}.
Choose severity strictly from: ${VALID_SEVERITIES.join(', ')}.
Describe clearly what is visible in the photo and why you assigned the category and severity.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
              department: { type: Type.STRING },
              severity: { type: Type.STRING },
              priority: { type: Type.STRING },
              suggestedAction: { type: Type.STRING },
              reasoning: { type: Type.STRING },
              estimatedResolutionDays: { type: Type.INTEGER },
            },
            required: [
              'title',
              'description',
              'category',
              'department',
              'severity',
              'priority',
              'suggestedAction',
              'reasoning',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const category: IssueCategory = VALID_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : 'Road Infrastructure';
      const department: MunicipalDepartment = VALID_DEPARTMENTS.includes(parsed.department)
        ? parsed.department
        : CATEGORY_DEPARTMENT_MAP[category];
      const severity: SeverityLevel = VALID_SEVERITIES.includes(parsed.severity)
        ? parsed.severity
        : 'Medium';

      res.json({
        title: parsed.title || 'Visual Civic Hazard Detected',
        description: parsed.description || 'Infrastructure damage detected in uploaded photograph.',
        category,
        department,
        severity,
        priority: parsed.priority || 'High (P2)',
        suggestedAction: parsed.suggestedAction || 'Dispatch field verification unit.',
        reasoning: parsed.reasoning || 'Determined from uploaded visual evidence.',
        estimatedResolutionDays: Number(parsed.estimatedResolutionDays) || 2,
        detectedLanguage: 'en-IN',
        source: 'gemini-ai',
      } satisfies AIAnalysisResult);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Vision analysis error.';
      const localResult = analyzeComplaintLocally({
        transcript: presetHint || 'Uploaded field photograph of civic infrastructure issue',
        imageHint: presetHint || '',
        locationText,
      });
      res.json({
        ...localResult,
        disclaimer: `Vision AI fallback (${msg}). Showing transparent local demo analysis.`,
      });
    }
  });

  // AI Civic Insights endpoint
  app.post('/api/ai/civic-insights', async (_req, res) => {
    const actualCount = store.complaints.filter((c) => !c.isDemoSeed).length;
    const baselineCount = store.complaints.filter((c) => c.isDemoSeed).length;

    const localInsights = generateLocalCivicInsights(store.complaints);

    if (!hasConfiguredGeminiKey()) {
      res.json({
        insights: localInsights,
        source: 'local-analytics-engine',
        generatedAt: new Date().toISOString(),
        actualCount,
        baselineCount,
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const compactSummary = store.complaints.slice(0, 30).map((c) => ({
        id: c.id,
        category: c.category,
        ward: c.location.ward,
        severity: c.severity,
        status: c.status,
        supportCount: c.supportCount,
        title: c.title,
        isActualUserSubmission: !c.isDemoSeed,
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze these municipal civic complaints and return 5-6 concise intelligence insights covering recurring potholes, waste hotspots, water leak zones, high-attention community issues, duplicate clusters, and urgent interventions.
Complaints JSON: ${JSON.stringify(compactSummary)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                title: { type: Type.STRING },
                ward: { type: Type.STRING },
                summary: { type: Type.STRING },
                explanation: { type: Type.STRING },
                affectedComplaintIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                severity: { type: Type.STRING },
                dataOrigin: { type: Type.STRING },
                recommendedDepartment: { type: Type.STRING },
              },
              required: ['title', 'ward', 'summary', 'explanation', 'affectedComplaintIds', 'severity'],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '[]').trim());
      if (Array.isArray(parsed) && parsed.length > 0) {
        res.json({
          insights: parsed.map((item, i) => ({
            id: item.id || `ai-insight-${i}`,
            type: item.type || 'urgent-intervention',
            title: item.title,
            ward: item.ward,
            summary: item.summary,
            explanation: item.explanation,
            affectedComplaintIds: Array.isArray(item.affectedComplaintIds)
              ? item.affectedComplaintIds
              : [],
            severity: VALID_SEVERITIES.includes(item.severity) ? item.severity : 'High',
            dataOrigin:
              item.dataOrigin === 'actual' || item.dataOrigin === 'mixed'
                ? item.dataOrigin
                : actualCount > 0
                ? 'mixed'
                : 'simulated-baseline',
            recommendedDepartment: VALID_DEPARTMENTS.includes(item.recommendedDepartment)
              ? item.recommendedDepartment
              : 'Municipal Road Maintenance',
          })),
          source: 'gemini-ai',
          generatedAt: new Date().toISOString(),
          actualCount,
          baselineCount,
        });
        return;
      }
    } catch (err) {
      console.warn('Gemini insights fallback:', err);
    }

    res.json({
      insights: localInsights,
      source: 'local-analytics-engine',
      generatedAt: new Date().toISOString(),
      actualCount,
      baselineCount,
    });
  });

  // Vite dev middleware or static dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Drishti civic platform listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
