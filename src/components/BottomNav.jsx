import React from 'react';
import { Beef, LayoutGrid, Settings, Sparkles } from 'lucide-react';
import { ABILITIES, can, canOpenMoreMenu } from '../services/permissions';

const BASE_TABS = [
  { id: 'ualdo', label: 'Ualdo', icon: Sparkles },
];

const MEAT_TAB = { id: 'carnes', label: 'Carnes', icon: Beef };
const MORE_TAB = { id: 'mas', label: 'Más', icon: LayoutGrid };
const SETTINGS_TAB = { id: 'settings', label: 'Ajustes', icon: Settings };

/**
 * Pestañas de la barra inferior según el usuario (Brief 67p / 69p).
 * "Carnes" va entre "Ualdo" y "Más" y solo aparece con meat.kitchen.view.
 * El personal de base (kitchen_staff, lounge_staff y staff) trabaja solo con el
 * chat de Ualdo: ve Ualdo, Carnes si tiene el permiso y Ajustes; no ve "Más".
 * El resto ve la barra completa de hoy.
 * Función pura: recibe el usuario y no lee almacenamiento.
 */
export function buildTabs(user) {
  const tabs = [...BASE_TABS];

  if (can(user, ABILITIES.MEAT_KITCHEN_VIEW)) {
    tabs.push(MEAT_TAB);
  }

  if (canOpenMoreMenu(user)) {
    tabs.push(MORE_TAB);
  }

  return [...tabs, SETTINGS_TAB];
}

export default function BottomNav({ activeTab, setActiveTab, user = null }) {
  const tabs = buildTabs(user);

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            className={`nav-item ${isActive ? 'active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
