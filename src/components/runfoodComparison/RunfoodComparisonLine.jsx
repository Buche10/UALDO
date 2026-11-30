import React, { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { formatQuantity } from '../../services/quantityFormat';

const LOCATION_LABELS = {
  kitchen: 'Cocina',
  lounge: 'Salón',
  warehouse: 'Bodega',
};

function formatDiff(diferencia) {
  if (diferencia === null || diferencia === undefined) return '0';
  const num = Number(diferencia);
  const formatted = formatQuantity(diferencia);
  return num > 0 ? `+${formatted}` : formatted;
}

/** Tarjeta de una discrepancia contra RunFood con acciones de dueño (Brief 65p). */
export default function RunfoodComparisonLine({ line, busy = false, onDecide }) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [nota, setNota] = useState('');

  const isSobra = line.sentido === 'sobra';
  const badgeStyle = {
    padding: '2px 8px',
    borderRadius: '9999px',
    fontSize: '11px',
    fontWeight: 600,
    background: isSobra ? 'var(--success-soft)' : 'var(--error-soft)',
    color: isSobra ? 'var(--success)' : 'var(--error)',
  };

  const canAccept = line.decision !== 'aceptada';
  const canRecount = line.decision !== 'aceptada' && line.decision !== 'reconteo';

  const handleRecount = () => {
    onDecide(line.id, 'reconteo', nota.trim() || null);
    setNoteOpen(false);
    setNota('');
  };

  return (
    <div className="glass-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
        <div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>
            {line.nombre || line.descripcion || 'Insumo'}
          </div>
          {line.descripcion && line.nombre && (
            <div style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>{line.descripcion}</div>
          )}
        </div>
        <span style={badgeStyle}>
          {isSobra ? 'Sobra' : 'Falta'} {formatDiff(line.diferencia)}
        </span>
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-main)' }}>
        <span>
          Contado: <strong>{formatQuantity(line.contado)} {line.unidad || ''}</strong>
        </span>
        <span>
          RunFood: <strong>{formatQuantity(line.runfood)}</strong>
        </span>
      </div>

      {Array.isArray(line.areas) && line.areas.length > 0 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {line.areas.map((area, idx) => (
            <span
              key={`${area.location}-${idx}`}
              style={{
                fontSize: '11px',
                padding: '3px 8px',
                borderRadius: '9999px',
                background: 'var(--chip-bg)',
                color: 'var(--text-muted)',
              }}
            >
              {LOCATION_LABELS[area.location] || area.location}: {formatQuantity(area.counted_quantity)}
              {area.counted_by_name ? ` (${area.counted_by_name})` : ''}
            </span>
          ))}
        </div>
      )}

      {line.decision && (
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          <strong>{line.decision === 'aceptada' ? 'Aceptada' : 'Reconteo pedido'}</strong>
          {line.decided_by_name ? ` por ${line.decided_by_name}` : ''}
          {line.nota ? ` — ${line.nota}` : ''}
        </div>
      )}

      {(canAccept || canRecount) && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {canAccept && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecide(line.id, 'aceptada', null)}
              className="btn-primary"
              style={{
                padding: '7px 12px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                opacity: busy ? 0.6 : 1,
              }}
            >
              <Check size={13} aria-hidden="true" />
              <span>Aceptar lo contado</span>
            </button>
          )}
          {canRecount && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setNoteOpen((prev) => !prev)}
              style={{
                padding: '7px 12px',
                borderRadius: '9999px',
                border: '1px solid var(--border-glass)',
                background: 'var(--chip-bg)',
                color: 'var(--text-main)',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.6 : 1,
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Pedir reconteo</span>
            </button>
          )}
        </div>
      )}

      {noteOpen && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            value={nota}
            maxLength={255}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Nota opcional para el equipo..."
            style={{
              flex: '1 1 180px',
              padding: '7px 10px',
              borderRadius: '10px',
              border: '1px solid var(--border-glass)',
              background: 'var(--bg-input)',
              color: 'var(--text-main)',
              fontSize: '12px',
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleRecount}
            className="btn-primary"
            style={{ padding: '7px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600 }}
          >
            Enviar reconteo
          </button>
        </div>
      )}
    </div>
  );
}
