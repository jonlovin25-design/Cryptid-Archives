import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SightingRecord } from '../types';

export type MapLayerMode = 'dark' | 'topo' | 'satellite';

interface GlobalMapProps {
  sightings: SightingRecord[];
  layerMode: MapLayerMode;
  showHeatmap: boolean;
  heightClass?: string;
  interactive?: boolean;
  center?: [number, number];
  zoom?: number;
  selectedId?: string | null;
  onSelectSighting?: (sighting: SightingRecord) => void;
}

const TILE_CONFIGS: Record<
  MapLayerMode,
  {
    layers: Array<{ url: string; attribution: string; maxZoom: number; maxNativeZoom?: number }>;
  }
> = {
  dark: {
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
        maxZoom: 18,
        maxNativeZoom: 16,
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        attribution: '',
        maxZoom: 18,
        maxNativeZoom: 16,
      },
    ],
  },
  topo: {
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri',
        maxZoom: 18,
        maxNativeZoom: 18,
      },
    ],
  },
  satellite: {
    layers: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri &amp; Earthstar Geographics',
        maxZoom: 18,
        maxNativeZoom: 18,
      },
    ],
  },
};

function getMarkerColor(s: SightingRecord): string {
  if (s.reportOrigin === 'community') return '#C6B89C';
  if (s.classification === 'Previously unidentified, now scientifically recognized') return '#63C77B';
  if (s.classification === 'Confirmed hoax') return '#963C3C';
  return '#63C77B';
}

export const GlobalMap: React.FC<GlobalMapProps> = ({
  sightings,
  layerMode,
  showHeatmap,
  heightClass = 'h-[480px]',
  interactive = true,
  center = [25, -18],
  zoom = 2,
  selectedId = null,
  onSelectSighting,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      minZoom: 2,
      maxZoom: 14,
      scrollWheelZoom: interactive,
      dragging: interactive,
      zoomControl: interactive,
      worldCopyJump: true,
    });

    const tileGroup = L.layerGroup().addTo(map);
    const cfg = TILE_CONFIGS[layerMode];
    for (const layerCfg of cfg.layers) {
      L.tileLayer(layerCfg.url, {
        attribution: layerCfg.attribution,
        maxZoom: layerCfg.maxZoom,
        maxNativeZoom: layerCfg.maxNativeZoom ?? layerCfg.maxZoom,
      }).addTo(tileGroup);
    }

    tileGroupRef.current = tileGroup;
    heatLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      markersLayerRef.current = null;
      heatLayerRef.current = null;
    };
  }, []);

  // Switch basemap tiles cleanly
  useEffect(() => {
    const map = mapRef.current;
    const tileGroup = tileGroupRef.current;
    if (!map || !tileGroup) return;
    tileGroup.clearLayers();
    const cfg = TILE_CONFIGS[layerMode];
    for (const layerCfg of cfg.layers) {
      const layer = L.tileLayer(layerCfg.url, {
        attribution: layerCfg.attribution,
        maxZoom: layerCfg.maxZoom,
        maxNativeZoom: layerCfg.maxNativeZoom ?? layerCfg.maxZoom,
      });
      layer.addTo(tileGroup);
    }
  }, [layerMode]);

  // Render markers and optional record-derived density heatmap
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    const heatGroup = heatLayerRef.current;
    if (!markersGroup || !heatGroup) return;

    markersGroup.clearLayers();
    heatGroup.clearLayers();

    if (showHeatmap) {
      for (const s of sightings) {
        L.circle([s.lat, s.lng], {
          radius: 420_000,
          stroke: false,
          fillColor: s.classification === 'Confirmed hoax' ? '#963C3C' : '#63C77B',
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(heatGroup);
        L.circle([s.lat, s.lng], {
          radius: 170_000,
          stroke: false,
          fillColor: s.classification === 'Confirmed hoax' ? '#963C3C' : '#63C77B',
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(heatGroup);
      }
    }

    for (const s of sightings) {
      const color = getMarkerColor(s);
      const isSelected = selectedId === s.id;
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isSelected ? 9 : 6,
        color: isSelected ? '#E1E4DF' : color,
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.95 : 0.72,
      });

      marker.bindTooltip(
        `<div style="font-family:Plus Jakarta Sans,sans-serif;font-size:12px;"><strong>${s.cryptidName}</strong><br/><span style="color:#9BA39D;font-size:11px;">${s.date} · Approx.</span></div>`,
        { direction: 'top', offset: [0, -6], opacity: 0.96 },
      );

      marker.on('click', () => {
        if (onSelectSighting) onSelectSighting(s);
      });

      marker.addTo(markersGroup);
    }
  }, [sightings, showHeatmap, selectedId, onSelectSighting]);

  // Smooth pan when selected sighting changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const match = sightings.find((s) => s.id === selectedId);
    if (match) {
      map.flyTo([match.lat, match.lng], Math.max(map.getZoom(), 5), { duration: 0.7 });
    }
  }, [selectedId, sightings]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded border border-[#C6B89C]/15 bg-[#080B0A] ${heightClass}`}
      aria-label="Interactive global cryptid sightings map"
    />
  );
};
