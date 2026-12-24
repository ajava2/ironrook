import { useEffect, useState, type ComponentType } from 'react';
import { CoachView } from './features/coach/CoachView';
import { NutritionView } from './features/nutrition/NutritionView';
import { Avatar, PeopleSheet } from './features/people/PeopleSheet';
import { ProgressView } from './features/progress/ProgressView';
import { SettingsView } from './features/settings/SettingsView';
import { TodayView } from './features/today/TodayView';
import { RestTimerDock } from './features/workout/RestTimerDock';
import { WorkoutView } from './features/workout/WorkoutView';
import { useAppData } from './state/AppData';
import { useEngelsRetry } from './state/useEngels';
import { IconBack, IconChart, IconDumbbell, IconFood, IconGear, IconHome, IconSpark } from './ui/icons';

type Tab = 'today' | 'workout' | 'nutrition' | 'coach' | 'progress';
type Route = Tab | 'settings';

const TABS: { id: Tab; label: string; icon: ComponentType<{ size?: number }> }[] = [
  { id: 'today', label: 'Hoy', icon: IconHome },
  { id: 'workout', label: 'Entreno', icon: IconDumbbell },
  { id: 'nutrition', label: 'Nutrición', icon: IconFood },
  { id: 'progress', label: 'Progreso', icon: IconChart },
  { id: 'coach', label: 'Coach', icon: IconSpark },
];

/** La ruta vive en el hash: funciona en GitHub Pages sin reescrituras y el botón atrás del móvil la respeta. */
function readRoute(): Route {
  // Lo que va tras la barra es cosa de la pantalla: `nutrition/add` abre el buscador.
  const hash = window.location.hash.replace('#', '').split('/')[0];
  if (hash === 'settings') return 'settings';
  return TABS.some((t) => t.id === hash) ? (hash as Tab) : 'today';
}

function navigate(route: Route) {
  window.location.hash = route;
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute);
  const { person } = useAppData();
  useEngelsRetry();
  const [choosing, setChoosing] = useState(false);
  const [lastTab, setLastTab] = useState<Tab>('today');

  useEffect(() => {
    if (route !== 'settings') setLastTab(route);
  }, [route]);

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const inSettings = route === 'settings';
  const title = inSettings ? 'Ajustes' : TABS.find((t) => t.id === route)!.label;

  return (
    <div className="app">
      <header className="topbar">
        <div className="lead">
          {inSettings && (
            <button className="icon-btn" aria-label="Volver" onClick={() => navigate(lastTab)}>
              <IconBack />
            </button>
          )}
          <h1>{title}</h1>
        </div>
        <div className="tools">
          <button className="icon-btn" aria-label={`Cambiar de persona. Ahora: ${person.name}`} onClick={() => setChoosing(true)}>
            <Avatar person={person} />
          </button>
          {!inSettings && (
            <button className="icon-btn" aria-label="Ajustes" onClick={() => navigate('settings')}>
              <IconGear />
            </button>
          )}
        </div>
      </header>

      <main className="view" key={route}>
        {route === 'today' && <TodayView />}
        {route === 'workout' && <WorkoutView />}
        {route === 'nutrition' && <NutritionView />}
        {route === 'coach' && <CoachView />}
        {route === 'progress' && <ProgressView />}
        {route === 'settings' && <SettingsView />}
      </main>

      <RestTimerDock />
      {choosing && <PeopleSheet onClose={() => setChoosing(false)} />}

      <nav className="bottom-nav" aria-label="Secciones">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-current={route === id ? 'page' : undefined} onClick={() => navigate(id)}>
            <span className="icon-pill">
              <Icon size={22} />
            </span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
