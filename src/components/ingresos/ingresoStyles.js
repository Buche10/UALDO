/**
 * Estilos compartidos de la pantalla de ingresos (Brief 63p).
 * Solo variables CSS de la marca, botones pastilla y Poppins.
 */

export const ALERT_STYLE = { padding: '10px 12px', borderRadius: '10px', fontSize: '12px' };
export const ERROR_ALERT = { ...ALERT_STYLE, background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)' };
export const SUCCESS_ALERT = { ...ALERT_STYLE, background: 'var(--success-soft)', border: '1px solid var(--border-success)', color: 'var(--success)' };
export const CARD = { padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' };
export const CENTER_CARD = { padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' };
export const TITLE = { margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-main)' };
export const MUTED = { margin: 0, fontSize: '12px', color: 'var(--text-muted)' };
export const LABEL = { display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' };
export const INPUT = {
  width: '100%',
  padding: '10px',
  borderRadius: '10px',
  border: '1px solid var(--border-glass)',
  background: 'var(--bg-dark)',
  color: 'var(--text-main)',
  fontSize: '13px',
  boxSizing: 'border-box',
};
export const DATE_INPUT = {
  padding: '6px',
  borderRadius: '8px',
  background: 'var(--bg-card)',
  border: '1px solid var(--border-glass)',
  color: 'var(--text-main)',
  fontSize: '12px',
};
export const FIELD_ERROR = { fontSize: '11px', color: 'var(--error)', marginTop: '4px', display: 'block' };
export const TABS = {
  display: 'flex',
  gap: '6px',
  background: 'var(--chip-bg)',
  padding: '4px',
  borderRadius: '9999px',
  border: '1px solid var(--border-glass)',
  alignSelf: 'flex-start',
  flexWrap: 'wrap',
};

const PILL = {
  padding: '8px 14px',
  borderRadius: '9999px',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  border: 'none',
};
export const PILL_PRIMARY = { ...PILL, background: 'var(--primary)', color: 'var(--on-primary)' };
export const PILL_SOFT = { ...PILL, background: 'var(--chip-bg)', color: 'var(--text-main)', border: '1px solid var(--border-glass)' };
export const PILL_DANGER = { ...PILL, background: 'var(--error)', color: 'var(--on-primary)' };
export const PILL_GHOST = { ...PILL, background: 'none', color: 'var(--error)', padding: '4px 8px' };

export const disabledStyle = (disabled) => ({
  opacity: disabled ? 0.6 : 1,
  cursor: disabled ? 'not-allowed' : 'pointer',
});

export const tabStyle = (active) => ({
  padding: '6px 14px',
  borderRadius: '9999px',
  border: 'none',
  background: active ? 'var(--primary)' : 'transparent',
  color: active ? 'var(--on-primary)' : 'var(--text-muted)',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
});

export const OVERLAY = {
  position: 'fixed',
  inset: 0,
  background: 'var(--overlay)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '18px',
  zIndex: 60,
};
export const DIALOG = { width: '100%', maxWidth: '420px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' };
export const CLOSE_BUTTON = {
  background: 'none',
  border: 'none',
  color: 'var(--text-muted)',
  cursor: 'pointer',
  display: 'flex',
  padding: '2px',
};
export const ACTIONS = { display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' };
