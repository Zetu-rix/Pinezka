import SettingsLayout from '@/layouts/settings/layout';
import { Head, Link } from '@inertiajs/react';
import { Palette } from 'lucide-react';

// Keep the old URL working without offering a theme that the map does not support.
export default function Appearance() {
    return (
        <SettingsLayout>
            <Head title="Wygląd — Pinezka" />
            <section className="pn-settings-card">
                <div className="pn-settings-card-heading">
                    <span className="pn-settings-card-icon"><Palette size={23} aria-hidden="true" /></span>
                    <div><h2>Wygląd aplikacji</h2><p>Pinezka korzysta z jednolitego, jasnego motywu.</p></div>
                </div>
                <Link href={route('profile.edit')} className="pn-settings-button pn-settings-primary">Wróć do profilu</Link>
            </section>
        </SettingsLayout>
    );
}
