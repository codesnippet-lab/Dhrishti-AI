import {
  AIAnalysisResult,
  CivicComplaint,
  CivicInsightItem,
  IssueCategory,
  LanguageCode,
  MunicipalDepartment,
  PriorityLevel,
  SeverityLevel,
} from '../src/types/civic';
import { CATEGORY_DEPARTMENT_MAP } from '../src/data/seedComplaints';

const KEYWORD_RULES: Array<{
  category: IssueCategory;
  keywords: string[];
  baseSeverity: SeverityLevel;
  action: string;
}> = [
  {
    category: 'Road Infrastructure',
    keywords: [
      'pothole',
      'crater',
      'asphalt',
      'road',
      'speed breaker',
      'manhole',
      'tarmac',
      'गड्ढा',
      'सड़क',
      'खड्डा',
      'गुंडि',
      'ಗುಂಡಿ',
      'பள்ளம்',
      'গর্ত',
    ],
    baseSeverity: 'High',
    action:
      'Deploy reflective safety cones immediately, pump any standing water, and schedule cold-mix asphalt patching within 24 hours.',
  },
  {
    category: 'Water Supply & Leaks',
    keywords: [
      'water',
      'leak',
      'pipe',
      'burst',
      'valve',
      'seepage',
      'tap',
      'पानी',
      'पाइप',
      'रिसाव',
      'नळ',
      'ನೀರು',
      'தண்ணீர்',
      'জল',
    ],
    baseSeverity: 'Critical',
    action:
      'Isolate upstream sector supply valve and dispatch emergency pipeline repair and gasket sealing crew.',
  },
  {
    category: 'Street Lighting',
    keywords: [
      'streetlight',
      'light',
      'lamp',
      'dark',
      'pole',
      'bulb',
      'flicker',
      'बिजली',
      'खंभा',
      'बत्ती',
      'अंधेरा',
      'ದೀಪ',
      'விளக்கு',
      'আলো',
    ],
    baseSeverity: 'High',
    action:
      'De-energize affected feeder circuit for safety check, inspect pole stability, and replace luminaire or relay driver.',
  },
  {
    category: 'Waste Management',
    keywords: [
      'garbage',
      'waste',
      'trash',
      'bin',
      'dumpster',
      'smell',
      'rubble',
      'debris',
      'कचरा',
      'कूड़ा',
      'गंदगी',
      'ಕಸ',
      'குப்பை',
      'আবর্জনা',
    ],
    baseSeverity: 'High',
    action:
      'Dispatch municipal compactor collection vehicle, clear overflowing spill, and sanitize surrounding curb.',
  },
  {
    category: 'Drainage & Flooding',
    keywords: [
      'drain',
      'flood',
      'clog',
      'sewage',
      'stormwater',
      'culvert',
      'stagnant',
      'नाला',
      'जलभराव',
      'गटर',
      'ಚರಂಡಿ',
      'வடிகால்',
      'নর্দমা',
    ],
    baseSeverity: 'High',
    action:
      'Deploy high-pressure jetting and vacuum desilting unit to clear blocked storm grates and verify downstream flow.',
  },
  {
    category: 'Public Infrastructure',
    keywords: [
      'footpath',
      'sidewalk',
      'bench',
      'park',
      'shelter',
      'grate',
      'slab',
      'railing',
      'फुटपाथ',
      'पार्क',
      'बेंच',
    ],
    baseSeverity: 'Medium',
    action:
      'Cordone off damaged civic fixture and dispatch Public Works masonry/carpentry repair unit.',
  },
];

export function analyzeComplaintLocally(params: {
  transcript: string;
  language?: LanguageCode;
  locationText?: string;
  imageHint?: string;
}): AIAnalysisResult {
  const raw = `${params.transcript || ''} ${params.imageHint || ''}`.trim();
  const lower = raw.toLowerCase();

  let matchedRule = KEYWORD_RULES[0];
  let bestScore = 0;

  for (const rule of KEYWORD_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      matchedRule = rule;
    }
  }

  const category: IssueCategory = bestScore > 0 ? matchedRule.category : 'Public Infrastructure';
  const department: MunicipalDepartment = CATEGORY_DEPARTMENT_MAP[category];

  // Severity escalation signals
  const urgentSignals = [
    'huge',
    'deep',
    'burst',
    'gushing',
    'accident',
    'skid',
    'danger',
    'critical',
    'overflow',
    'college',
    'school',
    'hospital',
    'exposed wire',
    'बड़ा',
    'खतरनाक',
    'फिसल',
    'गंभीर',
  ];
  const hasUrgent = urgentSignals.some((s) => lower.includes(s));

  let severity: SeverityLevel = bestScore > 0 ? matchedRule.baseSeverity : 'Medium';
  if (hasUrgent && severity === 'Medium') severity = 'High';
  if (category === 'Water Supply & Leaks' && (lower.includes('burst') || lower.includes('gushing'))) {
    severity = 'Critical';
  }

  const priorityMap: Record<SeverityLevel, PriorityLevel> = {
    Critical: 'Urgent (P1)',
    High: 'High (P2)',
    Medium: 'Normal (P3)',
    Low: 'Scheduled (P4)',
  };

  const daysMap: Record<SeverityLevel, number> = {
    Critical: 1,
    High: 2,
    Medium: 4,
    Low: 7,
  };

  const locSnippet = params.locationText ? ` near ${params.locationText}` : '';
  const cleanTitle = buildReadableTitle(category, raw, locSnippet);
  const cleanDescription =
    raw.length > 15
      ? `${raw}${params.locationText && !lower.includes(params.locationText.toLowerCase()) ? ` Reported location: ${params.locationText}.` : ''}`
      : `Citizen reported a ${category.toLowerCase()} hazard${locSnippet} requiring municipal inspection.`;

  const reasoningParts: string[] = [];
  if (bestScore > 0) {
    reasoningParts.push(
      `Matched domain keywords for ${category} and mapped automatically to ${department}.`
    );
  } else {
    reasoningParts.push(
      `No specialized hazard keyword matched; defaulted safely to Public Infrastructure for human triage.`
    );
  }
  if (hasUrgent) {
    reasoningParts.push(
      `Elevated priority to ${priorityMap[severity]} due to high-footfall or safety-risk indicators in the report.`
    );
  } else {
    reasoningParts.push(`Assigned ${severity} severity based on standard category response SLA.`);
  }

  return {
    title: cleanTitle,
    description: cleanDescription,
    category,
    department,
    severity,
    priority: priorityMap[severity],
    suggestedAction:
      bestScore > 0
        ? matchedRule.action
        : 'Assign ward inspector for on-site verification and departmental routing.',
    reasoning: reasoningParts.join(' '),
    estimatedResolutionDays: daysMap[severity],
    detectedLanguage: params.language || 'en-IN',
    source: 'local-rule-engine',
    disclaimer:
      'Demo suggestion generated by Drishti local rule-based analyzer (external AI API key is not configured).',
  };
}

function buildReadableTitle(category: IssueCategory, raw: string, locSnippet: string): string {
  const lower = raw.toLowerCase();
  if (category === 'Road Infrastructure') {
    if (lower.includes('pothole') || lower.includes('गड्ढा') || lower.includes('खड्डा') || lower.includes('गुंडि') || lower.includes('பள்ளம்')) {
      return `Dangerous waterlogged pothole${locSnippet || ' on public road'}`;
    }
    return `Road surface hazard${locSnippet}`;
  }
  if (category === 'Water Supply & Leaks') {
    return `Municipal water pipe leak${locSnippet}`;
  }
  if (category === 'Street Lighting') {
    return `Damaged or unlit streetlight${locSnippet}`;
  }
  if (category === 'Waste Management') {
    return `Overflowing waste accumulation${locSnippet}`;
  }
  if (category === 'Drainage & Flooding') {
    return `Blocked stormwater drain${locSnippet}`;
  }
  return `Public infrastructure repair needed${locSnippet}`;
}

export function generateLocalCivicInsights(complaints: CivicComplaint[]): CivicInsightItem[] {
  const insights: CivicInsightItem[] = [];
  const actualCount = complaints.filter((c) => !c.isDemoSeed).length;

  const byWardAndCategory = new Map<string, CivicComplaint[]>();
  for (const c of complaints) {
    if (c.status === 'Resolved') continue;
    const key = `${c.location.ward}::${c.category}`;
    const list = byWardAndCategory.get(key) || [];
    list.push(c);
    byWardAndCategory.set(key, list);
  }

  // 1. Recurring Potholes
  const potholeWards = Array.from(byWardAndCategory.entries())
    .filter(([k, list]) => k.endsWith('::Road Infrastructure') && list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);

  if (potholeWards.length > 0) {
    const [key, list] = potholeWards[0];
    const ward = key.split('::')[0];
    const hasActual = list.some((c) => !c.isDemoSeed);
    insights.push({
      id: 'insight-pothole-cluster',
      type: 'recurring-potholes',
      title: `Recurring Road & Pothole Cluster in ${ward}`,
      ward,
      summary: `${list.length} active road surface complaints concentrated along the same arterial corridor.`,
      explanation: `Drishti grouped ${list.length} open Road Infrastructure tickets (${list.map((c) => c.id).join(', ')}) within ${ward}. Dispatching a single hot-mix crew for full corridor resurfacing reduces mobilization cost compared to isolated patchwork.`,
      affectedComplaintIds: list.map((c) => c.id),
      severity: 'High',
      dataOrigin: hasActual ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: 'Municipal Road Maintenance',
    });
  }

  // 2. Repeated Garbage Complaints
  const wasteWards = Array.from(byWardAndCategory.entries())
    .filter(([k, list]) => k.endsWith('::Waste Management') && list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);

  if (wasteWards.length > 0) {
    const [key, list] = wasteWards[0];
    const ward = key.split('::')[0];
    const hasActual = list.some((c) => !c.isDemoSeed);
    insights.push({
      id: 'insight-waste-hotspot',
      type: 'waste-hotspot',
      title: `Repeated Garbage Overflow Hotspot in ${ward}`,
      ward,
      summary: `${list.length} active waste accumulation complaints indicate missed compactor scheduling.`,
      explanation: `Multiple citizens reported uncollected market and roadside bins (${list.map((c) => c.id).join(', ')}) in ${ward}. Adding a second morning pickup slot resolves recurring spillovers.`,
      affectedComplaintIds: list.map((c) => c.id),
      severity: 'High',
      dataOrigin: hasActual ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: 'Solid Waste & Sanitation',
    });
  }

  // 3. Frequent Water Leaks
  const waterWards = Array.from(byWardAndCategory.entries())
    .filter(([k, list]) => k.endsWith('::Water Supply & Leaks') && list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);

  if (waterWards.length > 0) {
    const [key, list] = waterWards[0];
    const ward = key.split('::')[0];
    const hasActual = list.some((c) => !c.isDemoSeed);
    insights.push({
      id: 'insight-water-zone',
      type: 'water-leak-zone',
      title: `Sub-Surface Pipeline Pressure Zone in ${ward}`,
      ward,
      summary: `${list.length} active water leak & valve failures detected across adjacent mains.`,
      explanation: `Co-occurring valve bursts and underground seepage (${list.map((c) => c.id).join(', ')}) suggest elevated night-time line pressure in ${ward}. Acoustic leak inspection is recommended.`,
      affectedComplaintIds: list.map((c) => c.id),
      severity: 'Critical',
      dataOrigin: hasActual ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: 'Water Supply & Sewerage Board',
    });
  }

  // 4. High Community Attention
  const topSupported = [...complaints]
    .filter((c) => c.status !== 'Resolved')
    .sort((a, b) => b.supportCount - a.supportCount)
    .slice(0, 3);

  if (topSupported.length > 0) {
    const totalSupporters = topSupported.reduce((acc, c) => acc + c.supportCount, 0);
    const hasActual = topSupported.some((c) => !c.isDemoSeed);
    insights.push({
      id: 'insight-high-attention',
      type: 'high-attention',
      title: `Top Community-Supported Issues (${totalSupporters} Total Endorsements)`,
      ward: topSupported[0].location.ward,
      summary: `${topSupported[0].id} and ${topSupported.length - 1} related tickets lead citizen urgency votes.`,
      explanation: `Citizen endorsements concentrate heavily on ${topSupported.map((c) => `${c.id} (${c.supportCount} votes)`).join(', ')}. Prioritizing these delivers immediate visible civic relief.`,
      affectedComplaintIds: topSupported.map((c) => c.id),
      severity: topSupported[0].severity,
      dataOrigin: hasActual ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: topSupported[0].department,
    });
  }

  // 5. Potential Duplicate Detection (spatial proximity + same category)
  const duplicatePairs: string[] = [];
  for (let i = 0; i < complaints.length; i++) {
    for (let j = i + 1; j < complaints.length; j++) {
      const a = complaints[i];
      const b = complaints[j];
      if (a.category !== b.category) continue;
      const dist = haversineMeters(a.location.lat, a.location.lng, b.location.lat, b.location.lng);
      if (dist < 250) {
        duplicatePairs.push(a.id, b.id);
      }
    }
  }
  const uniqueDupes = Array.from(new Set(duplicatePairs));
  if (uniqueDupes.length >= 2) {
    insights.push({
      id: 'insight-duplicate-cluster',
      type: 'duplicate-cluster',
      title: `Potential Duplicate Reports Detected (${uniqueDupes.length} Tickets)`,
      ward: complaints.find((c) => c.id === uniqueDupes[0])?.location.ward || 'Malleswaram Ward 45',
      summary: `Spatially overlapping tickets within 250 meters in the same infrastructure category.`,
      explanation: `Tickets ${uniqueDupes.slice(0, 4).join(', ')} share the same category and sit within 250m of each other. Consolidating them preserves crew bandwidth while merging supporter counts.`,
      affectedComplaintIds: uniqueDupes.slice(0, 4),
      severity: 'Medium',
      dataOrigin: actualCount > 0 ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: 'Municipal Road Maintenance',
    });
  }

  // 6. Urgent Intervention
  const criticalOpen = complaints.filter(
    (c) => c.status !== 'Resolved' && (c.severity === 'Critical' || c.priority === 'Urgent (P1)')
  );
  if (criticalOpen.length > 0) {
    const hasActual = criticalOpen.some((c) => !c.isDemoSeed);
    insights.push({
      id: 'insight-urgent-intervention',
      type: 'urgent-intervention',
      title: `${criticalOpen.length} Critical Safety Hazards Awaiting Resolution`,
      ward: criticalOpen[0].location.ward,
      summary: `Immediate field intervention needed for burst water valves, sunken manholes, and open drains.`,
      explanation: `Open P1 tickets (${criticalOpen.slice(0, 4).map((c) => c.id).join(', ')}) carry active public safety or essential-utility disruption risk and exceed standard triage thresholds.`,
      affectedComplaintIds: criticalOpen.map((c) => c.id),
      severity: 'Critical',
      dataOrigin: hasActual ? 'mixed' : 'simulated-baseline',
      recommendedDepartment: criticalOpen[0].department,
    });
  }

  return insights;
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
