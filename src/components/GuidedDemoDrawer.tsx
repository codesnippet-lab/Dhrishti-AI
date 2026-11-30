import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useDrishti } from '../context/DrishtiContext';

const DEMO_STEPS = [
  {
    step: 1,
    title: 'Citizen opens Voice Reporting',
    detail: 'Select English or Hindi and tap the microphone or load a sample voice clip.',
    page: 'report-voice' as const,
  },
  {
    step: 2,
    title: 'Drishti transcribes voice message',
    detail: 'Speech converts to an editable transcript in real time with fallback support.',
    page: 'report-voice' as const,
  },
  {
    step: 3,
    title: 'AI structures complaint & explains priority',
    detail: 'Title, category, department, severity, and reasoning are generated.',
    page: 'report-voice' as const,
  },
  {
    step: 4,
    title: 'Confirm location & submit ticket',
    detail: 'Verify map pin or GPS location and submit to generate a unique Complaint ID.',
    page: 'report-voice' as const,
  },
  {
    step: 5,
    title: 'Verify on Citizen Dashboard & Live Map',
    detail: 'The new ticket immediately appears on the citizen dashboard and civic map.',
    page: 'dashboard' as const,
  },
  {
    step: 6,
    title: 'Switch to Administrator Account',
    detail: 'Commissioner Rajesh Kulkarni reviews incoming municipal tickets.',
    page: 'admin' as const,
  },
  {
    step: 7,
    title: 'Assign Municipal Department',
    detail: 'Verify or reassign the ticket to Municipal Road Maintenance.',
    page: 'admin' as const,
  },
  {
    step: 8,
    title: 'Transition Status to In Progress',
    detail: 'Dispatch repair crew and add an official progress update note.',
    page: 'admin' as const,
  },
  {
    step: 9,
    title: 'Mark Complaint as Resolved',
    detail: 'Complete the lifecycle so citizens receive an in-app resolution notification.',
    page: 'admin' as const,
  },
  {
    step: 10,
    title: 'Citizen views Resolution Timeline',
    detail: 'Inspect the 5-stage audit trail from Reported through Resolved.',
    page: 'track' as const,
  },
];

export const GuidedDemoDrawer: React.FC = () => {
  const {
    guidedDemoOpen,
    setGuidedDemoOpen,
    guidedStep,
    setGuidedStep,
    navigate,
    loginDemo,
    demoCreatedComplaintId,
    complaints,
    updateComplaintAdmin,
    resetDemoData,
  } = useDrishti();

  if (!guidedDemoOpen) return null;

  const targetId = demoCreatedComplaintId || 'DRI-2026-101';
  const targetComplaint = complaints.find((c) => c.id === targetId);

  const handleRunStepAction = async (stepNum: number) => {
    setGuidedStep(stepNum);
    if (stepNum <= 4) {
      navigate('report-voice');
      return;
    }
    if (stepNum === 5) {
      navigate('dashboard');
      return;
    }
    if (stepNum === 6) {
      loginDemo('admin');
      return;
    }
    if (stepNum === 7 && targetComplaint) {
      await updateComplaintAdmin(targetId, {
        department: 'Municipal Road Maintenance',
        status: 'Acknowledged',
        note: 'Verified and assigned to Ward 45 Municipal Road Maintenance crew.',
      });
      navigate('admin');
      return;
    }
    if (stepNum === 8 && targetComplaint) {
      await updateComplaintAdmin(targetId, {
        status: 'In Progress',
        note: 'Asphalt patching team dispatched to site with safety cones.',
      });
      navigate('admin');
      return;
    }
    if (stepNum === 9 && targetComplaint) {
      await updateComplaintAdmin(targetId, {
        status: 'Resolved',
        note: 'Pothole resurfaced, compacted, and verified safe for vehicles.',
      });
      navigate('admin');
      return;
    }
    if (stepNum === 10) {
      loginDemo('citizen');
      navigate('track', targetId);
    }
  };

  return (
    <aside
      aria-label="Guided Hackathon Demo"
      className="fixed bottom-4 right-4 z-50 w-[370px] max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden"
    >
      <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold">Guided End-to-End Demo</div>
          <div className="text-[11px] text-slate-300 font-mono tabular-nums">
            Active Ticket: {targetId} · Step {guidedStep}/10
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetDemoData}
            title="Reset demo dataset"
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setGuidedDemoOpen(false)}
            aria-label="Close guided demo"
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
        {DEMO_STEPS.map((item) => {
          const isCurrent = guidedStep === item.step;
          const isDone = guidedStep > item.step;
          return (
            <div
              key={item.step}
              className={`px-4 py-2.5 transition-colors ${
                isCurrent ? 'bg-blue-50/80' : 'bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <span className="font-mono tabular-nums text-blue-600 shrink-0">
                        {String(item.step).padStart(2, '0')}.
                      </span>
                    )}
                    <span className="truncate">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{item.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRunStepAction(item.step)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-slate-900 text-white hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5" />
                  Run
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => loginDemo('citizen')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <UserCheck className="w-3 h-3 text-blue-600" />
            Citizen
          </button>
          <button
            type="button"
            onClick={() => loginDemo('admin')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <ShieldCheck className="w-3 h-3 text-teal-600" />
            Admin
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleRunStepAction(Math.min(10, guidedStep + 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
        >
          Next Step
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </aside>
  );
};
