import React from 'react';
import DeclarationMethodRow from './DeclarationMethodRow';
import { mediosDelGrupo } from './declarationHelpers';

const GRUPO_DECORACION = 'decoracion';
const AYUDA_DECORACION = 'Lo cobrado por decoración (efectivo, tarjeta y transferencia)';

// El motor manda los grupos en minúscula ("tarjetas"); el título va con mayúscula inicial.
const conMayuscula = (texto) => (texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '');

/**
 * Bloque de un grupo de la declaración a ciegas (Brief 72p_fix). El jefe anota
 * un monto por medio individual, igual que en el papel del Libro, y el grupo
 * (Tarjetas, Transferencias, Decoración) solo sirve de título. La lista de
 * medios la manda el motor (Brief 77_fix); la app no tiene una copia.
 */
export default function DeclarationGroupBlock({ grupo, valores, onChange }) {
  const esDecoracion = grupo?.medio === GRUPO_DECORACION;
  const etiqueta = esDecoracion ? 'Decoración' : conMayuscula(grupo?.etiqueta || grupo?.medio || '');
  const medios = mediosDelGrupo(grupo);

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>
        {etiqueta}
      </h4>
      {esDecoracion && (
        <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>
          {AYUDA_DECORACION}
        </p>
      )}
      {medios.map((medio) => (
        <DeclarationMethodRow
          key={medio.medio}
          medio={medio.medio}
          etiqueta={medio.etiqueta || medio.medio}
          value={valores?.[medio.medio] ?? ''}
          onChange={onChange}
        />
      ))}
    </section>
  );
}
