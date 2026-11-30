import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CivicComplaint } from '../types/civic';
import { getCategoryColor } from '../lib/utils';

interface CivicMapProps {
  complaints: CivicComplaint[];
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
  selectedPin?: { lat: number; lng: number } | null;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  onSelectComplaint?: (complaintId: string) => void;
  showHeatmap?: boolean;
  interactivePicker?: boolean;
  radiusKm?: number | null;
}

export const CivicMap: React.FC<CivicMapProps> = ({
  complaints,
  heightClass = 'h-[420px]',
  center = [12.9716, 77.5946],
  zoom = 12,
  selectedPin = null,
  onSelectCoordinates,
  onSelectComplaint,
  showHeatmap = false,
  interactivePicker = false,
  radiusKm = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    // Clean OpenStreetMap layer with graceful grid background behind it
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    const heatLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    heatLayerRef.current = heatLayer;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Click handler for interactive location picker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (interactivePicker && onSelectCoordinates) {
        onSelectCoordinates(
          Number(e.latlng.lat.toFixed(5)),
          Number(e.latlng.lng.toFixed(5))
        );
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [interactivePicker, onSelectCoordinates]);

  // Update center when selectedPin moves explicitly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPin) return;
    map.panTo([selectedPin.lat, selectedPin.lng], { animate: true });
  }, [selectedPin?.lat, selectedPin?.lng]);

  // Render complaint markers & optional heatmap circles
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    const heatLayer = heatLayerRef.current;
    if (!map || !markersLayer || !heatLayer) return;

    markersLayer.clearLayers();
    heatLayer.clearLayers();

    if (showHeatmap) {
      complaints.forEach((c) => {
        const weight =
          c.severity === 'Critical' ? 1 : c.severity === 'High' ? 0.75 : c.severity === 'Medium' ? 0.5 : 0.3;
        const radiusMeters = 380 + c.supportCount * 8;
        const color =
          c.severity === 'Critical' ? '#DC2626' : c.severity === 'High' ? '#EA580C' : '#2563EB';
        L.circle([c.location.lat, c.location.lng], {
          radius: radiusMeters,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.24 * weight + 0.08,
        }).addTo(heatLayer);
      });
    }

    if (radiusKm && selectedPin) {
      L.circle([selectedPin.lat, selectedPin.lng], {
        radius: radiusKm * 1000,
        color: '#2563EB',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#2563EB',
        fillOpacity: 0.05,
      }).addTo(markersLayer);
    }

    complaints.forEach((c) => {
      const color = getCategoryColor(c.category);
      const isResolved = c.status === 'Resolved';
      const iconHtml = `
        <div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${isResolved ? '#16A34A' : color};border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.28);color:#FFFFFF;font-size:11px;font-weight:700;">
          ${isResolved ? '✓' : c.severity === 'Critical' ? '!' : '•'}
        </div>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: 'drishti-marker-pin',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const marker = L.marker([c.location.lat, c.location.lng], { icon });

      const popupEl = document.createElement('div');
      popupEl.className = 'p-3.5 max-w-[250px]';
      popupEl.innerHTML = `
        <div class="text-[11px] font-mono text-slate-500 mb-1">${c.id} · ${c.status}</div>
        <div class="text-sm font-semibold text-slate-900 leading-snug mb-1.5">${escapeHtml(c.title)}</div>
        <div class="text-xs text-slate-600 mb-2">${escapeHtml(c.category)} · ${c.severity}</div>
        <div class="text-[11px] text-slate-500 mb-2.5">${escapeHtml(c.location.address)}</div>
      `;

      if (onSelectComplaint) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'w-full py-1.5 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer';
        btn.textContent = 'View Complaint Timeline';
        btn.onclick = () => onSelectComplaint(c.id);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(markersLayer);
    });
  }, [complaints, showHeatmap, radiusKm, selectedPin, onSelectComplaint]);

  // Render draggable picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }

    if (selectedPin && interactivePicker) {
      const pinIcon = L.divIcon({
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:32px;height:32px;border-radius:9999px;background:#0F172A;border:3px solid #38BDF8;box-shadow:0 6px 16px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:13px;font-weight:700;">+</div>
          </div>
        `,
        className: 'drishti-marker-pin',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([selectedPin.lat, selectedPin.lng], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        if (onSelectCoordinates) {
          onSelectCoordinates(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
        }
      });

      pickerMarkerRef.current = marker;
    }
  }, [selectedPin?.lat, selectedPin?.lng, interactivePicker, onSelectCoordinates]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 bg-white border-t border-slate-200 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
            Roads
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" />
            Water
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
            Lighting
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" />
            Waste
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
            Resolved
          </span>
        </div>
        {interactivePicker && (
          <span className="text-slate-500">Click map or drag dark pin to adjust exact spot</span>
        )}
      </div>
    </div>
  );
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
