import { PREF_PATHS } from './map-data.js';

// 天気予報のような配置：本州・四国・九州を大きく、北海道は左上、沖縄は右下の枠に
export function japanMap(visitedPrefs, { width = 340 } = {}) {
  const fill = (name) => (visitedPrefs.has(name) ? '#C25A3A' : '#EDE3D3');
  const paths = (names) => names.map(n => `<path d="${PREF_PATHS[n]}" fill="${fill(n)}"><title>${n}</title></path>`).join('');
  const main = Object.keys(PREF_PATHS).filter(n => n !== '北海道' && n !== '沖縄県');
  const height = Math.round(width * 400 / 340);
  return `<svg class="jpmap" viewBox="0 0 340 400" width="${width}" height="${height}" role="img" aria-label="日本地図。行った都道府県 ${visitedPrefs.size} 個" stroke="#FFFFFF" stroke-linejoin="round">
    <svg x="2" y="44" width="336" height="354" viewBox="97 108 266.5 275.5" stroke-width="0.6">${paths(main)}</svg>
    <rect x="6" y="6" width="124" height="112" rx="14" fill="#FAF6EF" stroke="#E5DACA" stroke-width="1.2"/>
    <svg x="14" y="18" width="108" height="94" viewBox="310 0 127 112" stroke-width="0.8">${paths(['北海道'])}</svg>
    <text x="122" y="112" text-anchor="end" font-size="10" font-weight="700" fill="#6E6981" stroke="none">北海道</text>
    <rect x="244" y="306" width="90" height="88" rx="14" fill="#FAF6EF" stroke="#E5DACA" stroke-width="1.2"/>
    <svg x="252" y="320" width="74" height="68" viewBox="75.5 455 20 22" stroke-width="0.25">${paths(['沖縄県'])}</svg>
    <text x="252" y="320" font-size="10" font-weight="700" fill="#6E6981" stroke="none">沖縄</text>
  </svg>`;
}

export const MAP_CREDIT = '地図: MapSVG（CC BY 4.0）';
