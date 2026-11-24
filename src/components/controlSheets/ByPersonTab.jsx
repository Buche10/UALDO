import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, User } from 'lucide-react';
import { listActivityPeople } from '../../services/activityClient';
import { getByPerson } from '../../services/controlSheetsClient';
import { getTodayDateString, getMinOvertimeDateString } from '../../services/overtimeClient';
import ByPersonEntry from './ByPersonEntry';

/**
 * Pestaña "Por persona": lo que anotó alguien del equipo en un rango de hasta
 * 31 días, paginado con "Cargar más" (Brief 48p).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function rangeMessage(from, to) {
  if (!from || !to) return null;
  if (from > to) return 'La fecha inicial no puede ser posterior a la fecha final.';
  if (Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 > 31) {
    return 'El rango de fechas no puede superar los 31 días.';
  }
  return null;
}

export default function ByPersonTab() {
  const [people, setPeople] = useState([]);
  const [peopleError, setPeopleError] = useState(null);
  const [userId, setUserId] = useState('');
  const [from, setFrom] = useState(getMinOvertimeDateString());
  const [to, setTo] = useState(getTodayDateString());
  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const invalidRange = rangeMessage(from, to);

  useEffect(() => {
    let alive = true;
    listActivityPeople()
      .then((res) => {
        if (!alive) return;
        if (res.ok && Array.isArray(res.data)) {
          setPeople(res.data);
          setPeopleError(null);
        } else if (!res.ok) {
          setPeopleError(res.error || 'No se pudo cargar el equipo.');
        }
      })
      .catch(() => {
        if (alive) setPeopleError('No se pudo cargar el equipo.');
      });
    return () => {
      alive = false;
    };
  }, []);

  const loadPage = useCallback(async (targetPage, append) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    const res = await getByPerson(userId, from, to, targetPage);
    if (append) setLoadingMore(false);
    else setLoading(false);
    if (!res.ok) {
      setError(res.error || 'No se pudo cargar lo que anotó esta persona.');
      return;
    }
    const list = Array.isArray(res.data) ? res.data : [];
    setEntries((prev) => (append ? [...prev, ...list] : list));
    setPage(Number(res.meta?.current_page) || targetPage);
    setLastPage(Number(res.meta?.last_page) || targetPage);
  }, [userId, from, to]);

  useEffect(() => {
    setEntries([]);
    setPage(1);
    setLastPage(1);
    setError(null);
    if (!userId || invalidRange) return;
    loadPage(1, false);
  }, [userId, from, to, invalidRange, reloadKey, loadPage]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
        <div>
          <label htmlFor="sheets-person" style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '2px' }}>
            Persona
          </label>
          <select
            id="sheets-person"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            style={{ width: '100%', padding: '7px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', fontSize: '12px' }}
          >
            <option value="">Elige a una persona</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.nombre}{person.cargo_label ? ` (${person.cargo_label})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sheets-person-from" style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '2px' }}>
            Desde
          </label>
          <input
            id="sheets-person-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
            style={{ width: '100%', padding: '6px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', fontSize: '12px' }}
          />
        </div>

        <div>
          <label htmlFor="sheets-person-to" style={{ display: 'block', fontSize: '11px', color: 'var(--text-subtle)', marginBottom: '2px' }}>
            Hasta
          </label>
          <input
            id="sheets-person-to"
            type="date"
            value={to}
            max={getTodayDateString()}
            onChange={(event) => setTo(event.target.value)}
            style={{ width: '100%', padding: '6px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', fontSize: '12px' }}
          />
        </div>
      </div>

      {peopleError && <div style={{ fontSize: '12px', color: 'var(--warning)' }}>{peopleError}</div>}

      {invalidRange && (
        <div role="alert" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{invalidRange}</div>
      )}

      {!userId && !invalidRange && (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          <User size={20} aria-hidden="true" />
          <span>Elige a una persona para ver lo que anotó.</span>
        </div>
      )}

      {error && (
        <div role="alert" style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            style={{ padding: '4px 10px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--on-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            <RefreshCw size={12} />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {userId && !invalidRange && loading && (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>Cargando lo que anotó...</div>
      )}

      {userId && !invalidRange && !loading && !error && entries.length === 0 && (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '13px' }}>
          Esta persona no anotó nada en estas fechas.
        </div>
      )}

      {entries.map((entry, index) => (
        <ByPersonEntry key={`${entry.at || entry.business_date || 'entrada'}-${index}`} entry={entry} />
      ))}

      {userId && !invalidRange && page < lastPage && (
        <button
          type="button"
          onClick={() => loadPage(page + 1, true)}
          disabled={loadingMore}
          style={{ padding: '10px', borderRadius: '9999px', background: 'var(--chip-bg)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', cursor: loadingMore ? 'not-allowed' : 'pointer', fontSize: '13px' }}
        >
          {loadingMore ? 'Cargando más...' : 'Cargar más'}
        </button>
      )}
    </div>
  );
}
