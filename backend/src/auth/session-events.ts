import { EventEmitter } from 'events';

/**
 * Fin d'une session better-auth (déconnexion, « déconnecter les autres
 * appareils », mot de passe réinitialisé…) : le temps réel écoute `ended`
 * pour fermer les sockets ouverts avec cette session (chat.gateway.ts).
 */
export const sessionEvents = new EventEmitter();
