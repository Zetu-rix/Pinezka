import { Link } from '@inertiajs/react';
import { ArrowLeft, Leaf, MapPin } from 'lucide-react';
import '../../../css/entry.css';

interface AuthLayoutProps {
    children: React.ReactNode;
    name?: string;
    title?: string;
    description?: string;
}
export default function AuthSimpleLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <main className="pn-entry pn-auth">
            <aside className="pn-auth-story">
                <Link href={route('home')} className="pn-entry-logo">
                    <MapPin size={26} />
                    pinezka<span>.</span>
                </Link>
                <div>
                    <span className="pn-entry-eyebrow">TWOJA MAPA WSPOMNIEŃ</span>
                    <h2>
                        Niektóre miejsca
                        <br />
                        zostają z nami.
                    </h2>
                    <p>Zapisz ich więcej. Ulubiony zakątek, dobry spacer, widok, którym chcesz się podzielić.</p>
                    <div className="pn-auth-line">
                        <span />
                        <span />
                        <span />
                        <MapPin size={32} />
                    </div>
                </div>
                <small>
                    <Leaf size={14} />
                    Małe odkrycia. Wielkie wspomnienia.
                </small>
            </aside>
            <section className="pn-auth-form">
                <Link href={route('home')} className="pn-entry-back">
                    <ArrowLeft size={15} />
                    Strona główna
                </Link>
                <div className="pn-auth-content">
                    <span className="pn-entry-eyebrow">DOBRZE CIĘ WIDZIEĆ</span>
                    <h1>{title}</h1>
                    <p className="pn-auth-description">{description}</p>
                    {children}
                </div>
            </section>
        </main>
    );
}
