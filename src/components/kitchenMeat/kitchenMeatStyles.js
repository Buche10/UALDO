/**
 * Estilos de la pestaña Carnes (Brief 67p).
 * Colores solo por variables CSS de la marca, botones en pastilla y
 * objetivos táctiles de al menos 44 px.
 */

export const pillButton = {
  minHeight: 44,
  padding: '10px 20px',
  borderRadius: '9999px',
  border: 'none',
  background: 'var(--accent)',
  color: 'var(--on-primary)',
  fontFamily: 'var(--font-body)',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
};

export const secondaryButton = {
  ...pillButton,
  background: 'var(--surface-soft)',
  color: 'var(--accent)',
  border: '1px solid var(--border-glass)',
};

export const disabledButton = {
  opacity: 0.55,
  cursor: 'not-allowed',
};

export const inputBase = {
  minHeight: 44,
  padding: '8px 12px',
  borderRadius: '12px',
  border: '1px solid var(--border-glass)',
  background: 'var(--surface-soft)',
  color: 'var(--text-main)',
  fontFamily: 'var(--font-body)',
  fontSize: '14px',
  outline: 'none',
};

export const labelBase = {
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--text-main)',
};

export const cardBase = {
  padding: '14px',
  borderRadius: '14px',
  border: '1px solid var(--border-glass)',
  background: 'var(--bg-card)',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

export const alertBase = {
  padding: '10px 12px',
  borderRadius: '12px',
  fontSize: '12px',
  lineHeight: 1.5,
  color: 'var(--text-main)',
};

export const warningAlert = {
  ...alertBase,
  background: 'var(--warning-soft)',
  border: '1px solid var(--border-warning)',
};

export const successAlert = {
  ...alertBase,
  background: 'var(--success-soft)',
  border: '1px solid var(--border-success)',
};

export const errorAlert = {
  ...alertBase,
  background: 'var(--error-soft)',
  border: '1px solid var(--border-error)',
};

export const mutedText = {
  margin: 0,
  fontSize: '12px',
  color: 'var(--text-muted)',
  lineHeight: 1.5,
};

/**
 * Capa de los diálogos de Carnes: por encima de la barra inferior (`.bottom-nav`,
 * z-index 100 en `src/styles/main.css`). Brief 71p_fix.
 */
export const DIALOG_Z_INDEX = 200;
