import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  AIAnalysisResult,
  CivicLocation,
  IssueCategory,
  LanguageCode,
  MunicipalDepartment,
  SeverityLevel,
} from '../types/civic';
import {
  CATEGORY_DEPARTMENT_MAP,
  PRESET_LOCATIONS,
  SUPPORTED_LANGUAGES,
} from '../data/seedComplaints';
import { useDrishti } from '../context/DrishtiContext';
import { LocationSelector } from './LocationSelector';

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [subIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceReporterWidgetProps {
  compactMode?: boolean;
  onSubmitted?: (complaintId: string) => void;
}

export const VoiceReporterWidget: React.FC<VoiceReporterWidgetProps> = ({
  compactMode = false,
  onSubmitted,
}) => {
  const {
    preferredLanguage,
    setPreferredLanguage,
    analyzeTranscript,
    submitComplaint,
    complaints,
    navigate,
    aiConfigured,
    pushToast,
    setGuidedStep,
    guidedDemoOpen,
  } = useDrishti();

  const [language, setLanguage] = useState<LanguageCode>(preferredLanguage);
  const [recordingState, setRecordingState] = useState<'idle' | 'listening' | 'paused'>('idle');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechNote, setSpeechNote] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedCategory, setEditedCategory] = useState<IssueCategory>('Road Infrastructure');
  const [editedDepartment, setEditedDepartment] = useState<MunicipalDepartment>(
    'Municipal Road Maintenance'
  );
  const [editedSeverity, setEditedSeverity] = useState<SeverityLevel>('High');
  const [location, setLocation] = useState<CivicLocation>({
    address: PRESET_LOCATIONS[0].address,
    ward: PRESET_LOCATIONS[0].ward,
    lat: PRESET_LOCATIONS[0].lat,
    lng: PRESET_LOCATIONS[0].lng,
    isSimulated: true,
  });

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSpeechSupported(Boolean(ctor));
  }, []);

  const currentLangOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  const handleLanguageChange = (code: LanguageCode) => {
    setLanguage(code);
    setPreferredLanguage(code);
    if (recordingState === 'listening' && recognitionRef.current) {
      recognitionRef.current.stop();
      setRecordingState('idle');
    }
  };

  const toggleMicrophone = () => {
    if (recordingState === 'listening') {
      recognitionRef.current?.stop();
      setRecordingState('idle');
      setInterimText('');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setSpeechSupported(false);
      setSpeechNote(
        'Live browser speech recognition is unavailable in this browser. Type below or click a realistic sample voice clip.'
      );
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = currentLangOption.speechLang;
      rec.continuous = true;
      rec.interimResults = true;

      let committed = transcript ? `${transcript.trim()} ` : '';

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += piece + ' ';
          } else {
            interimChunk += piece;
          }
        }
        setTranscript((committed + finalChunk).trim());
        setInterimText(interimChunk);
      };

      rec.onerror = (event) => {
        setRecordingState('idle');
        setInterimText('');
        if (event.error === 'not-allowed') {
          setSpeechNote(
            'Microphone access was blocked. Use the editable text box or sample voice clip below.'
          );
        } else {
          setSpeechNote(
            `Speech recognition paused (${event.error}). You can edit the text directly or try a sample voice clip.`
          );
        }
      };

      rec.onend = () => {
        setRecordingState('idle');
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
      setRecordingState('listening');
      setSpeechNote(`Listening in ${currentLangOption.label}... speak naturally.`);
      if (guidedDemoOpen) setGuidedStep(2);
    } catch {
      setRecordingState('idle');
      setSpeechNote('Could not start microphone. Type directly or click a sample voice clip.');
    }
  };

  const handleUseSampleVoice = async (sampleLang?: LanguageCode) => {
    const targetLang = sampleLang || language;
    const option =
      SUPPORTED_LANGUAGES.find((l) => l.code === targetLang) || SUPPORTED_LANGUAGES[0];
    setLanguage(targetLang);
    setPreferredLanguage(targetLang);
    setTranscript(option.sampleVoiceText);
    setSpeechNote(`Loaded sample ${option.label} voice transcript.`);
    if (guidedDemoOpen) setGuidedStep(2);
    await runAIAnalysis(option.sampleVoiceText, targetLang);
  };

  const runAIAnalysis = async (textOverride?: string, langOverride?: LanguageCode) => {
    const textToAnalyze = (textOverride ?? transcript).trim();
    if (textToAnalyze.length < 5) {
      pushToast('error', 'Please speak or enter at least a short sentence describing the issue.');
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeTranscript({
        transcript: textToAnalyze,
        language: langOverride || language,
        locationText: location.address,
      });
      setAnalysis(result);
      setEditedTitle(result.title);
      setEditedDescription(result.description);
      setEditedCategory(result.category);
      setEditedDepartment(result.department);
      setEditedSeverity(result.severity);
      if (guidedDemoOpen) setGuidedStep(3);
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Unable to structure complaint right now.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editedTitle.trim() || !editedDescription.trim()) {
      pushToast('error', 'Generate or enter a complaint title and description before submitting.');
      return;
    }

    setSubmitting(true);
    const created = await submitComplaint({
      title: editedTitle,
      description: editedDescription,
      originalTranscript: transcript,
      language,
      category: editedCategory,
      department: editedDepartment,
      severity: editedSeverity,
      priority: analysis?.priority || (editedSeverity === 'Critical' ? 'Urgent (P1)' : 'High (P2)'),
      suggestedAction:
        analysis?.suggestedAction || 'Inspect reported site and execute municipal repair.',
      aiReasoning:
        analysis?.reasoning || 'Reviewed and confirmed by citizen prior to submission.',
      analysisSource: analysis?.source || 'local-rule-engine',
      location,
      images: [],
    });
    setSubmitting(false);

    if (created) {
      if (guidedDemoOpen) setGuidedStep(5);
      if (onSubmitted) {
        onSubmitted(created.id);
      } else {
        navigate('track', created.id);
      }
    }
  };

  const handleResetForm = () => {
    setTranscript('');
    setInterimText('');
    setAnalysis(null);
    setEditedTitle('');
    setEditedDescription('');
    setSpeechNote('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header strip */}
      <div className="px-6 py-4 bg-slate-950 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Voice-First Civic Reporting
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Speak naturally in your preferred language. Drishti transcribes, categorizes, and routes your report.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Languages className="w-4 h-4 text-teal-400 shrink-0" />
          <select
            aria-label="Preferred reporting language"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
            className="bg-slate-900 border border-slate-700 text-white text-xs font-medium rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label} — {lang.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Step 1 & 2: Microphone + Live Transcript */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="relative flex items-center justify-center mb-4">
              {recordingState === 'listening' && (
                <>
                  <span className="absolute w-28 h-28 rounded-full bg-teal-500/15 animate-ping" />
                  <span className="absolute w-24 h-24 rounded-full border-2 border-teal-500/40" />
                </>
              )}
              <button
                type="button"
                onClick={toggleMicrophone}
                aria-label={recordingState === 'listening' ? 'Stop recording' : 'Start voice recording'}
                className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-md ${
                  recordingState === 'listening'
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {recordingState === 'listening' ? (
                  <MicOff className="w-8 h-8" />
                ) : (
                  <Mic className="w-8 h-8" />
                )}
              </button>
            </div>

            {/* Waveform visualization */}
            <div className="flex items-center justify-center gap-1 h-7 mb-3" aria-hidden="true">
              {[18, 32, 22, 42, 28, 38, 20, 34, 24].map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: recordingState === 'listening' ? `${Math.max(10, (h % 26) + 8)}px` : '6px',
                  }}
                  className={`w-1 rounded-full transition-all duration-150 ${
                    recordingState === 'listening'
                      ? 'bg-teal-600 animate-pulse'
                      : 'bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <div className="text-sm font-semibold text-slate-900">
              {recordingState === 'listening'
                ? `Listening (${currentLangOption.nativeLabel}) — Tap to Stop`
                : 'Tap Microphone to Speak'}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              {speechNote ||
                (speechSupported
                  ? 'Describe the issue, landmark, and severity in your own words.'
                  : 'Speech recognition unavailable here — use text entry or sample voice clips.')}
            </p>

            <div className="mt-4 pt-4 border-t border-slate-200 w-full flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleUseSampleVoice('en-IN')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-blue-600" />
                Sample English Voice
              </button>
              <button
                type="button"
                onClick={() => handleUseSampleVoice('hi-IN')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-teal-600" />
                Sample Hindi Voice
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="voice-transcript-box"
                  className="text-xs font-semibold text-slate-800"
                >
                  Live Transcript (Editable Fallback)
                </label>
                {transcript && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>
              <textarea
                id="voice-transcript-box"
                rows={5}
                value={interimText ? `${transcript} ${interimText}`.trim() : transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={`Speak or type in ${currentLangOption.label}. Example: "${currentLangOption.sampleVoiceText}"`}
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {aiConfigured
                  ? 'Gemini AI structuring active on server'
                  : 'Transparent Demo Mode: Local rule-based complaint structuring'}
              </span>
              <button
                type="button"
                onClick={() => runAIAnalysis()}
                disabled={analyzing || transcript.trim().length < 5}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-teal-600 text-white hover:bg-teal-700 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                {analyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {analyzing ? 'Generating Complaint...' : 'Generate Structured Complaint'}
              </button>
            </div>
          </div>
        </div>

        {/* Step 3 & 4: AI Generated Complaint Review + Location */}
        {analysis && (
          <form onSubmit={handleSubmit} className="pt-6 border-t border-slate-200 space-y-6">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  <h4 className="text-sm font-semibold text-slate-900">
                    Structured Civic Complaint Draft
                  </h4>
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {analysis.source === 'gemini-ai'
                    ? 'Generated by Gemini AI'
                    : 'Demo Suggestion (Local Rule-Based Engine)'}
                </span>
              </div>

              {analysis.disclaimer && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {analysis.disclaimer}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Complaint Title
                  </label>
                  <input
                    type="text"
                    required
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Formal Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={editedDescription}
                    onChange={(e) => setEditedDescription(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Issue Category
                  </label>
                  <select
                    value={editedCategory}
                    onChange={(e) => {
                      const cat = e.target.value as IssueCategory;
                      setEditedCategory(cat);
                      setEditedDepartment(CATEGORY_DEPARTMENT_MAP[cat]);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    {Object.keys(CATEGORY_DEPARTMENT_MAP).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Municipal Department
                  </label>
                  <select
                    value={editedDepartment}
                    onChange={(e) => setEditedDepartment(e.target.value as MunicipalDepartment)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    {Object.values(CATEGORY_DEPARTMENT_MAP).map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Severity Level
                  </label>
                  <select
                    value={editedSeverity}
                    onChange={(e) => setEditedSeverity(e.target.value as SeverityLevel)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    {(['Critical', 'High', 'Medium', 'Low'] as SeverityLevel[]).map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Suggested Priority & Action
                  </label>
                  <div className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-700">
                    <span className="font-semibold text-slate-900">{analysis.priority}:</span>{' '}
                    {analysis.suggestedAction}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-white border border-slate-200 p-3.5 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Why this category & priority: </span>
                {analysis.reasoning}
              </div>
            </div>

            {!compactMode && (
              <LocationSelector
                value={location}
                onChange={setLocation}
                complaints={complaints}
                onInspectComplaint={(id) => navigate('track', id)}
              />
            )}

            {compactMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Selected Location:</span>{' '}
                  {location.address} · {location.ward}
                </div>
                <button
                  type="button"
                  onClick={() => navigate('report-voice')}
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  Open full map location picker
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {submitting ? 'Submitting Ticket...' : 'Submit Official Complaint'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
