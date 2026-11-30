import { ComplaintStatus, IssueCategory, SeverityLevel } from '../types/civic';

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getCategoryColor(category: IssueCategory): string {
  switch (category) {
    case 'Road Infrastructure':
      return '#DC2626';
    case 'Water Supply & Leaks':
      return '#0284C7';
    case 'Street Lighting':
      return '#D97706';
    case 'Waste Management':
      return '#0D9488';
    case 'Drainage & Flooding':
      return '#4F46E5';
    case 'Public Infrastructure':
      return '#475569';
  }
}

export function getSeverityColorClasses(severity: SeverityLevel): {
  text: string;
  dot: string;
} {
  switch (severity) {
    case 'Critical':
      return { text: 'text-red-700', dot: 'bg-red-600' };
    case 'High':
      return { text: 'text-amber-700', dot: 'bg-amber-600' };
    case 'Medium':
      return { text: 'text-sky-700', dot: 'bg-sky-600' };
    case 'Low':
      return { text: 'text-slate-600', dot: 'bg-slate-500' };
  }
}

export function getStatusColorClasses(status: ComplaintStatus): {
  text: string;
  surface: string;
} {
  switch (status) {
    case 'Resolved':
      return { text: 'text-emerald-700', surface: 'bg-emerald-50 border-emerald-200' };
    case 'In Progress':
      return { text: 'text-blue-700', surface: 'bg-blue-50 border-blue-200' };
    case 'Acknowledged':
      return { text: 'text-teal-700', surface: 'bg-teal-50 border-teal-200' };
    case 'Submitted':
      return { text: 'text-amber-700', surface: 'bg-amber-50 border-amber-200' };
    case 'Reported':
      return { text: 'text-slate-700', surface: 'bg-slate-100 border-slate-200' };
  }
}

export const LIFECYCLE_STAGES: ComplaintStatus[] = [
  'Reported',
  'Submitted',
  'Acknowledged',
  'In Progress',
  'Resolved',
];
