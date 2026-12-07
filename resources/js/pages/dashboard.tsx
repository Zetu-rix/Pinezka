import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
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
                    <Link href="/logout" method="post" as="button" aria-label="Wyloguj">
                        <LogOut size={18} />
                    </Link>
                }
            />
        </>
    );
}
