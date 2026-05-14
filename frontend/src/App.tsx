import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { FileUp, FileText, Image as ImageIcon, Copy } from 'lucide-react';
import { CompressionPage } from './pages/CompressionPage';
import { ConversionPage } from './pages/ConversionPage';
import { EditingPage } from './pages/EditingPage';

const NavLink = ({ to, icon, label }: { to: string, icon: React.ReactNode, label: string }) => {
  const location = useLocation();
  const isActive = location.pathname === to || (to === '/compression' && location.pathname === '/');
  return (
    <Link to={to} className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${isActive ? 'bg-primary-100 text-primary-700' : 'hover:bg-slate-100 text-slate-700'}`}>
      {icon}
      <span className="font-semibold">{label}</span>
    </Link>
  );
};

function Sidebar() {
  return (
    <aside className="w-64 bg-white border-r border-slate-200 p-6 flex flex-col gap-8 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="bg-primary-600 text-white p-2 rounded-lg">
          <Copy size={24} />
        </div>
        <h1 className="text-xl font-bold text-slate-800">Doc Utility</h1>
      </div>
      
      <nav className="flex flex-col gap-2">
        <NavLink to="/compression" icon={<FileUp size={20} />} label="Compression" />
        <NavLink to="/conversion" icon={<FileText size={20} />} label="Conversion" />
        <NavLink to="/editing" icon={<ImageIcon size={20} />} label="Editing" />
      </nav>
    </aside>
  );
}

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-slate-50 text-slate-800 flex">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          <div className="p-10 max-w-5xl mx-auto">
            <Routes>
              <Route path="/" element={<Navigate to="/compression" replace />} />
              <Route path="/compression" element={<CompressionPage />} />
              <Route path="/conversion" element={<ConversionPage />} />
              <Route path="/editing" element={<EditingPage />} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}

export default App;
