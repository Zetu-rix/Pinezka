import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Leaf, LockKeyhole, LogOut, MapPin, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import '../../../css/pinezka-settings.css';

const sections = [
    { href: '/settings/profile', label: 'Mój profil', icon: UserRound },
    { href: '/settings/password', label: 'Bezpieczeństwo', icon: LockKeyhole },
];

export default function SettingsLayout({ children }: { children: ReactNode }) {
    const { props: { auth }, url } = usePage<SharedData>();
    const currentPath = url.split('?')[0];
    const initials = auth.user.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0] ?? '').join('').toLocaleUpperCase('pl');

    return (
        <main className="pn-settings">
            <header className="pn-settings-header">
                <div className="pn-settings-header-inner">
                    <Link href={route('dashboard')} className="pn-settings-logo" aria-label="Pinezka – wróć do mapy">
                        <MapPin size={28} aria-hidden="true" />
                        <span>pinezka<span>.</span></span>
                    </Link>
                    <Link href={route('dashboard')} className="pn-settings-back">
                        <ArrowLeft size={17} aria-hidden="true" /> Wróć do mapy
                    </Link>
                </div>
            </header>
            <div className="pn-settings-container">
                <div className="pn-settings-heading">
                    <span className="pn-settings-eyebrow">TWOJE KONTO</span>
                    <h1>Ustawienia konta</h1>
                    <p>Zarządzaj swoim profilem i bezpieczeństwem.</p>
                </div>
                <div className="pn-settings-grid">
                    <aside className="pn-settings-sidebar">
                        <div className="pn-settings-identity">
                            <span className="pn-settings-avatar" aria-hidden="true">{initials || '?'}</span>
                            <div><strong>{auth.user.name}</strong><small>{auth.user.email}</small></div>
                        </div>
                        <nav aria-label="Ustawienia konta">
                            {sections.map(({ href, label, icon: Icon }) => (
                                <Link key={href} href={href} className="pn-settings-nav-item" aria-current={currentPath === href ? 'page' : undefined}>
                                    <Icon size={19} aria-hidden="true" /> {label}
                                </Link>
                            ))}
                            <Link href={route('logout')} method="post" as="button" className="pn-settings-nav-item pn-settings-logout">
                                <LogOut size={19} aria-hidden="true" /> Wyloguj się
                            </Link>
                        </nav>
                    </aside>
                    <div className="pn-settings-content">{children}</div>
                </div>
                <footer className="pn-settings-footer"><Leaf size={15} aria-hidden="true" /> Małe odkrycia. Wielkie wspomnienia.</footer>
            </div>
        </main>
    );
}
