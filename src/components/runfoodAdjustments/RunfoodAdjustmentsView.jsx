import React from 'react';
import { AlertCircle, ArrowLeftRight, RefreshCw } from 'lucide-react';
import { useRunfoodAdjustments } from '../../hooks/useRunfoodAdjustments';
import RunfoodAdjustmentsHeader from './RunfoodAdjustmentsHeader';
import RunfoodSheetStatus from './RunfoodSheetStatus';
import RunfoodAdjustmentActions from './RunfoodAdjustmentActions';
import RunfoodAdjustmentLine from './RunfoodAdjustmentLine';
import RunfoodAdjustmentBlocks from './RunfoodAdjustmentBlocks';
import RunfoodMarkDialog from './RunfoodMarkDialog';

const EMPTY_ESTADOS = new Set(['lista', 'abierta', 'pasada', 'verificada']);
const ALERT_STYLE = {
  padding: '10px 12px',
  borderRadius: '10px',
  fontSize: '12px',
};
const CARD_STYLE = {
  padding: '24px',
  textAlign: 'center',
  fontSize: '13px',
};

/**
 * Más > Ajustes de RunFood: qué cambiar en RunFood según lo contado
 * (Brief 48p, vuelta 2).
 */
export default function RunfoodAdjustmentsView({ initialDate, onBack, isNativeApp }) {
  const view = useRunfoodAdjustments(initialDate, isNativeApp);

  if (!view.allowed) {
    return (
      <div className="glass-card" style={{ ...CARD_STYLE, color: 'var(--text-muted)' }}>
        Solo el dueño y la administración pueden ver los ajustes de RunFood.
      </div>
    );
  }

  const lineas = Array.isArray(view.sheet?.lineas) ? view.sheet.lineas : [];
  const showEmpty = Boolean(view.sheet) && lineas.length === 0 && EMPTY_ESTADOS.has(view.sheet.estado);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <RunfoodAdjustmentsHeader
        onBack={onBack}
        date={view.date}
        today={view.today}
        onDateChange={view.setDate}
        onRefresh={() => view.load(view.date)}
        refreshing={view.loading}
      />

      {view.loading && (
        <div className="glass-card" style={{ ...CARD_STYLE, padding: '30px', color: 'var(--text-muted)' }}>
          Cargando los ajustes de RunFood...
        </div>
      )}

      {!view.loading && view.error && (
        <div
          role="alert"
          style={{
            ...ALERT_STYLE,
            padding: '12px 14px',
            background: 'var(--error-soft)',
            border: '1px solid var(--border-error)',
            color: 'var(--error)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            {view.error}
          </span>
          <button
            type="button"
            onClick={() => view.load(view.date)}
            style={{ padding: '4px 10px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--on-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            <RefreshCw size={12} />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {!view.loading && !view.error && view.sheet && (
        <>
          <RunfoodSheetStatus sheet={view.sheet} />

          <RunfoodAdjustmentActions
            sheet={view.sheet}
            native={view.native}
            busy={view.busy}
            onSave={view.handleSave}
            onMark={view.openConfirm}
            onDownload={view.handleDownload}
          />

          {view.actionError && (
            <div role="alert" style={{ ...ALERT_STYLE, background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)' }}>
              {view.actionError}
            </div>
          )}

          {view.notice && (
            <div role="status" style={{ ...ALERT_STYLE, padding: '8px 12px', background: 'var(--success-soft)', border: '1px solid var(--border-success)', color: 'var(--success)' }}>
              {view.notice}
            </div>
          )}

          {showEmpty && (
            <div className="glass-card" style={{ ...CARD_STYLE, color: 'var(--text-subtle)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <ArrowLeftRight size={20} aria-hidden="true" />
              <span>No hay ajustes para pasar: RunFood ya coincide con lo contado.</span>
            </div>
          )}

          {!showEmpty && lineas.length > 0 && (
            <div role="list" aria-label="Ajustes de RunFood" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {lineas.map((line, index) => (
                <RunfoodAdjustmentLine
                  key={`${line.runfood_articulo_id || 'articulo'}-${index}`}
                  line={line}
                  onCopy={view.handleCopy}
                />
              ))}
            </div>
          )}

          <RunfoodAdjustmentBlocks sheet={view.sheet} />
        </>
      )}

      {view.confirmOpen && (
        <RunfoodMarkDialog
          busy={view.busy === 'mark'}
          onCancel={view.closeConfirm}
          onConfirm={view.handleMark}
        />
      )}
    </div>
  );
}
