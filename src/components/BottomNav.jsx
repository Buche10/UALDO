import React from 'react';
import { Beef, LayoutGrid, Settings, Sparkles } from 'lucide-react';
import { ABILITIES, can } from '../services/permissions';

const BASE_TABS = [
  { id: 'ualdo', label: 'Ualdo', icon: Sparkles },
];

const AFTER_MEAT_TABS = [
  { id: 'mas', label: 'Más', icon: LayoutGrid },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

/**
 * Pestañas de la barra inferior según el usuario (Brief 67p).
 * "Carnes" va entre "Ualdo" y "Más" y solo aparece con meat.kitchen.view.
 * Función pura: recibe el usuario y no lee almacenamiento.
 */
export function buildTabs(user) {
  if (!can(user, ABILITIES.MEAT_KITCHEN_VIEW)) {
    return [...BASE_TABS, ...AFTER_MEAT_TABS];
  }

  return [...BASE_TABS, { id: 'carnes', label: 'Carnes', icon: Beef }, ...AFTER_MEAT_TABS];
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
