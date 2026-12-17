import { normalizeKey, slugifyBrawler } from './meta-validator.mjs';

const DEFAULT_USER_AGENT = 'BrawlMetaPro-Sources/1.0 (+https://github.com/MarcosTc3/brawlmeta-pro)';
const DEFAULT_TIMEOUT_MS = 12000;

const DEFAULT_SUPERCELL_API_BASE_URL = 'https://bsproxy.royaleapi.dev/v1';
const SUPERCELL_BLOG_ES_URL = 'https://supercell.com/brawlstars/es/blog/';
const SUPERCELL_BLOG_EN_URL = 'https://supercell.com/brawlstars/en/blog/';
const FANDOM_EN_API_URL = 'https://brawlstars.fandom.com/api.php';
const FANDOM_ES_API_URL = 'https://brawlstars.fandom.com/es/api.php';
const BRAWLPLANET_TIER_WIN_URL = 'https://www.brawlplanet.com/tier-list';
const BRAWLPLANET_TIER_PICK_URL = 'https://www.brawlplanet.com/tier-list/pick_rate';

export function resolveSupercellApiBaseUrl(rawUrl) {
  const candidate = String(rawUrl ?? '').trim() || DEFAULT_SUPERCELL_API_BASE_URL;
  const trimmed = candidate.replace(/\/+$/, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${trimmed}/v1`;
    }
    return trimmed;
  } catch {
    return DEFAULT_SUPERCELL_API_BASE_URL;
  }
}

export async function fetchSupercellOfficialBrawlers({
  token = process.env.BRAWL_STARS_API_TOKEN,
  baseUrl = process.env.BRAWL_STARS_API_URL,
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  const cleanToken = String(token ?? '').trim();
  if (!cleanToken) {
    return {
      ok: false,
      optional: true,
      name: 'Supercell API Oficial (/brawlers)',
      brawlers: [],
      error: 'Sin BRAWL_STARS_API_TOKEN configurado',
    };
  }

  const resolvedBase = resolveSupercellApiBaseUrl(baseUrl);
  const endpoint = `${resolvedBase}/brawlers`;
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/json',
        'User-Agent': userAgent,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al consultar ${endpoint}`);
    }
    const payload = await res.json();
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : [];
    return {
      ok: list.length > 0,
      optional: true,
      name: 'Supercell API Oficial (/brawlers)',
      brawlers: list,
      error: list.length === 0 ? 'Respuesta vacía de /brawlers' : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      optional: true,
      name: 'Supercell API Oficial (/brawlers)',
      brawlers: [],
      error: err?.message || String(err),
    };
  }
}

export const BRAWLIFY_EVENTS_URL = 'https://api.brawlapi.com/v1/events';
export const BRAWLIFY_MAP_DETAIL_BASE = 'https://api.brawlapi.com/v1/maps';
export const COMPETITIVE_3V3_MODES = new Set([
  'Gem Grab',
  'Brawl Ball',
  'Hot Zone',
  'Heist',
  'Knockout',
  'Bounty',
]);
export const PRIORITY_RANKED_MAP_NAMES = [
  // Gem Grab
  'Hard Rock Mine',
  'Double Swoosh',
  'Gem Fort',
  'Undermine',
  // Brawl Ball
  'Pinball Dreams',
  'Triple Dribble',
  'Center Stage',
  'Backyard Bowl',
  // Hot Zone
  'Open Business',
  'Dueling Beetles',
  'Ring of Fire',
  'Parallel Plays',
  // Heist
  'Safe Zone',
  'Kaboom Canyon',
  'Hot Potato',
  'Bridge Too Far',
  // Knockout
  "Belle's Rock",
  'Out in the Open',
  'Goldarm Gulch',
  'Flaring Phoenix',
  // Bounty
  'Shooting Star',
  'Hideout',
  'Layer Cake',
  'Canal Grande',
];

export const PRO_YOUTUBE_CHANNELS = [
  { name: 'SpenLC', id: 'UCsuS8BRN4y6_QoBvAqTtSSg', lang: 'en' },
  { name: 'KairosTime Gaming', id: 'UCmG2EhfOwSjpPMX4LjGY__A', lang: 'en' },
  { name: 'BobbyBS', id: 'UCcvJdy945lh9KNQnW2yr_0A', lang: 'en' },
  { name: 'Drage', id: 'UCZvqpV0fH6vEx-ayuOwO4xg', lang: 'en' },
  { name: 'CryingMan', id: 'UCGShu88Lh2ZAtXX0qbV9fXA', lang: 'en' },
  { name: 'Bedlam', id: 'UC4GJG53Ai20_sY-gKmVBYzA', lang: 'en' },
  { name: 'Ash Brawl Stars', id: 'UC874WmmCVtIwTG4gQbWHKUQ', lang: 'en' },
  { name: 'SecondBestBS', id: 'UCVPAzfmq2RowPrvIsAoHilQ', lang: 'en' },
  { name: 'iKaoss (ES)', id: 'UC8DChJqiao86wFT86qj9NtA', lang: 'es' },
  { name: 'Trebor (ES)', id: 'UCEADM4qdLN_qyE5SFlIZPCA', lang: 'es' },
];

export async function fetchWithTimeout(
  url,
  { userAgent = DEFAULT_USER_AGENT, accept = '', timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const headers = {
    'User-Agent': userAgent,
  };
  if (accept) {
    headers.Accept = accept;
  }

  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${url}`);
  }
  return res;
}

export function decodeHtmlEntities(str) {
  if (typeof str !== 'string' || !str) return '';

  const named = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&ndash;': '–',
    '&mdash;': '—',
    '&hellip;': '...',
    '&bull;': '•',
  };

  return str
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39|apos|ndash|mdash|hellip|bull);/g, (m) => named[m] ?? m)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

export function stripWikiHtml(html) {
  if (typeof html !== 'string' || !html) return '';

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<span[^>]*class="[^"]*mw-editsection[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<sup[^>]*class="[^"]*reference[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote|section)>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, '');

  const decoded = decodeHtmlEntities(cleaned);

  return decoded
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t\r]+/g, ' ')
        .replace(/\s*\|\s*$/, '')
        .replace(/^\|\s*/, '')
        .trim()
    )
    .filter((line, idx, arr) => {
      if (line === '') {
        return idx > 0 && arr[idx - 1] !== '';
      }
      return true;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractContentfulText(node) {
  if (!node || typeof node !== 'object') return '';

  if (node.nodeType === 'text') {
    return typeof node.value === 'string' ? node.value : '';
  }

  const childrenText = Array.isArray(node.content)
    ? node.content.map((child) => extractContentfulText(child)).join('')
    : '';

  switch (node.nodeType) {
    case 'list-item': {
      const singleLine = childrenText.replace(/\s+/g, ' ').trim();
      return singleLine ? `- ${singleLine}\n` : '';
    }
    case 'paragraph':
    case 'blockquote':
    case 'heading-1':
    case 'heading-2':
    case 'heading-3':
    case 'heading-4':
    case 'heading-5':
    case 'heading-6': {
      const trimmed = childrenText.trim();
      return trimmed ? `${trimmed}\n` : '';
    }
    case 'unordered-list':
    case 'ordered-list':
    case 'document':
      return childrenText
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    default:
      return childrenText;
  }
}

export function truncateClean(text, maxChars) {
  const value = String(text ?? '').trim();
  if (!value || !Number.isFinite(maxChars) || maxChars <= 0) return '';
  if (value.length <= maxChars) return value;

  const suffix = '\n[...recortado]';
  const budget = Math.max(0, maxChars - suffix.length);
  if (budget <= 20) {
    return value.slice(0, maxChars);
  }

  const slice = value.slice(0, budget);
  const minPivot = Math.floor(budget * 0.55);
  const lastNewline = slice.lastIndexOf('\n');
  const lastSpace = slice.lastIndexOf(' ');

  let cut = budget;
  if (lastNewline >= minPivot) {
    cut = lastNewline;
  } else if (lastSpace >= minPivot) {
    cut = lastSpace;
  }

  return `${slice.slice(0, cut).trimEnd()}${suffix}`;
}

function extractNextDataJson(html) {
  if (typeof html !== 'string') return null;
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (!match?.[1]) return null;
  return JSON.parse(match[1]);
}

function resolveSupercellArticleUrl(linkUrl) {
  if (typeof linkUrl !== 'string' || !linkUrl.trim()) return null;
  const raw = linkUrl.trim();
  if (/^https?:\/\//i.test(raw)) {
    return new URL(raw).toString();
  }
  if (raw.startsWith('/brawlstars/')) {
    return new URL(raw, 'https://supercell.com').toString();
  }
  if (raw.startsWith('/')) {
    return new URL(`/brawlstars${raw}`, 'https://supercell.com').toString();
  }
  return new URL(`/brawlstars/es/blog/${raw}`, 'https://supercell.com').toString();
}

export async function fetchSupercellOfficialNews({ userAgent = DEFAULT_USER_AGENT } = {}) {
  const candidates = [
    { locale: 'es', url: SUPERCELL_BLOG_ES_URL },
    { locale: 'en', url: SUPERCELL_BLOG_EN_URL },
  ];

  let lastError = 'Sin respuesta del blog oficial de Supercell.';

  for (const candidate of candidates) {
    try {
      const res = await fetchWithTimeout(candidate.url, {
        userAgent,
        accept: 'text/html,application/xhtml+xml',
      });
      const html = await res.text();
      const nextData = extractNextDataJson(html);
      const articles = nextData?.props?.pageProps?.articles;
      if (!Array.isArray(articles) || articles.length === 0) {
        throw new Error('__NEXT_DATA__ sin lista de artículos.');
      }

      const articlesSummary = articles.slice(0, 6).map((a) => ({
        title: String(a?.title ?? '').trim(),
        category: String(a?.categoryName ?? a?.category ?? '').trim(),
        publishDate: String(a?.publishDate ?? '').trim().slice(0, 10),
        url: resolveSupercellArticleUrl(a?.linkUrl),
      }));

      const patchPattern =
        /(release-notes|game-updates|notas|actualizaci|equilibrio|mantenimiento|balance|patch|update)/i;
      const matching = articlesSummary.filter(
        (a) => a.url && patchPattern.test(`${a.url} ${a.title} ${a.category}`)
      );
      const picked = (matching.length > 0 ? matching : articlesSummary.filter((a) => a.url)).slice(0, 2);

      const patchArticles = [];
      for (const art of picked) {
        try {
          const artRes = await fetchWithTimeout(art.url, {
            userAgent,
            accept: 'text/html,application/xhtml+xml',
          });
          const artHtml = await artRes.text();
          const artData = extractNextDataJson(artHtml);
          const pageProps = artData?.props?.pageProps ?? {};
          const bodyCollection = Array.isArray(pageProps.bodyCollection)
            ? pageProps.bodyCollection
            : Array.isArray(pageProps.article?.bodyCollection)
              ? pageProps.article.bodyCollection
              : [];

          const noisePattern =
            /(temporadas y aspectos|seasons?\s*(?:&|and)\s*skins|correcci[oó]n de errores|bug fixes|mejoras permanentes|quality of life|esports|creadores|lo b[aá]sico)/i;
          const relevantPattern =
            /(mantenimiento|maintenance|equilibrio|balance|nuevos?\s+brawlers?|new\s+brawlers?|hipercargas?|hypercharges?|buffies|rework|ajustes?|cambios?|notas|release)/i;

          const extractedBlocks = bodyCollection
            .filter((b) => b?.__typename === 'TextBlock' && b?.text?.json)
            .map((b) => ({
              title: String(b?.title ?? '').trim(),
              text: extractContentfulText(b.text.json),
            }))
            .filter((b) => b.text.length > 0 && !noisePattern.test(b.title));

          const preferredBlocks = extractedBlocks.filter((b) => relevantPattern.test(b.title));
          const blocks = preferredBlocks.length > 0 ? preferredBlocks : extractedBlocks.slice(0, 3);

          patchArticles.push({
            title: art.title,
            publishDate: art.publishDate,
            url: art.url,
            blocks,
          });
        } catch (artErr) {
          patchArticles.push({
            title: art.title,
            publishDate: art.publishDate,
            url: art.url,
            blocks: [],
            error: artErr?.message || String(artErr),
          });
        }
      }

      return {
        ok: true,
        name: `Supercell Blog Oficial (${candidate.locale.toUpperCase()})`,
        locale: candidate.locale,
        url: candidate.url,
        articlesSummary,
        patchArticles,
      };
    } catch (err) {
      lastError = err?.message || String(err);
    }
  }

  return {
    ok: false,
    name: 'Supercell Blog Oficial',
    locale: null,
    url: SUPERCELL_BLOG_ES_URL,
    articlesSummary: [],
    patchArticles: [],
    error: lastError,
  };
}

async function fetchMediaWikiJson(apiBaseUrl, params, userAgent) {
  const qs = new URLSearchParams({ format: 'json', ...params });
  const url = `${apiBaseUrl}?${qs.toString()}`;
  const res = await fetchWithTimeout(url, {
    userAgent,
    accept: 'application/json',
  });
  const data = await res.json();
  if (data?.error) {
    throw new Error(data.error.info || data.error.code || `Error MediaWiki en ${params.page}`);
  }
  return data;
}

export async function fetchFandomWikiVersionHistory({
  userAgent = DEFAULT_USER_AGENT,
  year = new Date().getUTCFullYear(),
} = {}) {
  const pagesToTry = [`Version_History/${year}`, `Version_History/${year - 1}`, 'Version_History'];

  let lastError = 'Sin páginas de historial disponibles en Wiki EN.';

  for (const page of pagesToTry) {
    try {
      const tocData = await fetchMediaWikiJson(
        FANDOM_EN_API_URL,
        { action: 'parse', page, prop: 'sections' },
        userAgent
      );
      const rawSections = tocData?.parse?.sections;
      if (!Array.isArray(rawSections) || rawSections.length === 0) {
        continue;
      }

      const l1Indexes = [];
      for (let i = 0; i < rawSections.length; i += 1) {
        if (Number(rawSections[i]?.toclevel) === 1) {
          l1Indexes.push(i);
        }
      }

      const selectedSections = [];
      const seenIndices = new Set();

      const addSection = (s) => {
        if (!s?.index || seenIndices.has(String(s.index))) return;
        seenIndices.add(String(s.index));
        selectedSections.push({
          index: String(s.index),
          heading: stripWikiHtml(String(s.line ?? '')),
        });
      };

      const firstL1Pos = l1Indexes[0] ?? 0;
      const firstL1 = rawSections[firstL1Pos];
      if (firstL1 && /maintenance|balance|hotfix/i.test(String(firstL1.line ?? ''))) {
        addSection(firstL1);
      }

      let releasePos = rawSections.findIndex(
        (s) => Number(s?.toclevel) === 1 && /release notes/i.test(String(s?.line ?? ''))
      );
      if (releasePos === -1 && l1Indexes.length > 0) {
        releasePos = l1Indexes.find((pos) => pos !== firstL1Pos) ?? l1Indexes[0];
      }

      if (releasePos !== -1) {
        const nextL1Pos = l1Indexes.find((pos) => pos > releasePos) ?? rawSections.length;
        const subPattern =
          /(balance|new brawler|hypercharge|buffie|maintenance|rework|gadgets?|star powers?)/i;
        let skipUntilTocLevel = null;

        for (let i = releasePos + 1; i < nextL1Pos && selectedSections.length < 6; i += 1) {
          const s = rawSections[i];
          const tocLevel = Number(s?.toclevel ?? 99);
          if (skipUntilTocLevel !== null) {
            if (tocLevel > skipUntilTocLevel) {
              continue;
            }
            skipUntilTocLevel = null;
          }

          const lineText = stripWikiHtml(String(s?.line ?? ''));
          if (subPattern.test(lineText)) {
            addSection(s);
            skipUntilTocLevel = tocLevel;
          }
        }

        if (selectedSections.length === 0 && rawSections[releasePos]) {
          addSection(rawSections[releasePos]);
        }
      }

      const fetchedSections = [];
      for (const sec of selectedSections.slice(0, 6)) {
        try {
          const secData = await fetchMediaWikiJson(
            FANDOM_EN_API_URL,
            { action: 'parse', page, section: sec.index, prop: 'text' },
            userAgent
          );
          const htmlText = secData?.parse?.text?.['*'] ?? '';
          const plain = stripWikiHtml(htmlText);
          if (plain) {
            fetchedSections.push({ heading: sec.heading, text: plain });
          }
        } catch {
          // Omitir sección individual que falle y continuar con las demás
        }
      }

      return {
        ok: true,
        name: 'Brawl Stars Wiki (EN)',
        page,
        url: `https://brawlstars.fandom.com/wiki/${page}`,
        topHeadings: l1Indexes.slice(0, 6).map((pos) => stripWikiHtml(String(rawSections[pos]?.line ?? ''))),
        sections: fetchedSections,
      };
    } catch (err) {
      lastError = err?.message || String(err);
    }
  }

  return {
    ok: false,
    name: 'Brawl Stars Wiki (EN)',
    page: null,
    url: 'https://brawlstars.fandom.com/wiki/Version_History',
    topHeadings: [],
    sections: [],
    error: lastError,
  };
}

export async function fetchFandomWikiBuffiesRoster({
  userAgent = DEFAULT_USER_AGENT,
  ctx = null,
  currentMeta = {},
} = {}) {
  try {
    const tocData = await fetchMediaWikiJson(
      FANDOM_EN_API_URL,
      { action: 'parse', page: 'Buffies', prop: 'sections' },
      userAgent
    );
    const sections = Array.isArray(tocData?.parse?.sections) ? tocData.parse.sections : [];
    const listSection = sections.find((s) => /list of buffies/i.test(String(s?.line ?? '')));
    const sectionIndex = listSection?.index ? String(listSection.index) : '2';

    const linksData = await fetchMediaWikiJson(
      FANDOM_EN_API_URL,
      { action: 'parse', page: 'Buffies', section: sectionIndex, prop: 'links' },
      userAgent
    );
    const links = Array.isArray(linksData?.parse?.links) ? linksData.parse.links : [];

    const rosterSet = new Set();
    for (const link of links) {
      if (!link || link.ns !== 0 || link.exists === undefined) continue;
      const title = String(link['*'] ?? '').trim();
      if (!title) continue;
      const matched = ctx?.brawlerNameByNorm?.get(normalizeKey(title));
      if (matched) {
        rosterSet.add(matched);
      }
    }

    const buffiesRoster = [...rosterSet].sort((a, b) => a.localeCompare(b));
    const newlyBuffiedInWiki = [];

    for (const name of buffiesRoster) {
      const slug = slugifyBrawler(name);
      if (currentMeta?.[slug] && currentMeta[slug].hasBuffies !== true) {
        newlyBuffiedInWiki.push({ name, slug });
      }
    }

    return {
      ok: true,
      name: 'Brawl Stars Wiki (Buffies)',
      url: 'https://brawlstars.fandom.com/wiki/Buffies',
      buffiesRoster,
      newlyBuffiedInWiki,
    };
  } catch (err) {
    return {
      ok: false,
      name: 'Brawl Stars Wiki (Buffies)',
      url: 'https://brawlstars.fandom.com/wiki/Buffies',
      buffiesRoster: [],
      newlyBuffiedInWiki: [],
      error: err?.message || String(err),
    };
  }
}

export async function fetchFandomEsRecentHistory({
  userAgent = DEFAULT_USER_AGENT,
  year = new Date().getUTCFullYear(),
} = {}) {
  const pagesToTry = [
    `Historial_de_versiones_del_juego/${year}`,
    `Historial_de_versiones_del_juego/${year - 1}`,
  ];

  let lastError = 'Sin páginas de historial disponibles en Wiki ES.';

  for (const page of pagesToTry) {
    try {
      const tocData = await fetchMediaWikiJson(
        FANDOM_ES_API_URL,
        { action: 'parse', page, prop: 'sections' },
        userAgent
      );
      const rawSections = tocData?.parse?.sections;
      if (!Array.isArray(rawSections) || rawSections.length === 0) {
        continue;
      }

      const l2Sections = rawSections.filter((s) => Number(s?.toclevel) === 2);
      const candidates = l2Sections.length > 0 ? l2Sections : rawSections.filter((s) => Number(s?.toclevel) >= 2);
      const prioritized = candidates.filter((s) =>
        /mantenimiento|equilibrio|balance|notas de actualizaci/i.test(String(s?.line ?? ''))
      );
      const picked = (prioritized.length > 0 ? prioritized : candidates).slice(0, 2);

      const sections = [];
      for (const sec of picked) {
        try {
          const secData = await fetchMediaWikiJson(
            FANDOM_ES_API_URL,
            { action: 'parse', page, section: String(sec.index), prop: 'text' },
            userAgent
          );
          const plain = stripWikiHtml(secData?.parse?.text?.['*'] ?? '');
          if (plain) {
            sections.push({
              heading: stripWikiHtml(String(sec.line ?? '')),
              text: plain,
            });
          }
        } catch {
          // Continuar si una subsección falla
        }
      }

      return {
        ok: true,
        name: 'Brawl Stars Wiki (ES)',
        page,
        url: `https://brawlstars.fandom.com/es/wiki/${encodeURI(page)}`,
        sections,
      };
    } catch (err) {
      lastError = err?.message || String(err);
    }
  }

  return {
    ok: false,
    name: 'Brawl Stars Wiki (ES)',
    page: null,
    url: 'https://brawlstars.fandom.com/es/wiki/Historial_de_versiones_del_juego',
    sections: [],
    error: lastError,
  };
}

export async function fetchSpanishWikiBrawlerSnippet(
  brawlerName,
  userAgent = DEFAULT_USER_AGENT
) {
  if (!brawlerName) return null;
  try {
    const data = await fetchMediaWikiJson(
      FANDOM_ES_API_URL,
      { action: 'parse', page: brawlerName, prop: 'text', redirects: '1' },
      userAgent
    );
    const plain = stripWikiHtml(data?.parse?.text?.['*'] ?? '');
    if (!plain) return null;

    const markers = ['Gadgets', 'Habilidades estelares', 'Hipercarga', 'Buffies'];
    const snippets = [];
    for (const marker of markers) {
      const idx = plain.toLowerCase().indexOf(marker.toLowerCase());
      if (idx !== -1) {
        snippets.push(plain.slice(idx, idx + 420).trim());
      }
    }

    const combined = snippets.length > 0 ? snippets.join('\n\n') : plain;
    return truncateClean(combined, 1400);
  } catch {
    return null;
  }
}

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

export function aggregateBrawlifyMapStats(mapDetails = [], ctx = null) {
  const acc = new Map();
  let mapsWithStats = 0;

  for (const mapObj of mapDetails) {
    const stats = Array.isArray(mapObj?.stats) ? mapObj.stats : [];
    if (stats.length === 0) continue;
    mapsWithStats += 1;

    const modeName = String(mapObj?.gameMode?.name ?? mapObj?.mode ?? '').trim();
    const seenSlugsInMap = new Set();

    for (const st of stats) {
      if (!st || typeof st !== 'object') continue;
      let resolvedBrawler = null;

      if (st.brawler !== undefined && st.brawler !== null) {
        const numericId = Number(st.brawler);
        if (Number.isFinite(numericId) && ctx?.brawlerById?.has(numericId)) {
          resolvedBrawler = ctx.brawlerById.get(numericId);
        } else if (typeof st.brawler === 'string') {
          const directSlug = slugifyBrawler(st.brawler);
          resolvedBrawler =
            ctx?.brawlerBySlug?.get(directSlug) ??
            ctx?.brawlerBySlug?.get(slugifyBrawler(ctx?.brawlerNameByNorm?.get(normalizeKey(st.brawler)) ?? ''));
        }
      }

      if (!resolvedBrawler && typeof st.name === 'string') {
        const canonicalName = ctx?.brawlerNameByNorm?.get(normalizeKey(st.name));
        resolvedBrawler = ctx?.brawlerBySlug?.get(slugifyBrawler(canonicalName ?? st.name));
      }

      if (!resolvedBrawler?.name) continue;
      const slug = slugifyBrawler(resolvedBrawler.name);
      if (seenSlugsInMap.has(slug)) continue;

      const winRate = Number(st.winRate);
      const useRate = Number(st.useRate);
      if (!Number.isFinite(winRate) || !Number.isFinite(useRate) || winRate < 0 || useRate < 0) {
        continue;
      }

      seenSlugsInMap.add(slug);
      let entry = acc.get(slug);
      if (!entry) {
        entry = {
          id: Number.isFinite(Number(resolvedBrawler.id)) ? Number(resolvedBrawler.id) : undefined,
          name: resolvedBrawler.name,
          winSum: 0,
          useSum: 0,
          mapsCount: 0,
          modes: new Set(),
        };
        acc.set(slug, entry);
      }

      entry.winSum += winRate;
      entry.useSum += useRate;
      entry.mapsCount += 1;
      if (modeName) entry.modes.add(modeName);
    }
  }

  const brawlers = {};
  const sortedSlugs = [...acc.keys()].sort();
  for (const slug of sortedSlugs) {
    const item = acc.get(slug);
    brawlers[slug] = {
      ...(item.id !== undefined ? { id: item.id } : {}),
      name: item.name,
      winRate: round2(item.winSum / item.mapsCount),
      useRate: round2(item.useSum / item.mapsCount),
      mapsCount: item.mapsCount,
      modes: [...item.modes],
    };
  }

  return { mapsWithStats, brawlers };
}

export function computeMetaStatsDiff(previousSnapshot, currentSnapshot) {
  const prevBrawlers = previousSnapshot?.brawlers ?? {};
  const currBrawlers = currentSnapshot?.brawlers ?? {};
  const prevKeys = Object.keys(prevBrawlers);
  const currKeys = Object.keys(currBrawlers);

  const hasBaseline = prevKeys.length > 0 && currKeys.length > 0;
  const activeMap = currKeys.length > 0 ? currBrawlers : prevBrawlers;

  const activeEntries = Object.entries(activeMap).map(([slug, st]) => ({
    slug,
    ...st,
  }));

  const topUseRate = [...activeEntries]
    .sort((a, b) => b.useRate - a.useRate)
    .slice(0, 8);
  const topWinRate = [...activeEntries]
    .sort((a, b) => b.winRate - a.winRate)
    .slice(0, 8);

  if (!hasBaseline) {
    return {
      hasBaseline: false,
      risers: [],
      fallers: [],
      topUseRate,
      topWinRate,
    };
  }

  const deltas = [];
  for (const [slug, curr] of Object.entries(currBrawlers)) {
    const prev = prevBrawlers[slug];
    if (!prev) {
      if (curr.useRate >= 1.2 || curr.winRate >= 55) {
        deltas.push({
          slug,
          name: curr.name,
          winRate: curr.winRate,
          useRate: curr.useRate,
          winRateDelta: 0,
          useRateDelta: curr.useRate,
          score: round2(curr.useRate * 2),
          mapsCount: curr.mapsCount,
          isNewInStats: true,
        });
      }
      continue;
    }

    const winRateDelta = round2(curr.winRate - prev.winRate);
    const useRateDelta = round2(curr.useRate - prev.useRate);
    const score = round2(useRateDelta * 2 + winRateDelta * 0.5);

    deltas.push({
      slug,
      name: curr.name,
      winRate: curr.winRate,
      useRate: curr.useRate,
      prevWinRate: prev.winRate,
      prevUseRate: prev.useRate,
      winRateDelta,
      useRateDelta,
      score,
      mapsCount: curr.mapsCount,
    });
  }

  const risers = deltas
    .filter((d) => d.useRateDelta >= 0.35 || d.winRateDelta >= 1.5 || d.isNewInStats)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const fallers = deltas
    .filter((d) => !d.isNewInStats && (d.useRateDelta <= -0.35 || d.winRateDelta <= -1.5))
    .sort((a, b) => a.score - b.score)
    .slice(0, 10);

  return {
    hasBaseline: true,
    risers,
    fallers,
    topUseRate,
    topWinRate,
  };
}

export async function fetchBrawlifyMetaStats({
  ctx = null,
  previousSnapshot = null,
  todayIso = new Date().toISOString(),
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  try {
    let eventMaps = [];
    try {
      const evRes = await fetchWithTimeout(BRAWLIFY_EVENTS_URL, {
        userAgent,
        accept: 'application/json',
        timeoutMs: 10000,
      });
      const evData = await evRes.json();
      const slots = [
        ...(Array.isArray(evData?.active) ? evData.active : []),
        ...(Array.isArray(evData?.upcoming) ? evData.upcoming : []),
      ];
      eventMaps = slots
        .map((s) => s?.map)
        .filter((m) => m && m.id && COMPETITIVE_3V3_MODES.has(m.gameMode?.name));
    } catch {
      eventMaps = [];
    }

    const allEnabledCompMaps = (Array.isArray(ctx?.maps) ? ctx.maps : []).filter(
      (m) => m && !m.disabled && m.id && COMPETITIVE_3V3_MODES.has(m.gameMode?.name)
    );
    const priorityIndex = new Map(
      PRIORITY_RANKED_MAP_NAMES.map((name, idx) => [normalizeKey(name), idx])
    );

    const selectedMaps = [];
    const selectedIds = new Set();

    const addMapCandidate = (m) => {
      if (!m?.id || selectedIds.has(m.id)) return false;
      selectedIds.add(m.id);
      selectedMaps.push(m);
      return true;
    };

    for (const m of eventMaps) {
      if (selectedMaps.length >= 24) break;
      addMapCandidate(m);
    }

    for (const mode of COMPETITIVE_3V3_MODES) {
      const modeCandidates = allEnabledCompMaps
        .filter((m) => m.gameMode?.name === mode)
        .sort((a, b) => {
          const pa = priorityIndex.get(normalizeKey(a.name)) ?? 9999;
          const pb = priorityIndex.get(normalizeKey(b.name)) ?? 9999;
          if (pa !== pb) return pa - pb;
          return (b.lastActive ?? 0) - (a.lastActive ?? 0);
        });

      let modeCount = selectedMaps.filter((m) => m.gameMode?.name === mode).length;
      for (const m of modeCandidates) {
        if (modeCount >= 4 || selectedMaps.length >= 24) break;
        if (addMapCandidate(m)) {
          modeCount += 1;
        }
      }
    }

    const mapDetails = [];
    let fetchedCount = 0;
    const concurrency = 6;
    for (let i = 0; i < selectedMaps.length; i += concurrency) {
      const chunk = selectedMaps.slice(i, i + concurrency);
      const resList = await Promise.all(
        chunk.map(async (m) => {
          try {
            const res = await fetchWithTimeout(`${BRAWLIFY_MAP_DETAIL_BASE}/${m.id}`, {
              userAgent,
              accept: 'application/json',
              timeoutMs: 10000,
            });
            fetchedCount += 1;
            return await res.json();
          } catch {
            return null;
          }
        })
      );
      for (const detail of resList) {
        if (detail) mapDetails.push(detail);
      }
    }

    const { mapsWithStats, brawlers } = aggregateBrawlifyMapStats(mapDetails, ctx);
    const hasLiveStats = mapsWithStats > 0 && Object.keys(brawlers).length > 0;

    const snapshotToSave = hasLiveStats
      ? {
          lastCheckedAt: todayIso,
          updatedAt: todayIso,
          sourceStatus: 'ok',
          mapsSampled: selectedMaps.length,
          mapsWithStats,
          brawlers,
        }
      : {
          lastCheckedAt: todayIso,
          updatedAt: previousSnapshot?.updatedAt ?? null,
          sourceStatus: fetchedCount > 0 ? 'empty_upstream' : 'fetch_failed',
          mapsSampled: selectedMaps.length,
          mapsWithStats: 0,
          brawlers: previousSnapshot?.brawlers ?? {},
        };

    const diff = hasLiveStats
      ? computeMetaStatsDiff(previousSnapshot, snapshotToSave)
      : {
          hasBaseline: false,
          risers: [],
          fallers: [],
          topUseRate: [],
          topWinRate: [],
        };

    return {
      ok: fetchedCount > 0,
      hasLiveStats,
      name: 'Brawlify Stats 3v3',
      eventMapsCount: eventMaps.length,
      mapsSampled: selectedMaps.length,
      fetchedCount,
      mapsWithStats,
      diff,
      snapshotToSave,
    };
  } catch (err) {
    return {
      ok: false,
      hasLiveStats: false,
      name: 'Brawlify Stats 3v3',
      eventMapsCount: 0,
      mapsSampled: 0,
      fetchedCount: 0,
      mapsWithStats: 0,
      diff: {
        hasBaseline: false,
        risers: [],
        fallers: [],
        topUseRate: [],
        topWinRate: [],
      },
      snapshotToSave: {
        lastCheckedAt: todayIso,
        updatedAt: previousSnapshot?.updatedAt ?? null,
        sourceStatus: 'error',
        mapsSampled: 0,
        mapsWithStats: 0,
        brawlers: previousSnapshot?.brawlers ?? {},
      },
      error: err?.message || String(err),
    };
  }
}

export function parseBrawlPlanetTierPayload(html) {
  if (typeof html !== 'string' || !html) return [];

  const extractBalancedTiersJson = (text) => {
    const startIdx = text.indexOf('{"tiers":[');
    if (startIdx === -1) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < text.length; i += 1) {
      const ch = text[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          return JSON.parse(text.slice(startIdx, i + 1));
        }
      }
    }
    return null;
  };

  let parsed = null;
  const pushMatches = html.matchAll(/self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g);
  for (const m of pushMatches) {
    try {
      const decodedChunk = JSON.parse(`"${m[1]}"`);
      if (decodedChunk.includes('{"tiers":[')) {
        const candidate = extractBalancedTiersJson(decodedChunk);
        if (Array.isArray(candidate?.tiers)) {
          parsed = candidate;
          break;
        }
      }
    } catch {
      // Continuar con el siguiente fragmento
    }
  }

  if (!parsed) {
    try {
      const direct = extractBalancedTiersJson(html);
      if (Array.isArray(direct?.tiers)) {
        parsed = direct;
      }
    } catch {
      // Sin payload JSON legible
    }
  }

  if (!parsed?.tiers) return [];

  const rows = [];
  for (const tierGroup of parsed.tiers) {
    const tierLetter = String(tierGroup?.tier ?? '').trim().toUpperCase();
    const brawlers = Array.isArray(tierGroup?.brawlers) ? tierGroup.brawlers : [];
    const values =
      tierGroup?.values && typeof tierGroup.values === 'object' ? tierGroup.values : {};

    for (const b of brawlers) {
      const rawKey = String(b?.name ?? '').trim();
      const displayName = String(b?.displayName ?? rawKey).trim();
      const metricValue = Number(values[rawKey] ?? values[displayName]);
      if (!displayName || !Number.isFinite(metricValue)) continue;
      rows.push({
        rawName: rawKey,
        displayName,
        brawlPlanetSlug: String(b?.slug ?? '').trim(),
        className: String(b?.className ?? '').trim(),
        tier: tierLetter,
        value: round2(metricValue),
      });
    }
  }

  return rows;
}

export async function fetchBrawlPlanetMetaStats({
  ctx = null,
  previousSnapshot = null,
  todayIso = new Date().toISOString(),
  userAgent = 'Mozilla/5.0 (compatible; BrawlMetaPro/2.0)',
} = {}) {
  try {
    const [winRes, pickRes] = await Promise.all([
      fetchWithTimeout(BRAWLPLANET_TIER_WIN_URL, {
        userAgent,
        accept: 'text/html,application/xhtml+xml',
        timeoutMs: 12000,
      }),
      fetchWithTimeout(BRAWLPLANET_TIER_PICK_URL, {
        userAgent,
        accept: 'text/html,application/xhtml+xml',
        timeoutMs: 12000,
      }),
    ]);

    const [winHtml, pickHtml] = await Promise.all([winRes.text(), pickRes.text()]);
    const winRows = parseBrawlPlanetTierPayload(winHtml);
    const pickRows = parseBrawlPlanetTierPayload(pickHtml);

    if (winRows.length < 30 && pickRows.length < 30) {
      throw new Error(`Datos insuficientes en BrawlPlanet (win=${winRows.length}, pick=${pickRows.length})`);
    }

    const combined = new Map();
    const resolveCanonical = (row) => {
      const byCtxNorm =
        ctx?.brawlerNameByNorm?.get(normalizeKey(row.displayName)) ??
        ctx?.brawlerNameByNorm?.get(normalizeKey(row.rawName));
      const canonicalName = byCtxNorm || row.displayName;
      const slug = slugifyBrawler(canonicalName);
      const apiMatch = ctx?.brawlerBySlug?.get(slug);
      return {
        slug,
        name: apiMatch?.name ?? canonicalName,
        id: Number.isFinite(Number(apiMatch?.id)) ? Number(apiMatch.id) : undefined,
      };
    };

    for (const r of winRows) {
      if (r.value < 0 || r.value > 100) continue;
      const resolved = resolveCanonical(r);
      if (!resolved.slug) continue;
      combined.set(resolved.slug, {
        ...(resolved.id !== undefined ? { id: resolved.id } : {}),
        name: resolved.name,
        winRate: round2(r.value),
        useRate: 0,
        mapsCount: 1,
        modes: ['Global'],
      });
    }

    for (const r of pickRows) {
      if (r.value < 0 || r.value > 100) continue;
      const resolved = resolveCanonical(r);
      if (!resolved.slug) continue;
      const existing = combined.get(resolved.slug);
      if (existing) {
        existing.useRate = round2(r.value);
      } else {
        combined.set(resolved.slug, {
          ...(resolved.id !== undefined ? { id: resolved.id } : {}),
          name: resolved.name,
          winRate: 50,
          useRate: round2(r.value),
          mapsCount: 1,
          modes: ['Global'],
        });
      }
    }

    const brawlers = {};
    for (const slug of [...combined.keys()].sort()) {
      brawlers[slug] = combined.get(slug);
    }

    const brawlerCount = Object.keys(brawlers).length;
    const hasLiveStats = brawlerCount >= 30;
    const snapshotToSave = hasLiveStats
      ? {
          lastCheckedAt: todayIso,
          updatedAt: todayIso,
          sourceStatus: 'ok_brawlplanet',
          mapsSampled: 1,
          mapsWithStats: 1,
          brawlers,
        }
      : {
          lastCheckedAt: todayIso,
          updatedAt: previousSnapshot?.updatedAt ?? null,
          sourceStatus: 'empty_brawlplanet',
          mapsSampled: 0,
          mapsWithStats: 0,
          brawlers: previousSnapshot?.brawlers ?? {},
        };

    const diff = hasLiveStats
      ? computeMetaStatsDiff(previousSnapshot, snapshotToSave)
      : {
          hasBaseline: false,
          risers: [],
          fallers: [],
          topUseRate: [],
          topWinRate: [],
        };

    return {
      ok: hasLiveStats,
      hasLiveStats,
      optional: true,
      name: 'BrawlPlanet Stats En Vivo',
      brawlerCount,
      mapsSampled: hasLiveStats ? 1 : 0,
      mapsWithStats: hasLiveStats ? 1 : 0,
      fetchedCount: hasLiveStats ? 2 : 0,
      diff,
      snapshotToSave,
    };
  } catch (err) {
    return {
      ok: false,
      hasLiveStats: false,
      optional: true,
      name: 'BrawlPlanet Stats En Vivo',
      brawlerCount: 0,
      mapsSampled: 0,
      mapsWithStats: 0,
      fetchedCount: 0,
      diff: {
        hasBaseline: false,
        risers: [],
        fallers: [],
        topUseRate: [],
        topWinRate: [],
      },
      snapshotToSave: null,
      error: err?.message || String(err),
    };
  }
}

export async function fetchWikiBrawlersRosterCheck({
  ctx = null,
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  try {
    const data = await fetchMediaWikiJson(
      FANDOM_EN_API_URL,
      {
        action: 'query',
        list: 'categorymembers',
        cmtitle: 'Category:Brawlers',
        cmlimit: '250',
      },
      userAgent
    );
    const rawMembers = Array.isArray(data?.query?.categorymembers)
      ? data.query.categorymembers
      : [];
    const titles = rawMembers
      .map((m) => String(m?.title ?? '').trim())
      .filter(
        (t) =>
          t &&
          !t.includes(':') &&
          !t.includes('/') &&
          !t.toLowerCase().includes('buzz lightyear')
      );

    const unlistedInApi = titles.filter(
      (t) => !ctx?.brawlerNameByNorm?.has(normalizeKey(t))
    );

    return {
      ok: titles.length > 0,
      optional: true,
      name: 'Wiki Categoría Brawlers',
      totalCount: titles.length,
      titles,
      unlistedInApi,
    };
  } catch (err) {
    return {
      ok: false,
      optional: true,
      name: 'Wiki Categoría Brawlers',
      totalCount: 0,
      titles: [],
      unlistedInApi: [],
      error: err?.message || String(err),
    };
  }
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildBrawlerMentionMatchers(ctx) {
  const names = [...(ctx?.brawlerNames ?? [])].sort((a, b) => b.length - a.length);
  return names.map((name) => {
    if (name === 'Max') {
      return {
        name,
        match: (rawText) => {
          const cleaned = rawText.replace(
            /\bmax(?:ed|\s+(?:level|rank|tier|out|trophies|win|account|mastery))\b/gi,
            ''
          );
          return /(?:^|[^A-Za-z0-9])Max(?:$|[^A-Za-z0-9])/i.test(cleaned);
        },
      };
    }
    if (name === 'Mr. P') {
      return {
        name,
        match: (rawText) => /(?:^|[^A-Za-z0-9])Mr\.?\s*P(?:$|[^A-Za-z0-9])/i.test(rawText),
      };
    }
    const rx = new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegex(name)}(?:$|[^A-Za-z0-9])`, 'i');
    return {
      name,
      match: (rawText) => rx.test(rawText),
    };
  });
}

export async function fetchYouTubeProRadar({
  ctx = null,
  todayUtc = new Date().toISOString().slice(0, 10),
  lookbackDays = 10,
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  const cutoffMs =
    Date.parse(`${todayUtc}T23:59:59Z`) - lookbackDays * 24 * 60 * 60 * 1000;
  const matchers = buildBrawlerMentionMatchers(ctx);

  const recentVideos = [];
  const failedChannels = [];
  let channelsOk = 0;

  await Promise.all(
    PRO_YOUTUBE_CHANNELS.map(async (channel) => {
      try {
        const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
          channel.id
        )}`;
        const res = await fetchWithTimeout(url, {
          userAgent: 'Mozilla/5.0 (compatible; BrawlMetaPro/2.0)',
          accept: 'application/atom+xml,application/xml,text/xml',
          timeoutMs: 10000,
        });
        const xml = await res.text();
        channelsOk += 1;

        const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
        for (const match of entries) {
          const block = match[1];
          const title = decodeHtmlEntities(
            (block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').trim()
          );
          const published = (block.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? '').trim();
          const link = (block.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? '').trim();
          const descRaw =
            block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] ?? '';
          const summarySnippet = decodeHtmlEntities(descRaw)
            .replace(/https?:\/\/\S+/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 180);

          const publishedMs = Date.parse(published);
          if (!title || Number.isNaN(publishedMs) || publishedMs < cutoffMs) {
            continue;
          }

          const mentionedBrawlers = matchers
            .filter((m) => m.match(title))
            .map((m) => m.name);

          recentVideos.push({
            channel: channel.name,
            lang: channel.lang,
            title,
            published: published.slice(0, 10),
            url: link,
            summarySnippet,
            mentionedBrawlers,
          });
        }
      } catch (err) {
        failedChannels.push(`${channel.name}: ${err?.message || String(err)}`);
      }
    })
  );

  recentVideos.sort((a, b) => b.published.localeCompare(a.published));

  const mentionMap = new Map();
  for (const video of recentVideos) {
    for (const brawler of video.mentionedBrawlers) {
      let item = mentionMap.get(brawler);
      if (!item) {
        item = {
          brawler,
          channels: new Set(),
          videoCount: 0,
          sampleTitles: [],
        };
        mentionMap.set(brawler, item);
      }
      item.channels.add(video.channel);
      item.videoCount += 1;
      if (item.sampleTitles.length < 3) {
        item.sampleTitles.push(`[${video.channel}] ${video.title}`);
      }
    }
  }

  const brawlerMentions = [...mentionMap.values()]
    .map((m) => ({
      brawler: m.brawler,
      channelCount: m.channels.size,
      channels: [...m.channels],
      videoCount: m.videoCount,
      sampleTitles: m.sampleTitles,
    }))
    .sort((a, b) => b.channelCount - a.channelCount || b.videoCount - a.videoCount);

  return {
    ok: channelsOk > 0,
    name: 'Radar Pros YouTube (RSS)',
    channelsOk,
    channelsTotal: PRO_YOUTUBE_CHANNELS.length,
    recentVideos,
    brawlerMentions,
    failedChannels,
  };
}

export async function fetchRedditCompetitive({
  userAgent = 'linux:brawlmeta-pro:v2.0 (by /u/brawlmetapro)',
} = {}) {
  try {
    const res = await fetchWithTimeout(
      'https://www.reddit.com/r/BrawlStarsCompetitive/hot.json?limit=15&raw_json=1',
      {
        userAgent,
        accept: 'application/json',
        timeoutMs: 8000,
      }
    );
    const data = await res.json();
    const children = Array.isArray(data?.data?.children) ? data.data.children : [];
    const posts = children
      .map((c) => c?.data)
      .filter((p) => p && !p.stickied && p.title)
      .slice(0, 10)
      .map((p) => ({
        title: String(p.title).trim(),
        flair: String(p.link_flair_text ?? '').trim(),
        score: Number(p.score ?? 0),
        comments: Number(p.num_comments ?? 0),
      }));

    if (posts.length > 0) {
      return {
        ok: true,
        optional: true,
        name: 'r/BrawlStarsCompetitive',
        posts,
      };
    }
  } catch (jsonErr) {
    try {
      const rssRes = await fetchWithTimeout(
        'https://www.reddit.com/r/BrawlStarsCompetitive/hot/.rss',
        {
          userAgent,
          accept: 'application/atom+xml,application/xml,text/xml',
          timeoutMs: 8000,
        }
      );
      const xml = await rssRes.text();
      const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 10);
      const posts = entries
        .map((m) => ({
          title: decodeHtmlEntities(
            (m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').trim()
          ),
          flair: '',
          score: 0,
          comments: 0,
        }))
        .filter((p) => p.title);

      if (posts.length > 0) {
        return {
          ok: true,
          optional: true,
          name: 'r/BrawlStarsCompetitive',
          posts,
        };
      }
    } catch (rssErr) {
      return {
        ok: false,
        optional: true,
        name: 'r/BrawlStarsCompetitive',
        posts: [],
        error: `Bloqueado desde IP de servidor (${jsonErr?.message || rssErr?.message || 'sin acceso'})`,
      };
    }

    return {
      ok: false,
      optional: true,
      name: 'r/BrawlStarsCompetitive',
      posts: [],
      error: jsonErr?.message || 'Sin posts disponibles',
    };
  }

  return {
    ok: false,
    optional: true,
    name: 'r/BrawlStarsCompetitive',
    posts: [],
    error: 'Sin posts disponibles',
  };
}

export async function collectPublicMetaSources({
  ctx = null,
  currentMeta = {},
  previousSnapshot = null,
  todayUtc = new Date().toISOString().slice(0, 10),
  todayIso = new Date().toISOString(),
  missingBrawlers = [],
  reworkedInApi = [],
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  const year = Number(String(todayUtc).slice(0, 4)) || new Date().getUTCFullYear();

  const [
    supercell,
    wikiEn,
    wikiBuffies,
    wikiEs,
    brawlifyStats,
    brawlPlanetStats,
    wikiBrawlersCheck,
    youtubePro,
    reddit,
  ] = await Promise.all([
    fetchSupercellOfficialNews({ userAgent }),
    fetchFandomWikiVersionHistory({ userAgent, year }),
    fetchFandomWikiBuffiesRoster({ userAgent, ctx, currentMeta }),
    fetchFandomEsRecentHistory({ userAgent, year }),
    fetchBrawlifyMetaStats({ ctx, previousSnapshot, todayIso, userAgent }),
    fetchBrawlPlanetMetaStats({ ctx, previousSnapshot, todayIso }),
    fetchWikiBrawlersRosterCheck({ ctx, userAgent }),
    fetchYouTubeProRadar({ ctx, todayUtc, lookbackDays: 10, userAgent }),
    fetchRedditCompetitive({}),
  ]);

  const effectiveStats = brawlifyStats.hasLiveStats
    ? brawlifyStats
    : brawlPlanetStats.hasLiveStats
      ? brawlPlanetStats
      : brawlifyStats;

  const brawlersToLookup = [];
  const seenSlugs = new Set();
  for (const item of [...missingBrawlers, ...reworkedInApi]) {
    if (!item?.name || seenSlugs.has(item.slug)) continue;
    seenSlugs.add(item.slug);
    brawlersToLookup.push(item);
    if (brawlersToLookup.length >= 6) break;
  }

  const spanishBrawlerSnippets = {};
  if (brawlersToLookup.length > 0) {
    await Promise.all(
      brawlersToLookup.map(async (item) => {
        const snippet = await fetchSpanishWikiBrawlerSnippet(item.name, userAgent);
        if (snippet) {
          spanishBrawlerSnippets[item.slug] = snippet;
        }
      })
    );
  }

  const statuses = [
    {
      name: brawlifyStats.name,
      ok: brawlifyStats.ok,
      optional: false,
      detail: brawlifyStats.hasLiveStats
        ? `${brawlifyStats.mapsWithStats}/${brawlifyStats.mapsSampled} mapas 3v3 con % victorias/% uso (${Object.keys(brawlifyStats.snapshotToSave?.brawlers ?? {}).length} brawlers)`
        : `${brawlifyStats.fetchedCount}/${brawlifyStats.mapsSampled} mapas consultados (stats vacío en Brawlify; se usa BrawlPlanet si está disponible)`,
    },
    {
      name: brawlPlanetStats.name,
      ok: brawlPlanetStats.ok,
      optional: true,
      detail: brawlPlanetStats.hasLiveStats
        ? `${brawlPlanetStats.brawlerCount} brawlers con % de victorias y % de uso reales`
        : brawlPlanetStats.error || 'Sin métricas disponibles',
    },
    {
      name: youtubePro.name,
      ok: youtubePro.ok,
      optional: false,
      detail: youtubePro.ok
        ? `${youtubePro.channelsOk}/${youtubePro.channelsTotal} canales pros · ${youtubePro.recentVideos.length} vídeos últimos 10 días · ${youtubePro.brawlerMentions.length} brawlers tendencia`
        : 'Sin respuesta de feeds RSS de YouTube',
    },
    {
      name: reddit.name,
      ok: reddit.ok,
      optional: true,
      detail: reddit.ok
        ? `${reddit.posts.length} posts recientes`
        : reddit.error,
    },
    {
      name: supercell.name,
      ok: supercell.ok,
      optional: false,
      detail: supercell.ok
        ? `${supercell.patchArticles.length} artículo(s) de actualización (${supercell.patchArticles[0]?.title || 'reciente'})`
        : supercell.error,
    },
    {
      name: wikiEn.name,
      ok: wikiEn.ok,
      optional: false,
      detail: wikiEn.ok
        ? `${wikiEn.page} (${wikiEn.sections.length} secciones competitivas)`
        : wikiEn.error,
    },
    {
      name: wikiBuffies.name,
      ok: wikiBuffies.ok,
      optional: false,
      detail: wikiBuffies.ok
        ? `${wikiBuffies.buffiesRoster.length} brawlers con Buffies verificados`
        : wikiBuffies.error,
    },
    {
      name: wikiBrawlersCheck.name,
      ok: wikiBrawlersCheck.ok,
      optional: true,
      detail: wikiBrawlersCheck.ok
        ? `${wikiBrawlersCheck.totalCount} páginas en Wiki${
            wikiBrawlersCheck.unlistedInApi.length > 0
              ? ` · no en API: ${wikiBrawlersCheck.unlistedInApi.join(', ')}`
              : ' · plantilla al día'
          }`
        : wikiBrawlersCheck.error,
    },
    {
      name: wikiEs.name,
      ok: wikiEs.ok,
      optional: false,
      detail: wikiEs.ok
        ? `${wikiEs.page} (${wikiEs.sections.length} secciones en español)`
        : wikiEs.error,
    },
  ];

  const coreStatuses = statuses.filter((s) => !s.optional);

  return {
    collectedAt: todayUtc,
    collectedAtIso: todayIso,
    supercell,
    wikiEn,
    wikiBuffies,
    wikiBrawlersCheck,
    wikiEs,
    brawlifyStats,
    brawlPlanetStats,
    effectiveStats,
    youtubePro,
    reddit,
    buffiesRoster: wikiBuffies.buffiesRoster ?? [],
    newlyBuffiedInWiki: wikiBuffies.newlyBuffiedInWiki ?? [],
    spanishBrawlerSnippets,
    statuses,
    okCount: coreStatuses.filter((s) => s.ok).length,
    totalCount: coreStatuses.length,
  };
}

export function formatDiscoverySourcesContext(sources, maxChars = 15000) {
  if (!sources || maxChars <= 0) return 'Sin fuentes públicas adicionales.';

  const hasReddit = Boolean(sources.reddit?.ok && sources.reddit.posts?.length > 0);
  const statsBudget = Math.floor(maxChars * 0.2);
  const youtubeBudget = Math.floor(maxChars * 0.22);
  const redditBudget = hasReddit ? Math.floor(maxChars * 0.08) : 0;
  const supercellBudget = Math.floor(maxChars * (hasReddit ? 0.22 : 0.26));
  const wikiEnBudget = Math.floor(maxChars * (hasReddit ? 0.16 : 0.2));
  const buffiesBudget = Math.min(1200, Math.floor(maxChars * 0.08));
  const wikiEsBudget = Math.max(
    300,
    maxChars - statsBudget - youtubeBudget - redditBudget - supercellBudget - wikiEnBudget - buffiesBudget - 300
  );

  const parts = [];
  const activeStats = sources.effectiveStats ?? sources.brawlifyStats;

  if (activeStats) {
    const lines = [`=== ESTADÍSTICAS DIARIAS EN VIVO (${activeStats.name}) ===`];
    if (activeStats.hasLiveStats && activeStats.diff) {
      const scopeLabel =
        activeStats.brawlerCount > 0
          ? `${activeStats.brawlerCount} brawlers medidos`
          : `${activeStats.mapsWithStats}/${activeStats.mapsSampled} mapas 3v3`;
      lines.push(
        `Cobertura en vivo: ${scopeLabel} | Comparativa previa: ${activeStats.diff.hasBaseline ? 'SÍ' : 'NO'}`
      );
      if (activeStats.diff.risers.length > 0) {
        lines.push(
          `Mayores subidas frente al registro previo: ${activeStats.diff.risers
            .slice(0, 6)
            .map(
              (r) =>
                `${r.name} (Uso ${r.useRate}% [${r.useRateDelta >= 0 ? '+' : ''}${r.useRateDelta}], Victorias ${r.winRate}% [${r.winRateDelta >= 0 ? '+' : ''}${r.winRateDelta}])`
            )
            .join(' | ')}`
        );
      }
      if (activeStats.diff.fallers.length > 0) {
        lines.push(
          `Mayores bajadas frente al registro previo: ${activeStats.diff.fallers
            .slice(0, 5)
            .map(
              (f) =>
                `${f.name} (Uso ${f.useRate}% [${f.useRateDelta}], Victorias ${f.winRate}% [${f.winRateDelta}])`
            )
            .join(' | ')}`
        );
      }
      if (activeStats.diff.topWinRate?.length > 0) {
        lines.push(
          `Top % de victorias actual: ${activeStats.diff.topWinRate
            .slice(0, 8)
            .map((t) => `${t.name} ${t.winRate}% (${t.useRate}% uso)`)
            .join(', ')}`
        );
      }
      if (activeStats.diff.topUseRate?.length > 0) {
        lines.push(
          `Top % de uso actual: ${activeStats.diff.topUseRate
            .slice(0, 6)
            .map((t) => `${t.name} ${t.useRate}% (${t.winRate}% victorias)`)
            .join(', ')}`
        );
      }
    } else {
      lines.push(
        `Sin métricas numéricas nuevas en las fuentes estadísticas consultadas hoy (${activeStats.fetchedCount ?? 0} respuestas).`
      );
    }
    if (sources.wikiBrawlersCheck?.ok && sources.wikiBrawlersCheck.unlistedInApi.length > 0) {
      lines.push(
        `Brawlers en Wiki Categoría aún no detectados en API: ${sources.wikiBrawlersCheck.unlistedInApi.join(', ')}`
      );
    }
    parts.push(truncateClean(lines.join('\n'), statsBudget));
  }

  if (sources.youtubePro?.ok) {
    const yt = sources.youtubePro;
    const lines = [
      `=== RADAR DE PROS EN YOUTUBE (${yt.channelsOk}/${yt.channelsTotal} canales · últimos 10 días) ===`,
    ];
    if (yt.brawlerMentions.length > 0) {
      lines.push(
        `Brawlers más mencionados en títulos pros: ${yt.brawlerMentions
          .slice(0, 12)
          .map((m) => `${m.brawler} (${m.channelCount} canal(es): ${m.channels.join(', ')})`)
          .join(' | ')}`
      );
    }
    const metaVideos = yt.recentVideos.slice(0, 22);
    for (const v of metaVideos) {
      const tags = v.mentionedBrawlers.length > 0 ? ` [Brawlers: ${v.mentionedBrawlers.join(', ')}]` : '';
      const snip = v.summarySnippet ? ` — ${v.summarySnippet}` : '';
      lines.push(`- [${v.published}] (${v.channel}) ${v.title}${tags}${snip}`);
    }
    parts.push(truncateClean(lines.join('\n'), youtubeBudget));
  }

  if (hasReddit) {
    const lines = ['=== COMUNIDAD r/BrawlStarsCompetitive ==='];
    for (const p of sources.reddit.posts) {
      const flair = p.flair ? `[${p.flair}] ` : '';
      lines.push(`- ${flair}${p.title}`);
    }
    parts.push(truncateClean(lines.join('\n'), redditBudget));
  }

  if (sources.supercell?.ok) {
    const lines = ['=== BLOG OFICIAL SUPERCELL BRAWL STARS ==='];
    if (sources.supercell.articlesSummary?.length > 0) {
      lines.push(
        `Titulares recientes: ${sources.supercell.articlesSummary
          .slice(0, 4)
          .map((a) => `[${a.publishDate || '?'}] ${a.title}`)
          .join(' | ')}`
      );
    }
    for (const art of sources.supercell.patchArticles ?? []) {
      lines.push(`\n## ${art.title} (${art.publishDate})`);
      for (const block of art.blocks ?? []) {
        const heading = block.title ? `### ${block.title}\n` : '';
        lines.push(`${heading}${block.text}`);
      }
    }
    parts.push(truncateClean(lines.join('\n'), supercellBudget));
  }

  if (sources.wikiEn?.ok && sources.wikiEn.sections?.length > 0) {
    const lines = [`=== BRAWL STARS WIKI EN (${sources.wikiEn.page}) ===`];
    if (sources.wikiEn.topHeadings?.length > 0) {
      lines.push(`Últimos apartados: ${sources.wikiEn.topHeadings.join(' | ')}`);
    }
    for (const sec of sources.wikiEn.sections) {
      lines.push(`\n### ${sec.heading}\n${sec.text}`);
    }
    parts.push(truncateClean(lines.join('\n'), wikiEnBudget));
  }

  if (sources.buffiesRoster?.length > 0) {
    const lines = [
      `=== BRAWLERS CON BUFFIES ACTIVOS VERIFICADOS (${sources.buffiesRoster.length}) ===`,
      sources.buffiesRoster.join(', '),
    ];
    if (sources.newlyBuffiedInWiki?.length > 0) {
      lines.push(
        `Con Buffies en Wiki pero hasBuffies=false en nuestra DB: ${sources.newlyBuffiedInWiki
          .map((b) => b.name)
          .join(', ')}`
      );
    }
    parts.push(truncateClean(lines.join('\n'), buffiesBudget));
  }

  if (sources.wikiEs?.ok && sources.wikiEs.sections?.length > 0) {
    const lines = [`=== BRAWL STARS WIKI ES (${sources.wikiEs.page}) ===`];
    for (const sec of sources.wikiEs.sections) {
      lines.push(`\n### ${sec.heading}\n${sec.text}`);
    }
    parts.push(truncateClean(lines.join('\n'), wikiEsBudget));
  }

  const combined = parts.filter(Boolean).join('\n\n');
  return combined ? truncateClean(combined, maxChars) : 'Sin datos extraídos de fuentes públicas.';
}

function extractTargetedExcerpts(blocks, namePatterns, maxBlockChars = 900) {
  const hits = [];
  for (const block of blocks) {
    const text = String(block?.text ?? '');
    if (!text) continue;

    const lines = text.split('\n');
    const matchedLines = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (namePatterns.some((rx) => rx.test(line))) {
        const start = Math.max(0, i - 1);
        const end = Math.min(lines.length, i + 4);
        matchedLines.push(...lines.slice(start, end));
      }
    }

    if (matchedLines.length > 0) {
      const uniqueLines = [...new Set(matchedLines)];
      const header = block.heading ? `[${block.heading}] ` : '';
      hits.push(truncateClean(`${header}${uniqueLines.join('\n')}`, maxBlockChars));
    }
  }
  return hits;
}

export function formatBatchSourcesContext(sources, batchBrawlers = [], maxChars = 6000) {
  if (!sources || maxChars <= 0) return 'Sin contexto externo adicional.';

  const names = batchBrawlers.map((b) => b?.name).filter(Boolean);
  const namePatterns = names.map((n) => new RegExp(`\\b${escapeRegex(n)}\\b`, 'i'));
  const parts = [];

  if (sources.buffiesRoster?.length > 0 && names.length > 0) {
    const buffiesSet = new Set(sources.buffiesRoster.map((n) => normalizeKey(n)));
    const statusList = names.map(
      (n) => `${n}: ${buffiesSet.has(normalizeKey(n)) ? 'SÍ (hasBuffies=true)' : 'NO (hasBuffies=false)'}`
    );
    parts.push(`Estado verificado de Buffies en Wiki:\n- ${statusList.join('\n- ')}`);
  }

  const activeStats = sources.effectiveStats ?? sources.brawlifyStats;
  if (activeStats?.hasLiveStats && names.length > 0) {
    const currMap = activeStats.snapshotToSave?.brawlers ?? {};
    const statLines = [];
    for (const b of batchBrawlers) {
      const st = currMap[slugifyBrawler(b.name)];
      if (!st) continue;
      statLines.push(
        `- ${b.name}: % de uso ${st.useRate}%, % de victorias ${st.winRate}%`
      );
    }
    if (statLines.length > 0) {
      parts.push(`Métricas en vivo (${activeStats.name}) del lote:\n${statLines.join('\n')}`);
    }
  }

  if (sources.youtubePro?.ok && names.length > 0) {
    const batchNameSet = new Set(names);
    const ytHits = sources.youtubePro.recentVideos
      .filter((v) => v.mentionedBrawlers.some((bn) => batchNameSet.has(bn)))
      .slice(0, 8)
      .map((v) => `- [${v.published}] (${v.channel}) ${v.title}`);
    if (ytHits.length > 0) {
      parts.push(`Vídeos recientes de pros mencionando este lote:\n${ytHits.join('\n')}`);
    }
  }

  if (sources.spanishBrawlerSnippets && batchBrawlers.length > 0) {
    for (const b of batchBrawlers) {
      const slug = slugifyBrawler(b.name);
      const snippet = sources.spanishBrawlerSnippets[slug];
      if (snippet) {
        parts.push(`Ficha Wiki ES de ${b.name}:\n${truncateClean(snippet, 1200)}`);
      }
    }
  }

  if (namePatterns.length > 0) {
    const supercellBlocks = [];
    for (const art of sources.supercell?.patchArticles ?? []) {
      for (const blk of art.blocks ?? []) {
        supercellBlocks.push({
          heading: `${art.title} - ${blk.title || 'Notas'}`,
          text: blk.text,
        });
      }
    }
    const scHits = extractTargetedExcerpts(supercellBlocks, namePatterns, 1100);
    if (scHits.length > 0) {
      parts.push(`Menciones en Supercell Blog Oficial:\n${scHits.join('\n---\n')}`);
    }

    const wikiBlocks = (sources.wikiEn?.sections ?? []).map((sec) => ({
      heading: `Wiki EN - ${sec.heading}`,
      text: sec.text,
    }));
    const wikiHits = extractTargetedExcerpts(wikiBlocks, namePatterns, 900);
    if (wikiHits.length > 0) {
      parts.push(`Menciones en Brawl Stars Wiki EN:\n${wikiHits.join('\n---\n')}`);
    }
  }

  if (parts.length === 0) {
    return 'Sin menciones específicas recientes para este lote en las notas descargadas.';
  }

  return truncateClean(parts.join('\n\n'), maxChars);
}
