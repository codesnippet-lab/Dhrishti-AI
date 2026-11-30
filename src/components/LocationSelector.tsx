import React, { useMemo, useState } from 'react';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';
import { CivicComplaint, CivicLocation } from '../types/civic';
import { PRESET_LOCATIONS } from '../data/seedComplaints';
import { haversineKm } from '../lib/utils';
import { CivicMap } from './CivicMap';

interface LocationSelectorProps {
  value: CivicLocation;
  onChange: (loc: CivicLocation) => void;
  complaints: CivicComplaint[];
  onInspectComplaint?: (id: string) => void;
}

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  value,
  onChange,
  complaints,
  onInspectComplaint,
}) => {
  const [geoState, setGeoState] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [geoNote, setGeoNote] = useState<string>('');

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoState('denied');
      setGeoNote(
        'Browser geolocation is unavailable in this environment. Select a ward landmark below or click the map.'
      );
      return;
    }

    setGeoState('requesting');
    setGeoNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setGeoState('granted');
        setGeoNote(`GPS coordinates verified (${lat}, ${lng}). You can refine the street label below.`);
        onChange({
          address: value.address || `Detected Coordinates (${lat}, ${lng})`,
          ward: value.ward || 'GPS Detected Location',
          lat,
          lng,
          isSimulated: false,
        });
      },
      (err) => {
        setGeoState('denied');
        if (err.code === err.PERMISSION_DENIED) {
          setGeoNote(
            'Location permission was denied. No problem — enter your street manually, pick a demo ward landmark, or click the map pin.'
          );
        } else {
          setGeoNote(
            'Could not acquire GPS fix right now. Use manual entry or choose a fictional demo location below.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const nearbyComplaints = useMemo(() => {
    return complaints
      .map((c) => ({
        complaint: c,
        distanceKm: haversineKm(value.lat, value.lng, c.location.lat, c.location.lng),
      }))
      .filter((item) => item.distanceKm <= 2.0)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [complaints, value.lat, value.lng]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Confirm Issue Location</h4>
          <p className="text-xs text-slate-500">
            Use live GPS when permitted, enter an address manually, or drop the pin directly on the map.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={geoState === 'requesting'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          {geoState === 'requesting' ? 'Detecting GPS...' : 'Detect Current Location'}
        </button>
      </div>

      {geoNote && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs ${
            geoState === 'granted'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {geoNote}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Street / Landmark Address
          </label>
          <input
            type="text"
            value={value.address}
            onChange={(e) =>
              onChange({ ...value, address: e.target.value, isSimulated: false })
            }
            placeholder="e.g., University North Gate, 18th Cross Road"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Municipal Ward / Zone
          </label>
          <input
            type="text"
            value={value.ward}
            onChange={(e) => onChange({ ...value, ward: e.target.value })}
            placeholder="e.g., Malleswaram Ward 45"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      <div>
        <div className="text-xs font-medium text-slate-600 mb-2">
          Quick Demo Locations (Fictional civic test zones)
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_LOCATIONS.map((preset) => {
            const isSelected =
              Math.abs(preset.lat - value.lat) < 0.0002 &&
              Math.abs(preset.lng - value.lng) < 0.0002;
            return (
              <button
                key={preset.address}
                type="button"
                onClick={() =>
                  onChange({
                    address: preset.address,
                    ward: preset.ward,
                    lat: preset.lat,
                    lng: preset.lng,
                    isSimulated: true,
                  })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate max-w-[200px]">{preset.address}</span>
              </button>
            );
          })}
        </div>
      </div>

      <CivicMap
        complaints={complaints}
        heightClass="h-[260px]"
        center={[value.lat, value.lng]}
        zoom={14}
        selectedPin={{ lat: value.lat, lng: value.lng }}
        interactivePicker={true}
        onSelectCoordinates={(lat, lng) =>
          onChange({
            ...value,
            lat,
            lng,
            isSimulated: false,
          })
        }
        onSelectComplaint={onInspectComplaint}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-blue-600" />
          Pin: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </span>
        <span>
          {value.isSimulated ? 'Simulated demo landmark' : 'Custom / GPS pin'}
        </span>
      </div>

      {nearbyComplaints.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-semibold text-slate-800 mb-2">
            Nearby Already-Reported Issues (within 2 km)
          </div>
          <div className="space-y-2">
            {nearbyComplaints.map(({ complaint, distanceKm }) => (
              <div
                key={complaint.id}
                className="flex items-center justify-between gap-3 text-xs bg-white px-3 py-2 rounded-md border border-slate-200"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{complaint.title}</div>
                  <div className="text-slate-500 font-mono tabular-nums">
                    {complaint.id} · {complaint.category} · {(distanceKm * 1000).toFixed(0)}m away
                  </div>
                </div>
                {onInspectComplaint && (
                  <button
                    type="button"
                    onClick={() => onInspectComplaint(complaint.id)}
                    className="text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Inspect
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
