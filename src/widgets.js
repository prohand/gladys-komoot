// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`, SDK v0.14+, Gladys 5.1+).
//
// `komoot_activity`: the totals of the week and the year, the latest recorded
// tours (opening on komoot.com) and a refresh button. The content is
// declarative (the core renders it with its theme and translations): every
// text is a `{ en, fr, de, es }` object the core picks from.
//
// Each entry of WIDGETS is keyed by the widget `key` and exposes:
//   - get(gladys, { settings, language, units, integration }): the content;
//   - action(gladys, { actionKey, params, integration }): a tapped button.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { tourUrl } from './komootClient.js';
import {
  ACTIVITY_LABELS,
  PERIODS,
  activityOf,
  formatDistance,
  formatDuration,
  formatElevation,
  periodTotals,
} from './stats.js';
import { hasCredentials } from './config.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field (forever).
export const ACTIVITY_WIDGET = 'komoot_activity';

// Keys of the `button` actions the content declares.
export const WIDGET_ACTIONS = { REFRESH: 'refresh' };

// The latest tours listed in the card.
const RECENT_TOURS = 5;

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const FIRST_LOAD_TIMEOUT_MS = 10_000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Komoot is slow to answer')), ms);
  });
  // The refresh may still fail after the timeout: nothing waits for it then.
  promise.catch(() => {});
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Same text in the four languages, built from a per-language function.
const localized = (build) => Object.fromEntries(LANGUAGES.map((lang) => [lang, build(lang)]));

const DECIMAL_SEPARATOR = { en: '.', fr: ',', de: ',', es: ',' };
const formatNumber = (value, lang) => String(value).replace('.', DECIMAL_SEPARATOR[lang]);

function tourSubtitle(tour, units) {
  const distance = formatDistance(tour.distance, units);
  const elevation = formatElevation(tour.elevationUp, units);
  return localized(
    (lang) =>
      `${formatNumber(distance.value, lang)} ${distance.unit} · ${formatDuration(tour.duration)} · ↑ ${elevation.value} ${elevation.unit}`,
  );
}

function tourCard(tour, units) {
  const activity = activityOf(tour.sport);
  return {
    title: tour.name.slice(0, 60),
    subtitle: tourSubtitle(tour, units),
    ...(tour.date ? { date: tour.date } : {}),
    badge: { text: ACTIVITY_LABELS[activity], color: WIDGET_COLORS.SUCCESS },
    links: [
      {
        url: tourUrl(tour.id),
        label: {
          en: 'Open in Komoot',
          fr: 'Ouvrir dans Komoot',
          de: 'In Komoot öffnen',
          es: 'Abrir en Komoot',
        },
      },
    ],
  };
}

function distanceTile(label, meters, units, icon) {
  const { value, unit } = formatDistance(meters, units);
  return { type: 'value', label, value, unit, icon, color: WIDGET_COLORS.SUCCESS };
}

const REFRESH_BUTTON = {
  type: 'button',
  label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
  icon: 'refresh-cw',
  style: 'secondary',
  action: { key: WIDGET_ACTIONS.REFRESH },
};

function messageContent(text) {
  return { ttl_seconds: 60, components: [{ type: 'text', text }] };
}

export function buildActivityContent(snapshot, { units = 'metric', ttlSeconds = 900 } = {}) {
  const week = periodTotals(snapshot.recorded, PERIODS.WEEK, snapshot.refreshedAt);
  const year = periodTotals(snapshot.recorded, PERIODS.YEAR, snapshot.refreshedAt);
  const elevation = formatElevation(year.elevationUp, units);
  const recent =
    snapshot.recorded.length > 0 ? snapshot.recorded : [snapshot.lastRecorded].filter(Boolean);

  const components = [
    distanceTile(
      { en: 'This week', fr: 'Cette semaine', de: 'Diese Woche', es: 'Esta semana' },
      week.distance,
      units,
      'calendar',
    ),
    distanceTile(
      { en: 'This year', fr: 'Cette année', de: 'Dieses Jahr', es: 'Este año' },
      year.distance,
      units,
      'trending-up',
    ),
    {
      type: 'value',
      label: {
        en: 'Tours this year',
        fr: 'Sorties cette année',
        de: 'Touren dieses Jahr',
        es: 'Rutas este año',
      },
      value: year.tours,
      icon: 'flag',
      color: WIDGET_COLORS.PRIMARY,
    },
    {
      type: 'value',
      label: {
        en: 'Elevation this year',
        fr: 'Dénivelé cette année',
        de: 'Höhenmeter dieses Jahr',
        es: 'Desnivel este año',
      },
      value: elevation.value,
      unit: elevation.unit,
      icon: 'triangle',
      color: WIDGET_COLORS.PRIMARY,
    },
  ];

  if (recent.length > 0) {
    components.push({
      type: 'card-list',
      display: 'list',
      items: recent.slice(0, RECENT_TOURS).map((tour) => tourCard(tour, units)),
    });
  } else {
    components.push({
      type: 'text',
      variant: 'caption',
      text: {
        en: 'No tour recorded yet.',
        fr: 'Aucune sortie enregistrée pour le moment.',
        de: 'Noch keine Tour aufgezeichnet.',
        es: 'Aún no hay rutas registradas.',
      },
    });
  }

  components.push(
    {
      type: 'status',
      items: [
        {
          label: { en: 'Account', fr: 'Compte', de: 'Konto', es: 'Cuenta' },
          icon: 'user',
          value: snapshot.account.displayName.slice(0, 40),
          color: WIDGET_COLORS.SUCCESS,
        },
        {
          label: {
            en: 'Planned tours',
            fr: 'Itinéraires planifiés',
            de: 'Geplante Touren',
            es: 'Rutas planificadas',
          },
          icon: 'map',
          value: snapshot.planned.length,
          color: WIDGET_COLORS.INFO,
        },
      ],
    },
    REFRESH_BUTTON,
  );

  // The data moves at the pace of the refreshes; each one also nudges the
  // widget (requestWidgetRefresh), the TTL is only a safety net.
  return { ttl_seconds: Math.min(3600, Math.max(60, ttlSeconds)), components };
}

export const WIDGETS = {
  [ACTIVITY_WIDGET]: {
    async get(gladys, { units, integration }) {
      logger.debug(`onWidgetGet <- ${ACTIVITY_WIDGET}`);
      const { config, service } = integration;
      if (!hasCredentials(config)) {
        return messageContent({
          en: 'Enter your Komoot email and password in the integration configuration.',
          fr: "Saisissez l'e-mail et le mot de passe Komoot dans la configuration de l'intégration.",
          de: 'Gib deine Komoot-E-Mail und dein Passwort in der Konfiguration der Integration ein.',
          es: 'Introduce el correo y la contraseña de Komoot en la configuración de la integración.',
        });
      }
      let snapshot = service.snapshot;
      if (!snapshot) {
        try {
          // The content is awaited under 15 s: past FIRST_LOAD_TIMEOUT_MS
          // answer a placeholder; the refresh goes on and nudges the widget.
          ({ snapshot } = await withTimeout(integration.refresh(), FIRST_LOAD_TIMEOUT_MS));
        } catch (err) {
          logger.warn(`Widget content without data: ${err.message}`);
          return messageContent({
            en: 'Komoot data unavailable for now, see the integration status.',
            fr: "Données Komoot indisponibles pour l'instant, voyez l'état de l'intégration.",
            de: 'Komoot-Daten derzeit nicht verfügbar, siehe Status der Integration.',
            es: 'Datos de Komoot no disponibles por ahora, mira el estado de la integración.',
          });
        }
      }
      return buildActivityContent(snapshot, { units, ttlSeconds: config.poll_frequency });
    },

    // After a successful action the core drops the cached content and the
    // open dashboards re-pull it: no nudge needed.
    async action(gladys, { actionKey, integration }) {
      logger.info(`onWidgetAction <- ${ACTIVITY_WIDGET}.${actionKey}`);
      if (actionKey === WIDGET_ACTIONS.REFRESH) {
        await integration.refresh();
        return {
          en: 'Komoot data refreshed',
          fr: 'Données Komoot rafraîchies',
          de: 'Komoot-Daten aktualisiert',
          es: 'Datos de Komoot actualizados',
        };
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (rate-limited 1 per 10 s core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
