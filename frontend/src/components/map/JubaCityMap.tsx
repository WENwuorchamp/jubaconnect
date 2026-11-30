'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  priceAmount?: string | number | null;
  priceUnit?: string | null;
  currency: 'SSP' | 'USD';
  isOpenNow: boolean;
  isDemo: boolean;
  averageRating: number;
  reviewCount: number;
  distanceKm: number | null;
  category: { id: string; name: string; slug: string; icon: string };
  business?: {
    id: string;
    name: string;
    slug: string;
    phone?: string | null;
    verificationStatus: string;
    isDemo: boolean;
  } | null;
  location?: {
    id: string;
    label: string;
    addressLine: string;
    landmark?: string | null;
    latitude: number | null;
    longitude: number | null;
    isCoordinatesVerified: boolean;
    neighbourhood?: { id: string; name: string; slug: string } | null;
  } | null;
}

interface JubaCityMapProps {
  center: { lat: number; lng: number };
  markers: MapMarkerItem[];
  userLocation: { lat: number; lng: number } | null;
  selectedId: string | null;
  onSelectMarker: (id: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function JubaCityMap({
  center,
  markers,
  userLocation,
  selectedId,
  onSelectMarker,
}: JubaCityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerInstancesRef = useRef<Map<string, L.Marker>>(new Map());

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors • JubaConnect Smart City',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markerInstancesRef.current.clear();
    };
  }, [center.lat, center.lng]);

  // Render markers & user location
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    markerInstancesRef.current.clear();

    if (userLocation) {
      const userIcon = L.divIcon({
        className: 'jc-user-pin',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.25);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
        .bindPopup('<strong>Your Current Location</strong>')
        .addTo(layerGroup);
    }

    markers.forEach((item) => {
      const lat = item.location?.latitude;
      const lng = item.location?.longitude;
      if (lat === null || lat === undefined || lng === null || lng === undefined) return;

      const isSelected = item.id === selectedId;
      const pinColor = isSelected ? '#D97706' : '#0F4C5C';

      const icon = L.divIcon({
        className: 'jc-service-pin',
        html: `<div style="width:${isSelected ? 34 : 28}px;height:${isSelected ? 34 : 28}px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:${pinColor};border:2.5px solid #ffffff;box-shadow:0 4px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></div></div>`,
        iconSize: [isSelected ? 34 : 28, isSelected ? 34 : 28],
        iconAnchor: [isSelected ? 17 : 14, isSelected ? 34 : 28],
        popupAnchor: [0, -28],
      });

      const directionsUrl = userLocation
        ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${userLocation.lat}%2C${userLocation.lng}%3B${lat}%2C${lng}`
        : `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

      const popupHtml = `
        <div style="min-width:210px;font-family:system-ui,sans-serif;">
          <div style="font-size:11px;font-weight:700;color:#0F4C5C;margin-bottom:2px;">
            ${escapeHtml(item.category.name)}
          </div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:4px;">
            ${escapeHtml(item.title)}
          </div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">
            ${escapeHtml(item.location?.addressLine || 'Juba City')}
            ${item.distanceKm !== null ? ` • <strong>${item.distanceKm} km away</strong>` : ''}
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <a href="/services/${encodeURIComponent(item.slug)}" style="flex:1;text-align:center;background:#0F4C5C;color:#fff;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;">View Service</a>
            <a href="${directionsUrl}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;background:#f1f5f9;color:#0f172a;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;">Directions</a>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon })
        .bindPopup(popupHtml)
        .on('click', () => onSelectMarker(item.id))
        .addTo(layerGroup);

      markerInstancesRef.current.set(item.id, marker);
    });
  }, [markers, userLocation, selectedId, onSelectMarker]);

  // Pan to selected marker
  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const target = markerInstancesRef.current.get(selectedId);
    if (target) {
      mapRef.current.flyTo(target.getLatLng(), 15, { duration: 0.7 });
      target.openPopup();
    }
  }, [selectedId]);

  return (
    <div
      ref={containerRef}
      className="h-[460px] w-full rounded-2xl border border-slate-200 shadow-sm lg:h-[620px]"
    />
  );
}
