// まる顔の動物イラスト（オリジナル）。size は表示ピクセル
const INK = '#34304A';
const CHEEK = '#F7A3A0';

const faces = {
  lion: (c) => `<circle cx="30" cy="30" r="27" fill="${c.a || '#F5B49B'}"/><circle cx="17" cy="18" r="6" fill="#FCE3C4"/><circle cx="43" cy="18" r="6" fill="#FCE3C4"/><circle cx="30" cy="32" r="18" fill="#FCE3C4"/>${eyes(24, 36, 30)}<path d="M27 36h6l-3 3z" fill="${INK}"/>${cheeks(20, 40, 37)}`,
  elephant: (c) => `<circle cx="13" cy="30" r="12" fill="${c.a || '#B8B2E3'}"/><circle cx="47" cy="30" r="12" fill="${c.a || '#B8B2E3'}"/><circle cx="13" cy="30" r="7" fill="#F7C6C9"/><circle cx="47" cy="30" r="7" fill="#F7C6C9"/><circle cx="30" cy="30" r="16" fill="#CBC6EC"/><path d="M30 40v9a5 5 0 0 0 8 3" stroke="#CBC6EC" stroke-width="7" fill="none" stroke-linecap="round"/>${eyes(24, 36, 28)}${cheeks(20, 40, 35)}`,
  giraffe: () => `<ellipse cx="14" cy="22" rx="7" ry="4" fill="#F2C36B"/><ellipse cx="46" cy="22" rx="7" ry="4" fill="#F2C36B"/><rect x="22" y="6" width="3" height="10" fill="#C98B4A"/><rect x="35" y="6" width="3" height="10" fill="#C98B4A"/><circle cx="23.5" cy="6" r="3" fill="#A86E35"/><circle cx="36.5" cy="6" r="3" fill="#A86E35"/><ellipse cx="30" cy="30" rx="15" ry="17" fill="#F2C36B"/><ellipse cx="30" cy="42" rx="11" ry="8" fill="#FBE7B8"/><circle cx="23" cy="18" r="3" fill="#E3A04F"/><circle cx="38" cy="20" r="2.5" fill="#E3A04F"/>${eyes(24, 36, 29)}${cheeks(19, 41, 35)}`,
  penguin: () => `<ellipse cx="30" cy="32" rx="20" ry="24" fill="#5B5680"/><ellipse cx="30" cy="36" rx="13" ry="17" fill="#FFFFFF"/><circle cx="25" cy="27" r="2.2" fill="#5B5680"/><circle cx="35" cy="27" r="2.2" fill="#5B5680"/><path d="M26 31h8l-4 5z" fill="#F2C36B"/>${cheeks(21, 39, 33)}`,
  bear: () => `<circle cx="15" cy="17" r="7" fill="#FFFFFF" stroke="#EDE4D6"/><circle cx="45" cy="17" r="7" fill="#FFFFFF" stroke="#EDE4D6"/><circle cx="30" cy="32" r="20" fill="#FFFFFF" stroke="#EDE4D6"/><ellipse cx="30" cy="39" rx="9" ry="7" fill="#F4EEE6"/>${eyes(23, 37, 29)}<ellipse cx="30" cy="37" rx="3.5" ry="2.5" fill="${INK}"/>${cheeks(18, 42, 37)}`,
  panda: () => `<circle cx="15" cy="16" r="8" fill="#2B2B33"/><circle cx="45" cy="16" r="8" fill="#2B2B33"/><circle cx="30" cy="32" r="21" fill="#FFFFFF" stroke="#EDE4D6"/><ellipse cx="22" cy="30" rx="5" ry="6.5" fill="#2B2B33" transform="rotate(-20 22 30)"/><ellipse cx="38" cy="30" rx="5" ry="6.5" fill="#2B2B33" transform="rotate(20 38 30)"/><circle cx="22.5" cy="29" r="1.6" fill="#FFFFFF"/><circle cx="37.5" cy="29" r="1.6" fill="#FFFFFF"/><ellipse cx="30" cy="39" rx="3.5" ry="2.5" fill="#2B2B33"/>${cheeks(17, 43, 40)}`,
};

function eyes(x1, x2, y) {
  return `<circle cx="${x1}" cy="${y}" r="2.2" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="2.2" fill="${INK}"/>`;
}
function cheeks(x1, x2, y) {
  return `<circle cx="${x1}" cy="${y}" r="3" fill="${CHEEK}"/><circle cx="${x2}" cy="${y}" r="3" fill="${CHEEK}"/>`;
}

export const ANIMALS = Object.keys(faces);

export function face(kind, size = 40, opts = {}) {
  const f = faces[kind] || faces.lion;
  return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true">${f(opts)}</svg>`;
}

// 文字列から毎回同じ動物・色を選ぶ
export function hashIndex(str, n) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % n;
}

export const PASTELS = ['#F5B49B', '#9ED6C4', '#B8B2E3', '#F2C36B', '#A9CFE8'];
export const STAMP_COLORS = ['#C25A3A', '#2F7A62', '#5A52A0', '#A5701A', '#2F6390'];

// スタンプ用：単色の動物シルエット
export function stampFace(kind, color, size = 40) {
  const bg = '#FFFFFF';
  const shapes = {
    lion: `<circle cx="30" cy="30" r="26" fill="${color}"/><circle cx="30" cy="32" r="16" fill="${bg}"/><circle cx="24" cy="30" r="2.4" fill="${color}"/><circle cx="36" cy="30" r="2.4" fill="${color}"/><path d="M27 36h6l-3 3z" fill="${color}"/>`,
    elephant: `<circle cx="13" cy="30" r="11" fill="${color}"/><circle cx="47" cy="30" r="11" fill="${color}"/><circle cx="30" cy="30" r="15" fill="${color}"/><path d="M30 40v9a5 5 0 0 0 8 3" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="24" cy="28" r="2.4" fill="${bg}"/><circle cx="36" cy="28" r="2.4" fill="${bg}"/>`,
    giraffe: `<rect x="22" y="6" width="3" height="10" fill="${color}"/><rect x="35" y="6" width="3" height="10" fill="${color}"/><ellipse cx="14" cy="22" rx="7" ry="4" fill="${color}"/><ellipse cx="46" cy="22" rx="7" ry="4" fill="${color}"/><ellipse cx="30" cy="30" rx="15" ry="17" fill="${color}"/><circle cx="24" cy="28" r="2.4" fill="${bg}"/><circle cx="36" cy="28" r="2.4" fill="${bg}"/><circle cx="30" cy="20" r="3" fill="${bg}"/>`,
    penguin: `<ellipse cx="30" cy="32" rx="20" ry="24" fill="${color}"/><ellipse cx="30" cy="36" rx="13" ry="17" fill="${bg}"/><circle cx="25" cy="27" r="2.4" fill="${color}"/><circle cx="35" cy="27" r="2.4" fill="${color}"/><path d="M26 31h8l-4 5z" fill="${color}"/>`,
    bear: `<circle cx="15" cy="17" r="7" fill="${color}"/><circle cx="45" cy="17" r="7" fill="${color}"/><circle cx="30" cy="32" r="20" fill="${color}"/><ellipse cx="30" cy="39" rx="9" ry="7" fill="${bg}"/><circle cx="23" cy="29" r="2.4" fill="${bg}"/><circle cx="37" cy="29" r="2.4" fill="${bg}"/><ellipse cx="30" cy="37" rx="3" ry="2" fill="${color}"/>`,
    panda: `<circle cx="15" cy="16" r="8" fill="${color}"/><circle cx="45" cy="16" r="8" fill="${color}"/><circle cx="30" cy="32" r="20" fill="none" stroke="${color}" stroke-width="4"/><ellipse cx="22" cy="30" rx="5" ry="6.5" fill="${color}" transform="rotate(-20 22 30)"/><ellipse cx="38" cy="30" rx="5" ry="6.5" fill="${color}" transform="rotate(20 38 30)"/><ellipse cx="30" cy="39" rx="3.5" ry="2.5" fill="${color}"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true">${shapes[kind] || shapes.lion}</svg>`;
}

// ZOOLOG のロゴまわり：線画のキリンと肉球（オリジナル）
const LINE = '#3A3836';
export function giraffeLine(size = 80, vb = '0 0 100 100') {
  return `<svg width="${size}" height="${size}" viewBox="${vb}" aria-hidden="true" style="display:block"><path d="M40 100V58c0-8-6-12-14-14-8-2-10-10-4-14 6-4 16-2 24 4l12 10c4 3 6 8 6 14v42" fill="#F3D9A0" stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 30l-2-14M44 32l3-14" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="14" r="3.5" fill="#8C6A2F" stroke="${LINE}" stroke-width="2"/><circle cx="47" cy="16" r="3.5" fill="#8C6A2F" stroke="${LINE}" stroke-width="2"/><path d="M50 36q8-6 12 0q-6 4-12 0z" fill="#F3D9A0" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/><circle cx="36" cy="37" r="2" fill="${LINE}"/><path d="M20 42q3 2 6 0" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/><path d="M46 66l8 2-2 8-8-2zM44 84l9 1-1 9-8-1zM56 52l6 3-3 6-5-3z" fill="#8C6A2F" opacity="0.75"/></svg>`;
}
export function paw(size = 40, color = '#8C6A2F') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true" style="display:block"><g fill="${color}"><ellipse cx="20" cy="27" rx="9" ry="7.5"/><circle cx="9" cy="17" r="4"/><circle cx="16" cy="10" r="4"/><circle cx="24" cy="10" r="4"/><circle cx="31" cy="17" r="4"/></g></svg>`;
}
