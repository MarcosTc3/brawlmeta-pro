export interface RelativeRadarTime {
  relative: string;
  exact: string;
}

export function formatRelativeRadarTime(isoDate?: string): RelativeRadarTime {
  if (!isoDate) {
    return {
      relative: 'hoy',
      exact: 'Sin registro reciente',
    };
  }

  const parsedMs = Date.parse(isoDate);
  if (Number.isNaN(parsedMs)) {
    return {
      relative: 'hoy',
      exact: isoDate,
    };
  }

  const exact = new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(parsedMs));

  const diffMs = Date.now() - parsedMs;
  if (diffMs < 60_000) {
    return { relative: 'hace unos instantes', exact };
  }

  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 60) {
    return { relative: `hace ${diffMinutes} min`, exact };
  }

  const diffHours = Math.floor(diffMs / 3_600_000);
  if (diffHours < 24) {
    return { relative: `hace ${diffHours} h`, exact };
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return { relative: 'ayer', exact };
  }

  return { relative: `hace ${diffDays} días`, exact };
}
