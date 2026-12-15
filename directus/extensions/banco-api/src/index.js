/**
 * Estensione endpoint Directus — API prototipo BancoDiSolidarieta.
 *
 * Montata su /banco-api. Gli endpoint pubblici usano l'accountability admin
 * (la validazione è tutta server-side); gli endpoint staff richiedono un
 * utente autenticato con un livello applicativo adeguato:
 *
 *   volontario < manager < admin
 *
 * Il livello è calcolato una volta per richiesta dal middleware qui sotto e
 * usato da `requireLevel` nei vari endpoint.
 */
import { registerWebAuthn } from './webauthn.js';
import { makeRoute, resolveMustChangePassword, resolveUserLevel } from './shared.js';
import registerPublicRoutes from './routes/public.js';
import registerStaffEventRoutes from './routes/staff-events.js';
import registerStaffBookingRoutes from './routes/staff-bookings.js';
import registerStaffAdminRoutes from './routes/staff-admin.js';
import registerStaffPeopleRoutes from './routes/staff-people.js';
import registerDevSyncRoutes from './routes/dev-sync.js';
import registerStaffSettingsRoutes from './routes/staff-settings.js';

export default function registerBancoApi(router, context) {
  const route = makeRoute(context.logger);

  // Calcola il livello applicativo per le richieste autenticate. Le richieste
  // pubbliche (senza utente) non fanno query aggiuntive.
  router.use(async (req, res, next) => {
    try {
      const userId = req.accountability?.user;
      if (userId) {
        const schema = await context.getSchema();
        req.bancoLevel = await resolveUserLevel(context, schema, userId);
        req.bancoMustChangePassword = await resolveMustChangePassword(context, userId);
      }
      next();
    } catch (error) {
      context.logger.error(`[banco-api] middleware livello: ${error.message}`);
      res.status(500).json({ message: 'Errore interno del server.' });
    }
  });

  registerPublicRoutes(router, context, route);
  registerStaffEventRoutes(router, context, route);
  registerStaffBookingRoutes(router, context, route);
  registerStaffAdminRoutes(router, context, route);
  registerStaffPeopleRoutes(router, context, route);
  registerStaffSettingsRoutes(router, context, route);
  registerDevSyncRoutes(router, context, route);
  registerWebAuthn(router, context);
}
