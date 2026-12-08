import DeleteUser from '@/components/delete-user';
import SettingsLayout from '@/layouts/settings/layout';
import { type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { CheckCircle2, LoaderCircle, UserRound } from 'lucide-react';
import type { FormEventHandler } from 'react';

export default function Profile({ mustVerifyEmail, status }: { mustVerifyEmail: boolean; status?: string }) {
    const { auth } = usePage<SharedData>().props;
    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({ name: auth.user.name, email: auth.user.email });
    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <SettingsLayout>
            <Head title="Mój profil — Pinezka" />
            <section className="pn-settings-card" aria-labelledby="profile-heading">
                <div className="pn-settings-card-heading">
                    <span className="pn-settings-card-icon"><UserRound size={23} aria-hidden="true" /></span>
                    <div><h2 id="profile-heading">Dane profilu</h2><p>Zaktualizuj nazwę użytkownika i adres e-mail.</p></div>
                </div>
                <form className="pn-settings-form" onSubmit={submit}>
                    <div className="pn-settings-field">
                        <label htmlFor="name">Nazwa użytkownika</label>
                        <input id="name" name="name" value={data.name} onChange={(event) => setData('name', event.target.value)} autoComplete="name" required maxLength={255} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} />
                        {errors.name && <p className="pn-settings-error" id="name-error" role="alert">{errors.name}</p>}
                    </div>
                    <div className="pn-settings-field">
                        <label htmlFor="email">Adres e-mail</label>
                        <input id="email" name="email" type="email" value={data.email} onChange={(event) => setData('email', event.target.value)} autoComplete="email" required maxLength={255} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
                        {errors.email && <p className="pn-settings-error" id="email-error" role="alert">{errors.email}</p>}
                    </div>
                    {mustVerifyEmail && auth.user.email_verified_at === null && (
                        <div className="pn-settings-notice">
                            <p>Twój adres e-mail nie został jeszcze potwierdzony.</p>
                            <Link href={route('verification.send')} method="post" as="button" className="pn-settings-text-button">Wyślij ponownie link potwierdzający</Link>
                            {status === 'verification-link-sent' && <p role="status">Link potwierdzający został wygenerowany.</p>}
                        </div>
                    )}
                    <div className="pn-settings-actions">
                        <button className="pn-settings-button pn-settings-primary" type="submit" disabled={processing}>
                            {processing && <LoaderCircle className="pn-settings-spinner" size={17} aria-hidden="true" />} Zapisz zmiany
                        </button>
                        {recentlySuccessful && <span className="pn-settings-success" role="status"><CheckCircle2 size={17} aria-hidden="true" /> Zapisano zmiany.</span>}
                    </div>
                </form>
            </section>
            <DeleteUser />
        </SettingsLayout>
    );
}
