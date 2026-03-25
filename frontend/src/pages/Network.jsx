import React, { useState, useEffect } from 'react';
import PageWrapper from '../components/layout/PageWrapper.jsx';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Truck, User, Phone, Package, Navigation, Clock, CheckCircle2, Circle, ExternalLink, ShieldCheck, Crosshair, MapPin } from 'lucide-react';
import L from 'leaflet';
import 'leaflet-routing-machine';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';

// ─── ICON SETUP ────────────────────────────────────────────────────────────

const createIcon = (color) => L.divIcon({
  html: `<div style="background-color: ${color}; width: 10px; height: 10px; border: 2px solid white; border-radius: 50%; box-shadow: 0 0 5px rgba(0,0,0,0.3);"></div>`,
  className: '',
  iconSize: [10, 10],
  iconAnchor: [5, 5]
});

const TruckIcon = (isSelected) => L.divIcon({
  html: `<div style="background-color: ${isSelected ? 'var(--teal)' : '#64748b'}; padding: 6px; border-radius: 50%; border: 2px solid white; color: white; display: flex; align-items: center; justify-content: center; box-shadow: 0 5px 15px rgba(0,0,0,0.2); transition: all 0.3s ease;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h4V5H2v12h3m1 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0m10 0 a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 17h-1V7h5l3 3v7h-2"/></svg>
         </div>`,
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});

const PlantIcon = L.divIcon({
  html: `<div style="background-color: #1e293b; padding: 8px; border-radius: 10px; border: 2px solid white; color: white; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px rgba(0,0,0,0.4);">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 7v14M21 7v14M6 21V11M10 21V11M14 21V11M18 21V11M3 7l9-4 9 4"/></svg>
         </div>`,
  className: '',
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

// ─── ROUTING COMPONENT ─────────────────────────────────────────────────────

function RoutingMachine({ truck }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !truck) return;

    const waypoints = [
      ...truck.completed.map(pt => L.latLng(pt.location[0], pt.location[1])),
      L.latLng(truck.location[0], truck.location[1]),
      ...truck.upcoming.map(pt => L.latLng(pt.location[0], pt.location[1])),
      L.latLng(truck.destination[0], truck.destination[1])
    ];

    const routingControl = L.Routing.control({
      waypoints: waypoints,
      lineOptions: {
        styles: [{ color: '#0d9488', opacity: 0.6, weight: 6 }]
      },
      show: false,
      addWaypoints: false,
      routeWhileDragging: false,
      draggableWaypoints: false,
      fitSelectedRoutes: false, // Managed by parent for "Facility View" stability
      createMarker: () => null,
    }).addTo(map);

    return () => map.removeControl(routingControl);
  }, [map, truck]);

  return null;
}

// ─── DATA ──────────────────────────────────────────────────────────────────

const MOCK_MUMBAI_PLANT = [19.1176, 72.9060]; // Powai Hub

const TRUCKS = [
  {
    id: 'TRK-101',
    rider: 'Arjun Singh',
    phone: '+91 98765-43210',
    status: 'In Transit',
    load: '1,200 kg (PET)',
    location: [19.0760, 72.8777], // BKC
    destination: MOCK_MUMBAI_PLANT,
    completed: [
      { id: 1, name: 'Phoenix Marketcity', time: '09:12 AM', location: [19.0883, 72.8893], weight: '450kg' },
      { id: 2, name: 'Kalina Complex', time: '10:45 AM', location: [19.0734, 72.8623], weight: '750kg' },
    ],
    upcoming: [
      { id: 3, name: 'IIT Bombay Cluster', eta: '12 mins', location: [19.1334, 72.9133], weight: 'Est. 300kg' },
      { id: 4, name: 'Vikhroli West Hub', eta: '25 mins', location: [19.1121, 72.9234], weight: 'Est. 500kg' },
    ]
  },
  {
    id: 'TRK-204',
    rider: 'Vikram Sahai',
    phone: '+91 91234-56789',
    status: 'Picking Up',
    load: '850 kg (HDPE)',
    location: [19.0222, 72.8550], // Dadar
    destination: MOCK_MUMBAI_PLANT,
    completed: [
      { id: 1, name: 'Worli Sea-Face', time: '08:30 AM', location: [19.0100, 72.8100], weight: '500kg' },
    ],
    upcoming: [
      { id: 2, name: 'Dharavi Collection Pt', eta: '15 mins', location: [19.0400, 72.8500], weight: 'Est. 1200kg' },
      { id: 3, name: 'Sion Circle', eta: '38 mins', location: [19.0400, 72.8633], weight: 'Est. 400kg' },
    ]
  },
  {
    id: 'TRK-308',
    rider: 'Rahul Mehta',
    phone: '+91 99001-12233',
    status: 'In Transit',
    load: '1,450 kg (LDPE)',
    location: [19.1660, 72.9644], // Mulund
    destination: MOCK_MUMBAI_PLANT,
    completed: [
      { id: 1, name: 'Thane West Hub', time: '10:00 AM', location: [19.1943, 72.9723], weight: '800kg' },
      { id: 2, name: 'Airoli SEZ', time: '11:15 AM', location: [19.1550, 72.9900], weight: '650kg' },
    ],
    upcoming: [
      { id: 3, name: 'Kanjurmarg Ind.', eta: '18 mins', location: [19.1300, 72.9400], weight: 'Est. 200kg' },
    ]
  },
  {
    id: 'TRK-412',
    rider: 'Sanya Mirza',
    phone: '+91 97766-55443',
    status: 'Active',
    load: '600 kg (Paper)',
    location: [19.2150, 72.8600], // Kandivali
    destination: MOCK_MUMBAI_PLANT,
    completed: [
      { id: 1, name: 'Borivali Station', time: '09:45 AM', location: [19.2300, 72.8566], weight: '600kg' },
    ],
    upcoming: [
      { id: 2, name: 'Malad West Hub', eta: '30 mins', location: [19.1860, 72.8485], weight: 'Est. 900kg' },
      { id: 3, name: 'Goregaon East Pt', eta: '55 mins', location: [19.1630, 72.8520], weight: 'Est. 400kg' },
    ]
  }
];

// Helper to handle map centering
function MapViewHandler({ center, isFacilityView }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, isFacilityView ? 11 : 13, { animate: true });
    }
  }, [center, isFacilityView, map]);
  return null;
}

export default function Network() {
  const [selectedTruck, setSelectedTruck] = useState(null); // NULL = Facility View
  const [isFacilityView, setIsFacilityView] = useState(true);

  const activeTruck = selectedTruck || null;

  const handleFacilityReset = () => {
    setSelectedTruck(null);
    setIsFacilityView(true);
  };

  const handleTruckSelect = (truck) => {
    setSelectedTruck(truck);
    setIsFacilityView(false);
  };

  const openInGoogleMaps = (truck) => {
    const origin = `${truck.location[0]},${truck.location[1]}`;
    const dest = `${truck.destination[0]},${truck.destination[1]}`;
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}`;
    window.open(url, '_blank');
  };

  return (
    <PageWrapper title="Network Hub" subtitle="Live Mumbai operations: Centralized facility monitoring and granular fleet tracking.">
      <div className="grid lg:grid-cols-12 gap-5 h-[calc(100vh-200px)] min-h-[720px]">
        
        {/* Sidenar: Fleet & Details */}
        <div className="lg:col-span-4 flex flex-col gap-4 overflow-hidden">
          
          {/* Facility Toggle Card */}
          <div 
            onClick={handleFacilityReset}
            style={{
              background: isFacilityView ? 'var(--teal-dim)' : 'var(--surface)',
              border: `1px solid ${isFacilityView ? 'var(--teal)' : 'var(--border)'}`,
              cursor: 'pointer'
            }}
            className="p-5 rounded-2xl transition-all shadow-sm hover:shadow-md"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-slate-800 text-white"><Crosshair size={20} /></div>
              <div>
                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Inbound Facility View</h4>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--text-muted)' }}>Monitoring 4 trucks inbound to Powai Plant</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-2 flex-grow">
            <h5 className="px-1 py-2 text-[11px] font-bold text-muted tracking-widest uppercase">Fleet Overview</h5>
            {TRUCKS.map((truck) => (
              <div 
                key={truck.id}
                onClick={() => handleTruckSelect(truck)}
                style={{
                  background: (!isFacilityView && selectedTruck?.id === truck.id) ? 'var(--teal-dim)' : 'var(--surface)',
                  border: `1px solid ${(!isFacilityView && selectedTruck?.id === truck.id) ? 'var(--teal)' : 'var(--border)'}`,
                  cursor: 'pointer'
                }}
                className="p-4 rounded-2xl transition-all"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <Truck size={16} style={{ color: (!isFacilityView && selectedTruck?.id === truck.id) ? 'var(--teal)' : 'var(--text-muted)' }} />
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{truck.id}</span>
                  </div>
                  <span style={{ fontSize: 10, background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', padding: '2px 8px', borderRadius: '99px', fontWeight: 600 }}>
                    {truck.status}
                  </span>
                </div>
              </div>
            ))}

            {/* Detailed View for Selected Truck (Only if not in facility view) */}
            {!isFacilityView && selectedTruck && (
              <div className="mt-2 p-5 rounded-2xl border bg-surface space-y-6 animate-in fade-in slide-in-from-top-2" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold overflow-hidden shadow-inner">
                      {selectedTruck.rider[0]}
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{selectedTruck.rider}</h3>
                      <div className="flex items-center gap-1 text-[10px] text-muted font-bold tracking-tight">
                          <ShieldCheck size={10} className="text-teal-600" /> ON-TIME PROTECTED
                      </div>
                    </div>
                  </div>
                  <a 
                    href={`tel:${selectedTruck.phone.replace(/[^0-9+]/g, '')}`}
                    className="w-10 h-10 rounded-full flex items-center justify-center transition-all bg-green-500 text-white shadow-lg hover:scale-110 active:scale-95"
                  >
                    <Phone size={18} fill="currentColor" stroke="none" />
                  </a>
                </div>

                <div className="space-y-4">
                  <h4 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Pickup Journey
                  </h4>
                  {selectedTruck.completed.map(item => (
                    <div key={item.id} className="flex gap-4 relative">
                      <div className="flex flex-col items-center">
                        <div className="z-10 bg-green-500 text-white rounded-full p-0.5"><CheckCircle2 size={12} /></div>
                        <div className="flex-grow w-[2px] bg-green-100 mt-1 mb-1"></div>
                      </div>
                      <div className="pb-2">
                          <p className="text-xs font-bold m-0">{item.name}</p>
                          <p className="text-[10px] m-0" style={{ color: 'var(--text-muted)' }}>Done • {item.time} • {item.weight}</p>
                      </div>
                    </div>
                  ))}
                  <div className="flex gap-4 relative">
                    <div className="flex flex-col items-center">
                      <div className="z-10 bg-teal-600 text-white rounded-full p-0.5"><Navigation size={12} /></div>
                      <div className="flex-grow w-[2px] bg-slate-100 mt-1 mb-1"></div>
                    </div>
                    <div>
                        <p className="text-xs font-bold m-0 text-teal-700">In Route</p>
                        <p className="text-[10px] m-0" style={{ color: 'var(--text-muted)' }}>Currently heading to {selectedTruck.upcoming[0]?.name || 'Hub'}</p>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={() => openInGoogleMaps(selectedTruck)}
                  className="w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all"
                  style={{ background: 'var(--teal)', color: '#fff' }}
                >
                  <ExternalLink size={16} /> Open Path in Maps
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Map View */}
        <div
          className="lg:col-span-8 relative z-0 isolate rounded-3xl overflow-hidden border"
          style={{ borderColor: 'var(--border)', minHeight: '400px', background: '#f8fafc' }}
        >
          
          <MapContainer 
            center={isFacilityView ? MOCK_MUMBAI_PLANT : selectedTruck.location} 
            zoom={isFacilityView ? 11 : 13} 
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            
            <MapViewHandler 
              center={isFacilityView ? MOCK_MUMBAI_PLANT : selectedTruck.location} 
              isFacilityView={isFacilityView} 
            />

            {/* Show all routing paths in Facility View (dimmed) OR just active truck path */}
            {isFacilityView ? (
              TRUCKS.map(t => <RoutingMachine key={`route-${t.id}`} truck={t} />)
            ) : (
              selectedTruck && <RoutingMachine truck={selectedTruck} />
            )}

            <Marker position={MOCK_MUMBAI_PLANT} icon={PlantIcon}>
              <Popup><b>Powai Processing Plant</b> <br/> Hub Center</Popup>
            </Marker>

            {/* All Trucks View */}
            {TRUCKS.map(truck => (
              <Marker 
                key={`marker-${truck.id}`} 
                position={truck.location} 
                icon={TruckIcon(!isFacilityView && selectedTruck?.id === truck.id)} 
                eventHandlers={{ click: () => handleTruckSelect(truck) }}
              >
                <Popup>
                  <div style={{ pointerEvents: 'none' }}>
                    <b>{truck.id}</b><br/>{truck.rider} - {truck.status}
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Granular waypoints for selected truck ONLY */}
            {!isFacilityView && selectedTruck && (
              <>
                {selectedTruck.completed.map(pt => (
                  <Marker key={`done-${pt.id}`} position={pt.location} icon={createIcon('#22c55e')} />
                ))}
                {selectedTruck.upcoming.map(pt => (
                  <Marker key={`up-${pt.id}`} position={pt.location} icon={createIcon('#f59e0b')} />
                ))}
              </>
            )}
          </MapContainer>

          {/* Map Legend */}
          <div className="absolute bottom-5 right-5 z-[500] p-3 rounded-xl shadow-lg border bg-white/95 backdrop-blur-md space-y-2 pointer-events-none">
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <div className="w-2 h-2 rounded-full bg-green-500"></div> COMPLETED
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <div className="w-2 h-2 rounded-full bg-amber-500"></div> PENDING
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <div className="w-2 h-2 rounded-full bg-teal-600"></div> TRUCK POSITION
            </div>
          </div>

          {/* Map Badge - Facility View indicator */}
          {isFacilityView && (
            <div className="absolute top-5 left-5 z-[500] px-4 py-2 rounded-full bg-slate-900/90 text-white text-[11px] font-bold flex items-center gap-2 shadow-2xl border border-white/20">
              <Crosshair size={12} className="text-teal-400" />
              CENTRAL FACILITY MONITORING ACTIVE
            </div>
          )}
        </div>

      </div>

      <style>{`
        .leaflet-tile-pane { filter: grayscale(0.2); }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .leaflet-routing-container { display: none !important; }
        .leaflet-container { transition: filter 0.3s ease; }
      `}</style>
    </PageWrapper>
  );
}
