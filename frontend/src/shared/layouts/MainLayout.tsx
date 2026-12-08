import { Outlet } from 'react-router-dom';
import { ToastViewport } from '../toast/ToastViewport';
import { Navbar } from './Navbar';
import { AiConciergeDrawer } from '../../features/ai/AiConciergeDrawer';
import { ConciergeProvider } from '../../features/ai/ConciergeContext';

export function MainLayout() {
    return (
        <ConciergeProvider>
            <div className="flex min-h-screen flex-col bg-[#0e0f11] text-[#f5f3ef]">
                <Navbar />
                <main className="flex-1">
                    <Outlet />
                </main>
                <footer className="border-t border-[#22242a] bg-[#0e0f11]">
                    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-[#b6b3ac] sm:flex-row sm:px-6 lg:px-8">
                        <span>© {new Date().getFullYear()} Swaply</span>
                        <span>Good finds. New beginnings.</span>
                        <span>Made for a second chance</span>
                    </div>
                </footer>
                <ToastViewport />
            </div>
            <AiConciergeDrawer />
        </ConciergeProvider>
    );
}
