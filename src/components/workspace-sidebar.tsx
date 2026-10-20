'use client';
import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  CalendarRange,
  Users,
  Activity,
  Settings,
  ChevronDown,
  ArrowUpRight,
  X,
  LogOut,
  Heart,
} from 'lucide-react';
import { Logo, Avatar } from '@/components/ui/primitives';
import { api } from '@/lib/api';
import type { Circle, CircleData } from '@/types/domain';
const nav = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarRange },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'members', label: 'Your circle', icon: Users },
  { id: 'activity', label: 'Activity', icon: Activity },
];
export function WorkspaceSidebar({
  mobile,
  setMobile,
  demo,
  circles,
  data,
  view,
  navigate,
  person,
  onError,
}: {
  mobile: boolean;
  setMobile: (v: boolean) => void;
  demo: boolean;
  circles: Circle[];
  data: CircleData | null;
  view: string;
  navigate: (v: string) => void;
  person: string;
  onError: (v: string) => void;
}) {
  const router = useRouter();
  const narrow = useSyncExternalStore(
    (callback) => {
      const q = matchMedia('(max-width:800px)');
      q.addEventListener('change', callback);
      return () => q.removeEventListener('change', callback);
    },
    () => matchMedia('(max-width:800px)').matches,
    () => false,
  );
  return (
    <aside inert={narrow && !mobile} className={`sidebar ${mobile ? 'is-open' : ''}`}>
      <Link href={demo ? '/demo' : '/dashboard'} aria-label="CareCircle home">
        <Logo />
      </Link>
      <button
        className="icon-btn mobile-close"
        onClick={() => setMobile(false)}
        aria-label="Close navigation"
      >
        <X size={20} />
      </button>
      <div className="circle-selector">
        <span className="circle-icon">
          <Heart size={18} />
        </span>
        <div>
          <small>Your care circle</small>
          <select
            aria-label="Switch care circle"
            value={data?.circle.id || ''}
            onChange={(e) => {
              if (!demo) router.push(`/circles/${e.target.value}`);
            }}
          >
            {!circles.length && <option value="">Create your first circle</option>}
            {circles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <ChevronDown size={14} />
      </div>
      <div className="nav-caption">YOUR SHARED SPACE</div>
      <nav aria-label="Main navigation">
        {nav.map((n) => (
          <button
            key={n.id}
            className={`nav-item ${view === n.id ? 'active' : ''}`}
            aria-current={view === n.id ? 'page' : undefined}
            onClick={() => navigate(n.id)}
          >
            <n.icon size={19} />
            <span>{n.label}</span>
            {n.id === 'tasks' && data && (
              <small>
                {data.tasks.filter((t) => !['completed', 'cancelled'].includes(t.status)).length}
              </small>
            )}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <span className="little-flower" aria-hidden="true">
            ✳
          </span>
          <h3>Better, together.</h3>
          <p>
            Invite your family.
            <br />
            Make room for a little help.
          </p>
          <button onClick={() => navigate('members')}>
            Grow your circle <ArrowUpRight size={14} />
          </button>
        </div>
        <button
          className={`nav-item ${view === 'settings' ? 'active' : ''}`}
          onClick={() => navigate('settings')}
        >
          <Settings size={18} /> Settings
        </button>
        <div className="sidebar-user">
          <Avatar name={person} />
          <div>
            <strong>{person}</strong>
            <small>{demo ? 'Fictional demo account' : 'Your personal account'}</small>
          </div>
          <button
            className="icon-btn"
            aria-label={demo ? 'Exit demo' : 'Sign out'}
            onClick={async () => {
              if (!demo) {
                try {
                  await api('auth/logout', 'POST', {});
                } catch (e) {
                  onError(e instanceof Error ? e.message : 'Unable to sign out.');
                  return;
                }
              }
              window.location.assign('/');
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
