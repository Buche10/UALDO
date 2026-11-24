/**
 * Textos de estado de las planillas y de lo anotado (Brief 48p).
 * Los códigos vienen del motor (Briefs 59 y 59_fix); aquí solo se traducen.
 */

export const CLOSE_STATUS_LABELS = Object.freeze({
  sin_cierre: 'Sin cierre',
  sin_cierre_configurado: 'Sin cierre configurado',
  draft: 'En curso',
  submitted: 'Enviado',
  validated: 'Validado',
  escalated: 'Escalado',
  applied: 'Aplicado',
  cancelled: 'Cancelado',
});

export const ITEM_STATE_LABELS = Object.freeze({
  falto: 'Faltó anotar',
  no_pedido: 'No se pidió (sin existencia)',
  desconocido: 'Sin dato',
});

export const AREA_WITHOUT_CLOSE_NOTICE =
  'Esta área no tiene cierre diario activado: nadie la cuenta al cierre. Se activa en los ajustes del cierre.';

export function closeStatusLabel(status) {
  return CLOSE_STATUS_LABELS[status] || 'Sin cierre';
}

export function closeStatusTone(status) {
  if (status === 'validated') return { background: 'var(--success-soft)', color: 'var(--success)', border: 'var(--border-success)' };
  if (status === 'submitted' || status === 'escalated') {
    return { background: 'var(--warning-soft)', color: 'var(--warning)', border: 'var(--border-warning)' };
  }
  if (status === 'draft') return { background: 'var(--primary-soft)', color: 'var(--accent)', border: 'var(--border-glow)' };

  return { background: 'var(--surface-soft)', color: 'var(--text-muted)', border: 'var(--border-glass)' };
}

export function channelLabel(channel) {
  if (channel === 'chat') return 'Chat';
  if (channel === 'app') return 'App';
  if (channel === 'api') return 'Api';
  return null;
}

export function stageLabel(stage) {
  if (stage === 'draft') return 'antes de enviar';
  if (stage === 'correction') return 'corrección';
  return null;
}
