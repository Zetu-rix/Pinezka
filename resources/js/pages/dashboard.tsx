import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { LogOut, Settings } from 'lucide-react';
import Pinezka from '../components/pinezka/pinezka';

export default function Dashboard() {
    const { auth } = usePage<SharedData>().props;
    return (
        <>
            <Head title="Moja mapa — Pinezka" />
            <Pinezka
                key={auth.user.id}
                storageKey={`pinezka-v1-${auth.user.id}`}
                name={auth.user.name}
                serverMode
                account={
                    <>
                        <Link href="/settings/profile" aria-label="Ustawienia konta">
                            <Settings size={18} />
                            <span className="pn-account-label">Ustawienia konta</span>
                        </Link>
                        <Link href="/logout" method="post" as="button" aria-label="Wyloguj">
                            <LogOut size={18} />
                            <span className="pn-account-label">Wyloguj</span>
                        </Link>
                    </>
                }
            />
        </>
    );
}
