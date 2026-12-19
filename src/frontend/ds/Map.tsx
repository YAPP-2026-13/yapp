// WF/Map — Leaflet + OpenStreetMap 타일 (API 키 없음).
// leaflet 은 처음 그릴 때 불러오고(lazy), 화면을 떠나면 지도를 지운다.
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import "./Map.css";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  /** 핀 위 말풍선 */
  label?: string;
  /** red: 가게(기본) · lime: 선택·내 위치 */
  tone?: "red" | "lime";
  onClick?: () => void;
  /** 끌어서 옮길 수 있는 핀 (S04 위치 고르기) */
  draggable?: boolean;
  onMove?: (lat: number, lng: number) => void;
};

export type MapProps = {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  height?: number;
  /** false 면 끌기·확대 없이 보기만 (스크롤 화면 안의 작은 지도) */
  interactive?: boolean;
  /** 핀이 여러 개면 모두 보이게 맞춘다 */
  fit?: boolean;
  /** 지도를 누르면 그 좌표 */
  onMapClick?: (lat: number, lng: number) => void;
  className?: string;
};

const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const pinHtml = (m: MapMarker) =>
  `<div class="ds-map-pin ds-map-pin--${m.tone ?? "red"}">${m.label ? `<span class="lbl">${esc(m.label)}</span><span class="tail"></span>` : ""}<span class="dot"></span></div>`;

let leafletLoad: Promise<typeof Leaflet> | null = null;
const loadLeaflet = () => (leafletLoad ??= import("leaflet").then((m) => ((m as { default?: typeof Leaflet }).default ?? m) as typeof Leaflet));

export function MapView({ center, zoom = 15, markers = [], height = 160, interactive = true, fit = false, onMapClick, className }: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const [ready, setReady] = useState(false);

  // 처음 한 번: leaflet 불러와서 지도 만들기 → 떠날 때 지우기
  useEffect(() => {
    let alive = true;
    loadLeaflet().then((lib) => {
      if (!alive || !el.current) return;
      L.current = lib;
      const m = lib.map(el.current, {
        center: [center.lat, center.lng],
        zoom,
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: false,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        boxZoom: false,
        keyboard: interactive,
        attributionControl: true,
      });
      m.attributionControl.setPrefix(false);
      lib.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
      layer.current = lib.layerGroup().addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
      map.current = m;
      setReady(true);
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      layer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀 다시 그리기
  const key = JSON.stringify(markers.map((m) => [m.id, m.lat, m.lng, m.label, m.tone, m.draggable]));
  useEffect(() => {
    const lib = L.current;
    const m = map.current;
    const g = layer.current;
    if (!ready || !lib || !m || !g) return;
    g.clearLayers();
    for (const mk of markers) {
      const icon = lib.divIcon({ className: "ds-map-icon", html: pinHtml(mk), iconSize: [0, 0], iconAnchor: [0, 0] });
      const marker = lib.marker([mk.lat, mk.lng], { icon, draggable: !!mk.draggable, keyboard: false, riseOnHover: true });
      if (mk.onClick) marker.on("click", () => mk.onClick?.());
      if (mk.onMove) marker.on("dragend", () => {
        const p = marker.getLatLng();
        mk.onMove?.(p.lat, p.lng);
      });
      marker.addTo(g);
    }
    if (fit && markers.length > 1) {
      m.fitBounds(lib.latLngBounds(markers.map((x) => [x.lat, x.lng] as [number, number])), { padding: [56, 56], maxZoom: 16 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, fit]);

  // 가운데 옮기기 (핀 맞춤이 아닐 때). zoom prop 이 바뀌었을 때만 확대 수준도 따라간다.
  const lastZoom = useRef(zoom);
  useEffect(() => {
    if (!ready || !map.current || (fit && markers.length > 1)) return;
    const z = lastZoom.current !== zoom ? zoom : map.current.getZoom();
    lastZoom.current = zoom;
    map.current.setView([center.lat, center.lng], z, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, center.lat, center.lng, zoom]);

  return <div ref={el} className={`ds-map${interactive ? "" : " ds-map--static"}${className ? ` ${className}` : ""}`} style={{ height }} />;
}
