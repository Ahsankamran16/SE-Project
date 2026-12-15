import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, SlidersHorizontal, UserPlus } from 'lucide-react';

// Wraps every /owner/* page with the Business Owner sub-navigation.
export default function OwnerLayout() {
  const cls = ({ isActive }) => (isActive ? 'active' : undefined);
  return (
    <>
      <nav className="subnav" aria-label="Business Owner">
        <NavLink to="/owner" end className={cls}><LayoutDashboard size={16} />Dashboard</NavLink>
        <NavLink to="/owner/score-config" className={cls}><SlidersHorizontal size={16} />Score configuration</NavLink>
        <NavLink to="/owner/staff" className={cls}><UserPlus size={16} />Staff accounts</NavLink>
      </nav>
      <Outlet />
    </>
  );
}
