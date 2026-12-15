import { normalizeKey, slugifyBrawler } from './meta-validator.mjs';

const DEFAULT_USER_AGENT = 'BrawlMetaPro-Sources/1.0 (+https://github.com/MarcosTc3/brawlmeta-pro)';
const DEFAULT_TIMEOUT_MS = 12000;

const SUPERCELL_BLOG_ES_URL = 'https://supercell.com/brawlstars/es/blog/';
const SUPERCELL_BLOG_EN_URL = 'https://supercell.com/brawlstars/en/blog/';
const FANDOM_EN_API_URL = 'https://brawlstars.fandom.com/api.php';
const FANDOM_ES_API_URL = 'https://brawlstars.fandom.com/es/api.php';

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

export async function collectPublicMetaSources({
  ctx = null,
  currentMeta = {},
  todayUtc = new Date().toISOString().slice(0, 10),
  missingBrawlers = [],
  reworkedInApi = [],
  userAgent = DEFAULT_USER_AGENT,
} = {}) {
  const year = Number(String(todayUtc).slice(0, 4)) || new Date().getUTCFullYear();

  const [supercell, wikiEn, wikiBuffies, wikiEs] = await Promise.all([
    fetchSupercellOfficialNews({ userAgent }),
    fetchFandomWikiVersionHistory({ userAgent, year }),
    fetchFandomWikiBuffiesRoster({ userAgent, ctx, currentMeta }),
    fetchFandomEsRecentHistory({ userAgent, year }),
  ]);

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
      name: supercell.name,
      ok: supercell.ok,
      detail: supercell.ok
        ? `${supercell.patchArticles.length} artículo(s) de actualización (${supercell.patchArticles[0]?.title || 'reciente'})`
        : supercell.error,
    },
    {
      name: wikiEn.name,
      ok: wikiEn.ok,
      detail: wikiEn.ok
        ? `${wikiEn.page} (${wikiEn.sections.length} secciones competitivas)`
        : wikiEn.error,
    },
    {
      name: wikiBuffies.name,
      ok: wikiBuffies.ok,
      detail: wikiBuffies.ok
        ? `${wikiBuffies.buffiesRoster.length} brawlers con Buffies verificados`
        : wikiBuffies.error,
    },
    {
      name: wikiEs.name,
      ok: wikiEs.ok,
      detail: wikiEs.ok
        ? `${wikiEs.page} (${wikiEs.sections.length} secciones en español)`
        : wikiEs.error,
    },
  ];

  return {
    collectedAt: todayUtc,
    supercell,
    wikiEn,
    wikiBuffies,
    wikiEs,
    buffiesRoster: wikiBuffies.buffiesRoster ?? [],
    newlyBuffiedInWiki: wikiBuffies.newlyBuffiedInWiki ?? [],
    spanishBrawlerSnippets,
    statuses,
    okCount: statuses.filter((s) => s.ok).length,
    totalCount: statuses.length,
  };
}

export function formatDiscoverySourcesContext(sources, maxChars = 14000) {
  if (!sources || maxChars <= 0) return 'Sin fuentes públicas adicionales.';

  const supercellBudget = Math.floor(maxChars * 0.48);
  const wikiEnBudget = Math.floor(maxChars * 0.34);
  const buffiesBudget = Math.min(1300, Math.floor(maxChars * 0.12));
  const wikiEsBudget = Math.max(400, maxChars - supercellBudget - wikiEnBudget - buffiesBudget - 250);

  const parts = [];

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

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    const statusList = names.map((n) => `${n}: ${buffiesSet.has(normalizeKey(n)) ? 'SÍ (hasBuffies=true)' : 'NO (hasBuffies=false)'}`);
    parts.push(`Estado verificado de Buffies en Wiki:\n- ${statusList.join('\n- ')}`);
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
