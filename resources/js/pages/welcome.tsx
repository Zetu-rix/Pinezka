import type { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowUpRight, Leaf, LockKeyhole, MapPin, Route, Users } from 'lucide-react';
import '../../css/entry.css';

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const destination = auth.user ? '/dashboard' : '/register';
    return (
        <div className="pn-entry pn-home">
            <Head title="Twoje miejsca i trasy" />
            <header className="pn-home-header">
                <Link href="/" className="pn-entry-logo">
                    <MapPin size={26} />
                    pinezka<span>.</span>
                </Link>
                <nav aria-label="Nawigacja strony głównej">
                    {auth.user ? (
                        <Link href="/dashboard" className="pn-entry-primary">
                            Moja mapa <ArrowUpRight size={16} />
                        </Link>
                    ) : (
                        <>
                            <Link href="/login">Zaloguj się</Link>
                            <Link href="/register" className="pn-entry-primary">
                                Załóż konto <ArrowUpRight size={16} />
                            </Link>
                        </>
                    )}
                </nav>
            </header>
            <main>
                <section className="pn-home-hero">
                    <div className="pn-home-copy">
                        <span className="pn-entry-eyebrow">TWOJA MAPA WSPOMNIEŃ</span>
                        <h1>
                            Dobre miejsca.
                            <br />
                            <em>Twoje historie.</em>
                        </h1>
                        <p>Zachowaj ulubione zakątki, ułóż własne trasy i pokaż znajomym miejsca, do których warto wrócić.</p>
                        <Link className="pn-entry-primary" href={destination}>
                            {auth.user ? 'Otwórz moją mapę' : 'Zacznij odkrywać'}
                            <ArrowUpRight size={18} />
                        </Link>
                        <small>
                            <LockKeyhole size={13} />
                            Ty decydujesz, komu udostępniasz swoje miejsca.
                        </small>
                    </div>
                    <div className="pn-home-art" aria-hidden="true">
                        <svg viewBox="0 0 540 470" fill="none">
                            <rect width="540" height="470" rx="25" fill="#e6ecdc" />
                            <path d="M360 -30C500 75 250 130 345 255S530 355 440 500" stroke="#bdced0" strokeWidth="64" />
                            <path
                                d="M-20 100L570 210M-30 320L590 80M70 -20L180 500M240 -20L355 500M-20 410L570 290"
                                stroke="#fffdf5"
                                strokeWidth="18"
                            />
                            <path
                                d="M-20 100L570 210M-30 320L590 80M70 -20L180 500M240 -20L355 500M-20 410L570 290"
                                stroke="#d5dbc8"
                                strokeWidth="1"
                            />
                            <path d="M158 332L230 231L405 168" stroke="#718b60" strokeWidth="4" strokeDasharray="8 9" />
                            <circle cx="100" cy="180" r="39" fill="#c7d8b5" />
                            <circle cx="424" cy="355" r="50" fill="#cfddba" />
                            {[
                                [158, 332],
                                [230, 231],
                                [405, 168],
                            ].map(([x, y], i) => (
                                <g key={i} transform={`translate(${x - 18} ${y - 40})`}>
                                    <path
                                        d="M18 45S0 26 0 18a18 18 0 1 1 36 0c0 8-18 27-18 27Z"
                                        fill={i === 1 ? '#cc9362' : '#38664c'}
                                        stroke="white"
                                        strokeWidth="3"
                                    />
                                    <circle cx="18" cy="17" r="5" fill="white" />
                                </g>
                            ))}
                        </svg>
                        <div className="pn-home-map-note">
                            <span>
                                <Leaf size={20} />
                            </span>
                            <div>
                                <strong>Twoje kolejne odkrycie</strong>
                                <small>Jedna pinezka od nowej historii.</small>
                            </div>
                        </div>
                    </div>
                </section>
                <section className="pn-home-features" aria-label="Co możesz zrobić w Pinezce">
                    {[
                        { icon: MapPin, title: 'Zachowuj miejsca', text: 'Dodawaj pinezki, własne nazwy, opisy i zdjęcia.' },
                        { icon: Route, title: 'Układaj swoje trasy', text: 'Zaznaczaj punkty na mapie i zmieniaj ich kolejność.' },
                        { icon: Users, title: 'Dziel się odkryciami', text: 'Udostępniaj miejsca i trasy wybranym znajomym.' },
                    ].map(({ icon: Icon, title, text }) => (
                        <article key={title}>
                            <span>
                                <Icon size={22} />
                            </span>
                            <h2>{title}</h2>
                            <p>{text}</p>
                        </article>
                    ))}
                </section>
            </main>
            <footer className="pn-home-footer">
                <span>pinezka. Miejsca, do których chcesz wracać.</span>
                <span>
                    <Leaf size={13} />Z myślą o odkrywaniu
                </span>
            </footer>
        </div>
    );
}
