import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { getUser } from '../../services/auth';
import { can, ABILITIES } from '../../services/permissions';
import { getSheetDay } from '../../services/controlSheetsClient';
import { getTodayDateString } from '../../services/overtimeClient';
import ControlSheetsTopBar from './ControlSheetsTopBar';
import ControlSheetCloseHeader from './ControlSheetCloseHeader';
import ControlSheetItemRow from './ControlSheetItemRow';
import ControlSheetPendingLists from './ControlSheetPendingLists';
import ControlSheetHistoryPanel from './ControlSheetHistoryPanel';
import ByPersonTab from './ByPersonTab';

/**
 * Más > Planillas: lo que anotó el equipo por día y planilla, y lo que anotó
 * cada persona (Brief 48p, vuelta 1).
 */
export default function ControlSheetsView({ onBack }) {
  const today = getTodayDateString();
  const user = getUser();
  const allowed = can(user, ABILITIES.INVENTORY_SHEETS_REVIEW);

  const [date, setDate] = useState(today);
  const [tab, setTab] = useState('sheets');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState('');
  const [history, setHistory] = useState(null);

  const load = useCallback(async (dateToLoad) => {
    setLoading(true);
    setError(null);
    const res = await getSheetDay(dateToLoad);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'No se pudo cargar lo anotado en las planillas.');
      return;
    }
    setReport(res.data);
  }, []);

  useEffect(() => {
    if (allowed) load(date);
  }, [allowed, date, load]);

  if (!allowed) {
    return (
      <div className="glass-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        Solo el dueño y la administración pueden ver lo que anotó el equipo.
      </div>
    );
  }

  const sheets = report?.sheets || [];
  const active = sheets.find((sheet) => sheet.sheet?.code === selected) || sheets[0] || null;
  const activeIsEmpty = active ? active.anotados_count === 0 : false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <ControlSheetsTopBar onBack={onBack} date={date} today={today} onDateChange={setDate} />

      <div role="tablist" aria-label="Vistas de planillas" style={{ display: 'flex', gap: '6px', background: 'var(--chip-bg)', padding: '4px', borderRadius: '9999px', border: '1px solid var(--border-glass)', alignSelf: 'flex-start' }}>
        {[
          { id: 'sheets', label: 'Planillas' },
          { id: 'person', label: 'Por persona' },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={tab === option.id}
            onClick={() => setTab(option.id)}
            style={{
              padding: '6px 14px',
              borderRadius: '9999px',
              border: 'none',
              background: tab === option.id ? 'var(--primary)' : 'transparent',
              color: tab === option.id ? 'var(--on-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {tab === 'person' ? (
        <div role="tabpanel">
          <ByPersonTab />
        </div>
      ) : (
        <div role="tabpanel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {loading && (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>Cargando lo anotado...</div>
          )}

          {!loading && error && (
            <div role="alert" style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertCircle size={14} />
                {error}
              </span>
              <button
                type="button"
                onClick={() => load(date)}
                style={{ padding: '4px 10px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--on-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <RefreshCw size={12} />
                <span>Reintentar</span>
              </button>
            </div>
          )}

          {!loading && !error && sheets.length === 0 && (
            <div className="glass-card" style={{ padding: '30px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px' }}>
              No hay planillas activas para esta fecha.
            </div>
          )}

          {!loading && !error && sheets.length > 0 && (
            <>
              <div role="tablist" aria-label="Planillas del área" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {sheets.map((sheet) => {
                  const isActive = active === sheet;
                  return (
                    <button
                      key={sheet.sheet?.code || sheet.sheet?.name}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelected(sheet.sheet?.code || '')}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '9999px',
                        border: `1px solid ${isActive ? 'var(--primary)' : 'var(--border-glass)'}`,
                        background: isActive ? 'var(--primary-soft)' : 'var(--bg-card)',
                        color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {sheet.sheet?.name || sheet.sheet?.code || 'Planilla'}
                    </button>
                  );
                })}
              </div>

              {active && (
                <ControlSheetCloseHeader sheet={active} date={report?.date || date} />
              )}

              {active && activeIsEmpty && (
                <div className="glass-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px' }}>
                  Nadie anotó en esta planilla ese día.
                </div>
              )}

              {active && !activeIsEmpty && active.sections.map((section, sectionIndex) => (
                <div key={`${section.name}-${sectionIndex}`} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <h4 style={{ margin: '4px 0 0 0', fontSize: '13px', fontWeight: 700, color: 'var(--accent)' }}>{section.name || 'Sin sección'}</h4>
                  {section.items.map((item) => (
                    <ControlSheetItemRow
                      key={item.item_id}
                      item={item}
                      onOpen={active.close?.count_id ? () => setHistory({ countId: active.close.count_id, item }) : null}
                    />
                  ))}
                </div>
              ))}

              {active && <ControlSheetPendingLists sheet={active} />}
            </>
          )}
        </div>
      )}

      {history && (
        <ControlSheetHistoryPanel
          countId={history.countId}
          item={history.item}
          onClose={() => setHistory(null)}
        />
      )}
    </div>
  );
}
