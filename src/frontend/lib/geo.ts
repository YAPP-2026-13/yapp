// 위치·거리·주소 검색 (무료 스택: 브라우저 geolocation + OpenStreetMap Nominatim·Photon, API 키 없음)
import { useEffect, useState } from "react";
import { isMock } from "./mockMode.ts";

export type LatLng = { lat: number; lng: number };

/** 위치 권한이 없을 때 기준점: 성수역 */
export const SEONGSU_STATION: LatLng = { lat: 37.5446, lng: 127.0557 };

export const hasCoords = (v: { lat?: number | null; lng?: number | null } | null | undefined): v is LatLng =>
  typeof v?.lat === "number" && typeof v?.lng === "number";

/** 두 좌표 사이 거리(km), haversine */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 0.35 → "350m", 1.234 → "1.2km", 12.3 → "12km" */
export function formatKm(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}

export const distanceLabel = (here: LatLng, to: { lat?: number | null; lng?: number | null }) =>
  hasCoords(to) ? formatKm(distanceKm(here, to)) : "";

// ── 내 위치: 탭당 한 번만 묻는다 ──
let cached: LatLng | null = null;
let asking: Promise<LatLng> | null = null;

function askOnce(): Promise<LatLng> {
  if (cached) return Promise.resolve(cached);
  if (asking) return asking;
  asking = new Promise<LatLng>((resolve) => {
    // 목 모드(/confirm iframe 보드)는 권한 팝업 없이 기준점으로
    if (isMock() || typeof navigator === "undefined" || !navigator.geolocation) return resolve(SEONGSU_STATION);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(SEONGSU_STATION),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60_000 },
    );
  }).then((v) => (cached = v));
  return asking;
}

/** 내 위치 (거부·실패하면 성수역). 처음엔 기준점으로 그리고, 위치가 오면 바뀐다. */
export function useMyLocation(): { here: LatLng; fallback: boolean } {
  const [here, setHere] = useState<LatLng>(cached ?? SEONGSU_STATION);
  useEffect(() => {
    let alive = true;
    askOnce().then((v) => alive && setHere(v));
    return () => {
      alive = false;
    };
  }, []);
  return { here, fallback: here === SEONGSU_STATION };
}

// ── 주소 검색: Nominatim → (없으면) Photon → (없으면) 단어 순서 바꿔 Nominatim ──
// 사용 정책: 초당 1회 이하 → 입력은 S04 에서 디바운스하고, 서비스마다 요청 사이 간격을 둔다.
export type Place = { label: string; address: string; region: string; name: string | null; lat: number; lng: number };

type NominatimRow = {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: Record<string, string | undefined>;
};

const MIN_GAP_MS = 1100;
const lastAt = { nominatim: 0, photon: 0 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function spaced(service: keyof typeof lastAt) {
  const gap = lastAt[service] + MIN_GAP_MS - Date.now();
  if (gap > 0) await wait(gap);
  lastAt[service] = Date.now();
}

async function nominatim(q: string): Promise<NominatimRow[]> {
  await spaced("nominatim");
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=ko&countrycodes=kr&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("주소 검색이 잠시 안 돼요. 조금 뒤에 다시 해 주세요.");
  return (await res.json()) as NominatimRow[];
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
};

/** 한국 범위 (서경, 남위, 동경, 북위) */
const KR_BBOX = "124.5,33.0,131.9,38.7";

/**
 * Photon (komoot): 띄어쓰기·업종 섞인 검색("성수동 카페", "홍대 카페")을 더 잘 찾는다.
 * lang=default → 이름이 OSM 원래 이름(한국어)으로 온다 (en 은 "Seongsu 2(i)-ga" 처럼 로마자).
 */
async function photon(q: string): Promise<Place[]> {
  await spaced("photon");
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lang=default&bbox=${KR_BBOX}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return [];
  const { features = [] } = (await res.json()) as { features?: PhotonFeature[] };
  return features.filter((f) => f.properties.countrycode === "KR").map(photonToPlace);
}

function photonToPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const city = (p.city ?? p.state ?? "").replace(/특별시|광역시$/, "");
  const street = p.street ?? "";
  const address = [city, p.county, street, p.housenumber].filter(Boolean).join(" ");
  const dong = [p.locality, p.district].find((v) => v && /(동|가|읍|면|리)$/.test(v));
  const region = dong ? cleanDong(dong) : p.district || p.locality || p.county || city;
  const name = p.name && p.name !== street ? p.name.replace(/[,\s]+$/, "") : null;
  const label = [name, address].filter(Boolean).join(", ") || region;
  return { label, address: address || label, region, name, lat, lng };
}

/** "성수동2가" → "성수동", "성수2가1동" → "성수2가1동" */
const cleanDong = (s: string) => s.replace(/(\d+가)$/, "").replace(/(동)\d+가$/, "$1");

function toPlace(r: NominatimRow): Place {
  const a = r.address ?? {};
  const city = a.city ?? a.province ?? a.state ?? "";
  const gu = a.borough ?? a.county ?? a.city_district ?? "";
  const road = a.road ?? "";
  const no = a.house_number ?? "";
  const address = [city.replace(/특별시|광역시$/, ""), gu, road, no].filter(Boolean).join(" ") || r.display_name;
  const dong = [a.quarter, a.suburb, a.neighbourhood, a.village, a.town].find((v) => v && /(동|가|읍|면|리)$/.test(v));
  const region = dong ? cleanDong(dong) : gu || city;
  const name = r.name && r.name !== road ? r.name : null;
  return { label: r.display_name, address, region, name, lat: Number(r.lat), lng: Number(r.lon) };
}

/**
 * 주소·장소 검색 (최대 5개). Nominatim 이 비면 Photon, 그래도 비면 단어 순서를 바꿔 한 번 더:
 * "성수동 카페" → "카페 성수" (Nominatim 은 '동네 + 업종' 순서를 잘 못 찾는다)
 */
export async function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];
  let rows = await nominatim(q);
  if (rows.length) return rows.map(toPlace);
  const fuzzy = await photon(q).catch(() => [] as Place[]);
  if (fuzzy.length) return fuzzy;
  const words = q.split(/\s+/);
  if (words.length > 1) {
    const retry = words
      .reverse()
      .map((w) => (w.length > 2 ? w.replace(/동$/, "") : w))
      .join(" ");
    if (retry !== q) rows = await nominatim(retry);
  }
  return rows.map(toPlace);
}

/** 길찾기 (키 없이 열리는 구글 지도 URL) */
export const directionsUrl = (p: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

/** 카드에 거리("1.2km")를 채운다. 좌표가 없으면 원래 값 그대로 */
export const withDistance = <T extends { distance: string; lat?: number | null; lng?: number | null }>(s: T, here: LatLng): T =>
  hasCoords(s) ? { ...s, distance: formatKm(distanceKm(here, s)) } : s;
