/* eventos de madrugada: cenas curtas condicionais, escolhidas por dados (data/events.json) */
import { D } from '../data/loader.js';

/*
  Um evento é uma cena curta que só entra na noite se as condições baterem
  (noite, modo, afinidade, flags...). Ele é sorteado UMA vez no começo da noite
  e guardado em S.nightEvents, então o índice das cenas continua estável
  mesmo depois de salvar e continuar.
*/

export function eventById(id) {
  return (D.EVENTS || []).filter(e => e.id === id)[0] || null;
}

/* lista de eventos que se aplicam agora (sem repetir os já vistos) */
export function pickEvents(S, night) {
  return (D.EVENTS || []).filter(ev => {
    if (!ev.id) return false;
    if (ev.once !== false && S.events && S.events[ev.id]) return false;
    if (ev.night && ev.night !== night) return false;
    if (ev.mode && ev.mode !== (S.mode || 'story')) return false;
    if (ev.ngplus === true && !S.ngplus) return false;
    if (ev.ngplus === false && S.ngplus) return false;
    if (ev.when && !ev.when(S)) return false;
    return true;
  }).map(ev => ev.id);
}

/* transforma os ids guardados no estado em cenas executáveis */
export function eventScenes(ids) {
  return (ids || []).map(id => {
    const ev = eventById(id);
    if (!ev) return null;
    return Object.assign({}, ev.scene, { evId: ev.id, eventTitle: ev.title });
  }).filter(Boolean);
}

export function markEventDone(S, id) {
  if (!id) return;
  S.events = S.events || {};
  S.events[id] = true;
}

/* eventos ainda não vistos nesta partida (para a tela de estatísticas) */
export function eventsSeen(S) { return Object.keys((S && S.events) || {}).length; }
export function eventsTotal() { return (D.EVENTS || []).length; }
