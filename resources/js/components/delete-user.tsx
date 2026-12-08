import { useForm } from '@inertiajs/react';
import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle, Trash2, X } from 'lucide-react';
import { type FormEventHandler, useRef, useState } from 'react';

export default function DeleteUser() {
    const [open, setOpen] = useState(false);
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    function closeModal() {
        setOpen(false);
        clearErrors();
        reset();
    }

    const deleteUser: FormEventHandler = (event) => {
        event.preventDefault();
        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: closeModal,
            onError: () => { reset('password'); passwordInput.current?.focus(); },
        });
    };

    return (
        <section className="pn-settings-card pn-settings-danger-card" aria-labelledby="delete-heading">
            <div className="pn-settings-card-heading">
                <span className="pn-settings-card-icon pn-settings-danger-icon"><Trash2 size={22} aria-hidden="true" /></span>
                <div><h2 id="delete-heading">Usuwanie konta</h2><p>Trwale usuń konto. Tej operacji nie można cofnąć.</p></div>
            </div>
            <Dialog.Root open={open} onOpenChange={(next) => { if (!processing) { if (next) setOpen(true); else closeModal(); } }}>
                <Dialog.Trigger asChild><button type="button" className="pn-settings-button pn-settings-danger">Usuń konto</button></Dialog.Trigger>
                <Dialog.Portal>
                    <Dialog.Overlay className="pn-settings-overlay" />
                    <Dialog.Content className="pn-settings-dialog" onEscapeKeyDown={(event) => { if (processing) event.preventDefault(); }} onPointerDownOutside={(event) => { if (processing) event.preventDefault(); }}>
                        <Dialog.Close asChild><button type="button" className="pn-settings-close" aria-label="Zamknij" disabled={processing}><X size={20} aria-hidden="true" /></button></Dialog.Close>
                        <Dialog.Title className="pn-settings-dialog-title">Czy na pewno chcesz usunąć konto?</Dialog.Title>
                        <Dialog.Description className="pn-settings-dialog-description">Stracisz dostęp do swojego konta, miejsc i tras. Wpisz aktualne hasło, aby potwierdzić usunięcie.</Dialog.Description>
                        <form className="pn-settings-form" onSubmit={deleteUser}>
                            <div className="pn-settings-field">
                                <label htmlFor="delete-password">Aktualne hasło</label>
                                <input id="delete-password" name="password" ref={passwordInput} type="password" autoComplete="current-password" required value={data.password} onChange={(event) => setData('password', event.target.value)} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'delete-error' : undefined} />
                                {errors.password && <p id="delete-error" className="pn-settings-error" role="alert">{errors.password}</p>}
                            </div>
                            <div className="pn-settings-actions pn-settings-dialog-actions">
                                <Dialog.Close asChild><button type="button" className="pn-settings-button pn-settings-secondary" disabled={processing}>Anuluj</button></Dialog.Close>
                                <button type="submit" className="pn-settings-button pn-settings-danger-solid" disabled={processing}>{processing && <LoaderCircle size={17} className="pn-settings-spinner" aria-hidden="true" />} Usuń konto</button>
                            </div>
                        </form>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </section>
    );
}
