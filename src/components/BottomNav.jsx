import React from 'react';
import { Beef, LayoutGrid, Settings, Sparkles, Wallet } from 'lucide-react';
import { canOpenCashTab, canOpenMeatTab, canOpenMoreMenu } from '../services/permissions';

const BASE_TABS = [
  { id: 'ualdo', label: 'Ualdo', icon: Sparkles },
];

const MEAT_TAB = { id: 'carnes', label: 'Carnes', icon: Beef };
const CASH_TAB = { id: 'caja', label: 'Caja', icon: Wallet };
const MORE_TAB = { id: 'mas', label: 'Más', icon: LayoutGrid };
const SETTINGS_TAB = { id: 'settings', label: 'Ajustes', icon: Settings };

/**
 * Pestañas de la barra inferior según el usuario (Brief 67p / 69p / 73p).
 * Orden: Ualdo, Carnes (si canOpenMeatTab), Caja (si canOpenCashTab),
 * Más (si canOpenMoreMenu) y Ajustes.
 * Función pura: recibe el usuario y no lee almacenamiento.
 */
export function buildTabs(user) {
  const tabs = [...BASE_TABS];

  if (canOpenMeatTab(user)) {
    tabs.push(MEAT_TAB);
  }

  if (canOpenCashTab(user)) {
    tabs.push(CASH_TAB);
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
