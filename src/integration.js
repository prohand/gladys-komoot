// -----------------------------------------------------------------------------
// The integration: wires the SDK handlers to the Komoot service.
//
// `createIntegration(gladys)` registers every handler (they must be registered
// BEFORE connect()); index.js only creates the SDK client and connects. The
// tests call it with the SDK's fake Gladys and a Komoot client without
// network.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './config.js';
import {
  buildDiscoveredDevices,
  buildStates,
  createPoller,
  findBlueprintByDevice,
} from './devices/index.js';
import { createKomootService, MissingCredentialsError } from './komoot.js';
import { SCENE_ACTIONS } from './scenes.js';
import { PERIODS, metersToKm, periodTotals } from './stats.js';
import { SCENE_TRIGGERS, tourEventData } from './triggers.js';
import { WIDGETS, refreshWidgets } from './widgets.js';

const logger = createLogger({ name: 'integration' });

// An unchanged value is re-sent every 30 minutes, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;
// Never flood the scenes: the core admits 300 events a minute.
const MAX_EVENTS_PER_REFRESH = 20;

/** Message shown under the connection status, for an error of a refresh. */
export function statusMessage(err) {
  if (err instanceof MissingCredentialsError) {
    return {
      en: 'Enter your Komoot email and password.',
      fr: 'Saisissez votre e-mail et votre mot de passe Komoot.',
      de: 'Gib deine Komoot-E-Mail und dein Passwort ein.',
      es: 'Introduce tu correo y tu contraseña de Komoot.',
    };
  }
  if (err.isAuthError) {
    return {
      en: 'Komoot refused the email or the password.',
      fr: "Komoot a refusé l'e-mail ou le mot de passe.",
      de: 'Komoot hat die E-Mail oder das Passwort abgelehnt.',
      es: 'Komoot rechazó el correo o la contraseña.',
    };
  }
  return {
    en: 'Komoot is unreachable for now, retrying at the next refresh.',
    fr: 'Komoot est injoignable pour le moment, nouvel essai au prochain rafraîchissement.',
    de: 'Komoot ist derzeit nicht erreichbar, neuer Versuch bei der nächsten Aktualisierung.',
    es: 'Komoot no está disponible por ahora, se reintentará en la próxima actualización.',
  };
}

export function createIntegration(gladys, { service = createKomootService() } = {}) {
  let config = normalizeConfig();
  service.setConfig(config);
  const poller = createPoller();
  // `${userId}|${displayName}` of the device last published.
  let publishedAccount;

  async function publishDevices(account) {
    publishedAccount = account ? `${account.userId}|${account.displayName}` : undefined;
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, account));
  }

  async function reportError(err) {
    logger.warn(`Komoot refresh failed: ${err.message}`);
    await gladys.setConnectionStatus(false, statusMessage(err)).catch(() => {});
  }

  async function fireNewTours(result) {
    const events = [
      ...result.newRecorded.map((tour) => [SCENE_TRIGGERS.TOUR_RECORDED, tour]),
      ...result.newPlanned.map((tour) => [SCENE_TRIGGERS.TOUR_PLANNED, tour]),
    ]
      // Oldest first, like they happened.
      .reverse()
      .slice(-MAX_EVENTS_PER_REFRESH);
    for (const [key, tour] of events) {
      logger.info(`New ${key}: ${tour.id}`);
      await gladys.publishSceneEvent(key, tourEventData(tour));
    }
  }

  /**
   * Refresh the Komoot data and publish it: device (first login or renamed
   * account), states, widget nudge, connection status. With `fireEvents`
   * (the poll only), also fire the triggers of the new tours and remember
   * them; an action never fires an event (no scene loop).
   */
  async function refresh({ fireEvents = false } = {}) {
    let result;
    try {
      result = await service.refresh();
    } catch (err) {
      await reportError(err);
      throw err;
    }
    const { snapshot } = result;
    const { account } = snapshot;
    if (publishedAccount !== `${account.userId}|${account.displayName}`) {
      await publishDevices(account);
    }
    await gladys.publishChangedStates(buildStates(gladys, snapshot), {
      heartbeat: STATE_HEARTBEAT_MS,
    });
    if (fireEvents) {
      await fireNewTours(result);
      await service.markSeen(snapshot);
    }
    await gladys.setConnectionStatus(true);
    refreshWidgets(gladys);
    return result;
  }

  // The context handed to the scene and widget handlers.
  const integration = {
    get config() {
      return config;
    },
    service,
    refresh: () => refresh(),
  };

  async function applyConfig(rawConfig) {
    config = normalizeConfig(rawConfig);
    service.setConfig(config);
    await publishDevices(await service.getAccount());
    if (!hasCredentials(config)) {
      await reportError(new MissingCredentialsError());
      refreshWidgets(gladys);
      return;
    }
    // A failure is already reported through the connection status.
    await refresh({ fireEvents: true }).then(
      () => poller.markDone(),
      () => {},
    );
  }

  // --- Discovery ---------------------------------------------------------------
  gladys.onScanRequest(async () => {
    let account = await service.getAccount();
    if (!account && hasCredentials(config)) {
      account = (await refresh()).snapshot.account;
    }
    await publishDevices(account);
  });

  // --- Polling -----------------------------------------------------------------
  // Gladys polls the account device once a minute; the user's interval is
  // applied by skipping the polls in between. A failed refresh throws (the
  // poll is acked as failed) and is retried at the next poll.
  gladys.onPoll(async (device) => {
    const account = await service.getAccount();
    if (!findBlueprintByDevice(gladys, account, device) || !poller.isDue(config.poll_frequency)) {
      return;
    }
    await refresh({ fireEvents: true });
    poller.markDone();
  });

  // --- Manifest action: "Test the connection" ----------------------------------
  gladys.onAction('test_connection', async () => {
    try {
      await service.testConnection();
    } catch (err) {
      await reportError(err);
      const message = statusMessage(err);
      throw new Error(`${message.en} / ${message.fr}`, { cause: err });
    }
    const { snapshot } = await refresh();
    const year = periodTotals(snapshot.recorded, PERIODS.YEAR, snapshot.refreshedAt);
    const name = snapshot.account.displayName;
    const km = metersToKm(year.distance);
    const kmComma = String(km).replace('.', ',');
    return {
      en: `Connected as ${name}: ${year.tours} tours, ${km} km this year.`,
      fr: `Connecté en tant que ${name} : ${year.tours} sorties, ${kmComma} km cette année.`,
      de: `Verbunden als ${name}: ${year.tours} Touren, ${kmComma} km dieses Jahr.`,
      es: `Conectado como ${name}: ${year.tours} rutas, ${kmComma} km este año.`,
    };
  });

  // --- Scene actions -----------------------------------------------------------
  for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, integration }));
  }

  // --- Dashboard widgets -------------------------------------------------------
  for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, integration }));
    gladys.onWidgetAction(widgetKey, (actionKey, params) =>
      widget.action(gladys, { actionKey, params, integration }),
    );
  }

  // --- Configuration updated by the user ---------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('Configuration updated');
    await applyConfig(newConfig);
  });

  // --- Connection lifecycle ----------------------------------------------------
  // Every (re)connection: read the config, publish the device known from the
  // last run (even if Komoot is down), then refresh.
  gladys.on('connected', async () => {
    try {
      await applyConfig(await gladys.getConfig());
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
      await gladys
        .setConnectionStatus(false, {
          en: 'Initialization failed, check the integration logs.',
          fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
          de: 'Initialisierung fehlgeschlagen, siehe Logs der Integration.',
          es: 'La inicialización falló, revisa los registros de la integración.',
        })
        .catch(() => {});
    }
  });

  return integration;
}
