import { NavLink, Outlet } from 'react-router-dom';
import { FilePlus2, FolderOpen, LayoutDashboard } from 'lucide-react';

// Wraps every /customer/* page with the customer sub-navigation.
export default function CustomerLayout() {
  const cls = ({ isActive }) => (isActive ? 'active' : undefined);
  return (
    <>
      <nav className="subnav" aria-label="Customer">
        <NavLink to="/customer" end className={cls}><LayoutDashboard size={16} />Dashboard</NavLink>
        <NavLink to="/customer/applications" className={cls}><FolderOpen size={16} />My applications</NavLink>
        <NavLink to="/customer/apply" className={cls}><FilePlus2 size={16} />New application</NavLink>
      </nav>
      <Outlet />
    </>
  );
}
