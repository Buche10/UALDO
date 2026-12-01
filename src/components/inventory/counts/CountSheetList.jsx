import React from 'react';
import CountSheetRow from './CountSheetRow';
import { isBlankOverSaved } from '../../../hooks/countSheetLines';
import { formatQuantity } from '../../../services/quantityFormat';

/**
 * Lista del conteo agrupada por planilla y sección, con selector de planilla
 * cuando el área tiene más de una (Brief 48p). Sin planillas, o si la llamada
 * falló, muestra la lista plana de siempre.
 */

function savedNotice(entry) {
  if (!isBlankOverSaved(entry)) return null;
  return `Ya hay ${formatQuantity(entry.initial_saved_qty)} guardada en el motor. Para corregirla, escribe la cantidad correcta (0 si no hay).`;
}

function SheetSelector({ sheets, value, onChange, sheetPending = {} }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <label htmlFor="count-sheet-selector" style={{ fontSize: '11px', color: 'var(--text-subtle)' }}>
        Planilla
      </label>
      <select
        id="count-sheet-selector"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{
          flex: 1,
          padding: '6px 10px',
          borderRadius: '9999px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-glass)',
          color: 'var(--text-main)',
          fontSize: '12px',
        }}
      >
        {sheets.map((sheet) => {
          const pending = Number(sheetPending?.[sheet.code]) || 0;
          const name = sheet.name || sheet.code || 'Planilla';
          return (
            <option key={sheet.code || sheet.id} value={sheet.code || ''}>
              {pending > 0 ? `${name} (${pending} sin contar)` : name}
            </option>
          );
        })}
      </select>
    </div>
  );
}

export default function CountSheetList({
  items = [],
  sections = null,
  areaSheets = [],
  selectedSheet = '',
  onSelectSheet,
  locationKey,
  quantities = {},
  sheetPending = {},
  searching = false,
  showSystemQty,
  lineErrors = {},
  readOnly = false,
  editableItemIds = null,
  onChange,
}) {
  const visibleSections = sections
    ? sections.filter(
      (section) => searching || section.key === 'otros' || section.sheetCode === selectedSheet
    )
    : null;

  const renderRow = (item) => {
    const rowReadOnly = readOnly || (editableItemIds !== null && !editableItemIds.has(item.id));
    return (
      <CountSheetRow
        key={item.id}
        item={item}
        locationKey={locationKey}
        countedValue={quantities[item.id]?.counted_quantity ?? ''}
        showSystemQty={showSystemQty}
        error={lineErrors[item.id]}
        notice={savedNotice(quantities[item.id])}
        onChange={rowReadOnly ? undefined : onChange}
        readOnly={rowReadOnly}
      />
    );
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
      {areaSheets.length > 1 && !searching && (
        <SheetSelector
          sheets={areaSheets}
          value={selectedSheet}
          onChange={onSelectSheet}
          sheetPending={sheetPending}
        />
      )}

      {visibleSections === null
        ? items.map(renderRow)
        : visibleSections.map((section) => (
          <div key={section.key} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
              style={{
                marginTop: '4px',
                padding: '4px 2px',
                borderBottom: '1px solid var(--border-glass)',
                fontSize: '12px',
                fontWeight: 700,
                color: 'var(--accent)',
              }}
            >
              {searching && section.sheetName && (
                <span
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-subtle)',
                    marginBottom: '2px',
                  }}
                >
                  {section.sheetName}
                </span>
              )}
              {section.name}
            </div>
            {section.items.map(renderRow)}
          </div>
        ))}
    </div>
  );
}
