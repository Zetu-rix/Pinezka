import SettingsLayout from '@/layouts/settings/layout';
import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2, LoaderCircle, LockKeyhole } from 'lucide-react';
import { type FormEventHandler, useRef } from 'react';

export default function Password() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({ current_password: '', password: '', password_confirmation: '' });

    const updatePassword: FormEventHandler = (event) => {
        event.preventDefault();
        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (validationErrors) => {
                if (validationErrors.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }
                if (validationErrors.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <SettingsLayout>
            <Head title="Bezpieczeństwo — Pinezka" />
            <section className="pn-settings-card" aria-labelledby="password-heading">
                <div className="pn-settings-card-heading">
                    <span className="pn-settings-card-icon"><LockKeyhole size={23} aria-hidden="true" /></span>
                    <div><h2 id="password-heading">Zmień hasło</h2><p>Użyj silnego, unikalnego hasła, aby chronić swoje wspomnienia.</p></div>
                </div>
                <form className="pn-settings-form" onSubmit={updatePassword}>
                    <div className="pn-settings-field">
                        <label htmlFor="current_password">Aktualne hasło</label>
                        <input id="current_password" name="current_password" ref={currentPasswordInput} type="password" autoComplete="current-password" required value={data.current_password} onChange={(event) => setData('current_password', event.target.value)} aria-invalid={!!errors.current_password} aria-describedby={errors.current_password ? 'current-password-error' : undefined} />
                        {errors.current_password && <p id="current-password-error" className="pn-settings-error" role="alert">{errors.current_password}</p>}
                    </div>
                    <div className="pn-settings-field">
                        <label htmlFor="password">Nowe hasło</label>
                        <input id="password" name="password" ref={passwordInput} type="password" autoComplete="new-password" required value={data.password} onChange={(event) => setData('password', event.target.value)} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-hint password-error' : 'password-hint'} />
                        <small id="password-hint">Wybierz hasło, którego nie używasz w innych serwisach.</small>
                        {errors.password && <p id="password-error" className="pn-settings-error" role="alert">{errors.password}</p>}
                    </div>
                    <div className="pn-settings-field">
                        <label htmlFor="password_confirmation">Powtórz nowe hasło</label>
                        <input id="password_confirmation" name="password_confirmation" type="password" autoComplete="new-password" required value={data.password_confirmation} onChange={(event) => setData('password_confirmation', event.target.value)} aria-invalid={!!errors.password_confirmation} aria-describedby={errors.password_confirmation ? 'confirmation-error' : undefined} />
                        {errors.password_confirmation && <p id="confirmation-error" className="pn-settings-error" role="alert">{errors.password_confirmation}</p>}
                    </div>
                    <div className="pn-settings-actions">
                        <button type="submit" className="pn-settings-button pn-settings-primary" disabled={processing}>
                            {processing && <LoaderCircle size={17} className="pn-settings-spinner" aria-hidden="true" />} Zmień hasło
                        </button>
                        {recentlySuccessful && <span className="pn-settings-success" role="status"><CheckCircle2 size={17} aria-hidden="true" /> Hasło zostało zmienione.</span>}
                    </div>
                </form>
            </section>
        </SettingsLayout>
    );
}
