// 正式版与开发展示台共享的静态 SVG。器物轮廓和主刻印在小尺寸下优先可读。
function icon(content) {
  return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
}

function tabooSeal(mark) {
  return icon(`
    <path d="M10 7L33 5L40 11L39 37L32 43L9 40L6 32L7 12Z" fill="#220e11" stroke="#c46c54" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M11 9L31 8L37 13L36 35L30 39L11 37L9 30Z" fill="#6a2628"/>
    <path d="M12 13V11H18M29 11H34V16M11 30V35H16M29 37L34 34V31" stroke="#e58b6e" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M13 18L17 15M32 23L36 20M18 37L21 34" stroke="#994b42" stroke-width="1.2"/>
    <path d="${mark}" stroke="#ffd1a4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `);
}

export const ARTIFACT_ICONS = {
  A01: icon(`
    <path d="M15 29L34 7L43 5L41 14L22 34Z" fill="#733d2b" stroke="#efbd77" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M18 29L35 9L40 7L37 13L21 32Z" fill="#c5864c"/>
    <path d="M25 23L31 16M29 19L32 21M32 15L35 17" stroke="#65242a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M13 31L18 35L10 43L6 39Z" fill="#382620" stroke="#a97545" stroke-width="1.5"/>
    <path d="M9 36L13 39M11 34L15 37" stroke="#e5775b" stroke-width="1.5"/>
    <path d="M11 29L14 26L25 35L22 38Z" fill="#ae7640" stroke="#f2cf83" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M8 42L5 45" stroke="#dc6856" stroke-width="2" stroke-linecap="round"/>
  `),
  A02: icon(`
    <path d="M21 15V10a3 3 0 0 1 6 0v5" stroke="#e1b978" stroke-width="2.1"/>
    <path d="M14 20Q24 12 34 20L36 30L40 35Q24 43 8 35L12 30Z" fill="#78532e" stroke="#d9ad69" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M14 30L17 21Q21 18 25 19L23 32Z" fill="#b0844b"/>
    <path d="M14 29Q24 25 34 29M11 34Q24 30 37 34" stroke="#edc789" stroke-width="1.4"/>
    <path d="M10 36Q24 32 38 36Q24 42 10 36Z" fill="#241e1b"/>
    <path d="M24 37V41" stroke="#e7ab63" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M22 24H26M24 22V27" stroke="#492c25" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M8 23Q5 26 6 30M40 23Q43 26 42 30" stroke="#9bdabc" stroke-width="1.4" stroke-linecap="round"/>
  `),
  A03: icon(`
    <path d="M20 12V9a4 4 0 0 1 8 0v3" stroke="#e1b779" stroke-width="1.8"/>
    <path d="M13 17L23 11H25L35 17L39 19H9Z" fill="#8d603d" stroke="#dbb171" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 19H36L33 33L24 37L15 33Z" fill="#1d4237" stroke="#bc9661" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M14 21L20 23L21 34L16 32ZM28 23L34 21L32 32L27 34Z" fill="#32644b"/>
    <path d="M20 21L21 34M28 21L27 34" stroke="#a78050" stroke-width="1.2"/>
    <path d="M24 21C25 25 28 26 27 30C26 34 21 33 21 30C21 27 23 26 24 21Z" fill="#8ee8bd"/>
    <path d="M24 28Q27 32 24 32Q21 32 24 28Z" fill="#e8f8c9"/>
    <path d="M18 34L24 37L30 34M24 37V43M22 42L24 44L26 42" stroke="#e58168" stroke-width="1.5" stroke-linecap="round"/>
  `),
  A04: icon(`
    <path d="M17 5H31L43 17V31L31 43H17L5 31V17Z" fill="#3b5147" stroke="#c8a16a" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M18 9H30L39 18V30L30 39H18L9 30V18Z" fill="#252f2a" stroke="#8c714a" stroke-width="1.2"/>
    <circle cx="24" cy="24" r="10" fill="#e4c68e" stroke="#d9af70" stroke-width="1.3"/>
    <path d="M24 14a10 10 0 0 1 0 20a5 5 0 0 1 0-10a5 5 0 0 0 0-10Z" fill="#1f322c"/>
    <circle cx="24" cy="19" r="1.5" fill="#263a31"/>
    <circle cx="24" cy="29" r="1.5" fill="#e9d1a1"/>
    <path d="M21 8H27M22 11H26M21 40H27M8 21V27M11 22V26M40 21V27M12 13L15 10M33 38L36 35M12 35L15 38M33 10L36 13" stroke="#d6af71" stroke-width="1.25" stroke-linecap="round"/>
  `),
  A05: icon(`
    <path d="M34 7L17 34L11 43" stroke="#bc9566" stroke-width="3.7" stroke-linecap="round"/>
    <path d="M15 37L12 42" stroke="#743831" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 11L40 15L36 25L31 20L27 17Z" fill="#e0d6bc" stroke="#a9ada1" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M27 18L35 23L31 32L26 27L22 24Z" fill="#cec6af" stroke="#8b948d" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M23 25L30 31L24 39L20 34L17 32Z" fill="#b6b29d" stroke="#869082" stroke-width="1.25" stroke-linejoin="round"/>
    <path d="M34 12L32 18M29 21L27 26M24 29L22 33" stroke="#9e463e" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M8 28Q9 23 15 23Q18 23 18 19M37 34Q41 32 42 28" stroke="#9dd6db" stroke-width="1.4" stroke-linecap="round"/>
  `),
  A06: icon(`
    <path d="M10 39C15 32 21 25 26 23S34 13 38 8L42 6M37 9L43 12M10 38L5 41M9 39L8 44" stroke="#d36953" stroke-width="2.1" stroke-linecap="round"/>
    <g fill="#987044" stroke="#d8b174" stroke-width="1.35">
      <circle cx="12" cy="34" r="5.7"/><circle cx="19" cy="29" r="5.7"/>
      <circle cx="24" cy="22" r="5.7"/><circle cx="30" cy="16" r="5.7"/>
      <circle cx="36" cy="12" r="5.7"/>
    </g>
    <path d="M10 32H14V36H10ZM17 27H21V31H17ZM22 20H26V24H22ZM28 14H32V18H28ZM34 10H38V14H34Z" fill="#29251c"/>
    <path d="M8 32L9 30M15 27L16 25M20 20L21 18M26 14L27 12M32 10L33 8" stroke="#f2cd8a" stroke-width="1.3" stroke-linecap="round"/>
  `),
  T01: tabooSeal('M15 31V19H33V31M13 19L24 14L35 19M21 31V22M27 31V22'),
  T02: tabooSeal('M17 29L31 15L33 20L21 32M15 26L23 34M18 29L14 33'),
  T03: tabooSeal('M16 17H32V34L24 29L16 34ZM20 22H28M24 19V27'),
  T04: tabooSeal('M19 32H29M24 32V28M24 15C25 20 30 21 29 25C28 30 20 29 19 25C18 22 23 20 24 15Z'),
  T05: tabooSeal('M18 15L25 20L18 25M27 19L34 24L27 29M15 31H25M28 33H33'),
  T06: tabooSeal('M14 17L19 21H29L34 17L32 27L24 33L16 27ZM19 26H21M27 26H29'),
  T07: tabooSeal('M24 15L28 19L24 23L20 19ZM16 23L24 26L32 23M24 26V29L18 34M24 29L30 34'),
  T08: tabooSeal('M14 32Q24 24 34 32M20 26V19L24 15L28 19V26M24 20V25'),
};

export function renderArtifactIcon(artifactId) {
  const svg = ARTIFACT_ICONS[artifactId];
  if (!svg) return '';
  return `<div class="artifact-icon-box" aria-hidden="true">${svg}</div>`;
}
