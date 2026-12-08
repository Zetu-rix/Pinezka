import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Check, MapPin, RefreshCw, Route, Search, Share2, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { collectionRequest } from './api';
import type { Collection, Friendship, Person, Place, Trail } from './types';

const message = (error: unknown) => (error instanceof Error ? error.message : 'Nie udało się wykonać operacji.');

export function FriendsPanel({ onChanged, notify }: { onChanged: () => void; notify: (message: string) => void }) {
    const [friends, setFriends] = useState<Friendship[]>([]);
    const [users, setUsers] = useState<Person[]>([]);
    const [query, setQuery] = useState('');
    const [searched, setSearched] = useState(false);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const searchVersion = useRef(0);
    async function load(signal?: AbortSignal) {
        setLoading(true);
        setError('');
        try {
            const result = await collectionRequest<{ friends: Friendship[] }>('/pinezka/friends', 'GET', undefined, signal);
            setFriends(result.friends);
        } catch (error) {
            if (!signal?.aborted) setError(message(error));
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    }
    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => {
            controller.abort();
            searchVersion.current++;
        };
    }, []);
    async function search(event: FormEvent) {
        event.preventDefault();
        const version = ++searchVersion.current;
        if (query.trim().length < 2) return;
        setBusy(true);
        try {
            const result = await collectionRequest<{ users: Person[] }>(`/pinezka/users?q=${encodeURIComponent(query.trim())}`);
            if (version === searchVersion.current) {
                setUsers(result.users);
                setSearched(true);
            }
        } catch (error) {
            notify(message(error));
        } finally {
            setBusy(false);
        }
    }
    async function act(path: string, method: string, body?: unknown) {
        if (busy) return;
        setBusy(true);
        try {
            const result = await collectionRequest<{ friends: Friendship[] }>(path, method, body);
            setFriends(result.friends);
            onChanged();
            notify(
                method === 'DELETE'
                    ? 'Lista znajomych zaktualizowana.'
                    : path.endsWith('accept')
                      ? 'Zaproszenie zaakceptowane.'
                      : 'Zaproszenie wysłane.',
            );
        } catch (error) {
            notify(message(error));
        } finally {
            setBusy(false);
        }
    }
    const row = (friend: Friendship) => (
        <div className="pn-person" key={friend.id}>
            <span className="pn-avatar">{friend.user.name.slice(0, 1)}</span>
            <div>
                <strong>{friend.user.name}</strong>
                <small>
                    {friend.status === 'accepted' ? 'Znajomy' : friend.status === 'incoming' ? 'Zaprasza Cię do znajomych' : 'Oczekuje na odpowiedź'}
                </small>
            </div>
            <div className="pn-person-actions">
                {friend.status === 'incoming' && (
                    <button
                        aria-label={`Akceptuj zaproszenie od ${friend.user.name}`}
                        disabled={busy}
                        onClick={() => void act(`/pinezka/friends/${friend.id}/accept`, 'POST')}
                    >
                        <Check size={17} />
                    </button>
                )}
                <button
                    disabled={busy}
                    aria-label={`${friend.status === 'accepted' ? 'Usuń znajomego' : friend.status === 'incoming' ? 'Odrzuć zaproszenie' : 'Anuluj zaproszenie'} ${friend.user.name}`}
                    onClick={() => {
                        if (
                            friend.status !== 'accepted' ||
                            confirm(`Usunąć znajomego ${friend.user.name}? Wszystkie wzajemne udostępnienia zostaną cofnięte.`)
                        )
                            void act(`/pinezka/friends/${friend.id}`, 'DELETE');
                    }}
                >
                    <X size={17} />
                </button>
            </div>
        </div>
    );
    return (
        <div className="pn-social-panel">
            <form onSubmit={search} className="pn-social-search">
                <label htmlFor="friend-search">Znajdź znajomych po nazwie</label>
                <div>
                    <input
                        id="friend-search"
                        value={query}
                        minLength={2}
                        maxLength={60}
                        placeholder="Co najmniej 2 znaki…"
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setSearched(false);
                            setUsers([]);
                            searchVersion.current++;
                        }}
                    />
                    <button disabled={busy || loading || query.trim().length < 2} aria-label="Szukaj użytkowników">
                        <Search size={17} />
                    </button>
                </div>
            </form>
            {error && (
                <div role="alert" className="pn-social-status">
                    {error}
                    <button onClick={() => void load()}>Ponów</button>
                </div>
            )}
            {loading && <p className="pn-social-status">Wczytywanie znajomych…</p>}
            {searched && (
                <section>
                    <h3>Wyniki wyszukiwania</h3>
                    {!users.length && <p className="pn-social-status">Brak użytkowników o takiej nazwie.</p>}
                    {users.map((user) => {
                        const existing = friends.find((friend) => friend.user.id === user.id);
                        return (
                            <div className="pn-person" key={user.id}>
                                <span className="pn-avatar">{user.name.slice(0, 1)}</span>
                                <div>
                                    <strong>{user.name}</strong>
                                    <small>Profil #{user.id}</small>
                                </div>
                                {existing ? (
                                    <small>{existing.status === 'accepted' ? 'Znajomy' : 'Zaproszenie'}</small>
                                ) : (
                                    <button
                                        className="pn-invite"
                                        disabled={busy}
                                        aria-label={`Zaproś ${user.name}`}
                                        onClick={() => void act('/pinezka/friends', 'POST', { user_id: user.id })}
                                    >
                                        <UserPlus size={16} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </section>
            )}
            {(['incoming', 'outgoing', 'accepted'] as const).map((status) => {
                const list = friends.filter((friend) => friend.status === status);
                return (
                    list.length > 0 && (
                        <section key={status}>
                            <h3>
                                {status === 'incoming' ? 'Otrzymane zaproszenia' : status === 'outgoing' ? 'Wysłane zaproszenia' : 'Twoi znajomi'}{' '}
                                <span>{list.length}</span>
                            </h3>
                            {list.map(row)}
                        </section>
                    )
                );
            })}
            {!loading && !error && !friends.length && (
                <div className="pn-empty">
                    <Users size={30} />
                    <h3>Pierwsze wspólne odkrycie?</h3>
                    <p>Wyszukaj znajomego i wyślij zaproszenie. Po jego akceptacji możecie udostępniać sobie miejsca i trasy.</p>
                </div>
            )}
            <button className="pn-text-button" disabled={busy || loading} onClick={() => void load()}>
                <RefreshCw size={13} />
                Odśwież listę
            </button>
        </div>
    );
}

export function SharedPanel({
    hiddenTrails,
    onToggleTrail,
    places,
    trails,
    onPlace,
    onTrail,
    refresh,
}: {
    places: Place[];
    trails: Trail[];
    onPlace: (id: string) => void;
    onTrail: (trail: Trail) => void;
    hiddenTrails: string[];
    onToggleTrail: (id: string) => void;
    refresh: () => void;
}) {
    return (
        <div className="pn-social-panel">
            <div className="pn-shared-heading">
                <span>Tylko do przeglądania</span>
                <button aria-label="Odśwież udostępnione" onClick={refresh}>
                    <RefreshCw size={15} />
                </button>
            </div>
            {!places.length && !trails.length && (
                <div className="pn-empty">
                    <Share2 size={30} />
                    <h3>Wspólne odkrycia</h3>
                    <p>Tutaj pojawią się miejsca i trasy udostępnione Ci przez znajomych.</p>
                </div>
            )}
            {places.map((place) => (
                <button className="pn-shared-item" key={place.id} onClick={() => onPlace(place.id)}>
                    <MapPin size={20} />
                    <span>
                        <strong>{place.name}</strong>
                        <small>Od {place.owner?.name} · miejsce</small>
                        <p>{place.description}</p>
                    </span>
                </button>
            ))}
            {trails.map((trail) => (
                <div key={trail.id}><button className="pn-shared-item" onClick={() => onTrail(trail)}>
                    <Route size={20} />
                    <span>
                        <strong>{trail.name}</strong>
                        <small>
                            Od {trail.owner?.name} · trasa · {trail.points.length} pkt
                        </small>
                        <p>{trail.description}</p>
                    </span>
                </button><button className="pn-text-button" aria-pressed={!hiddenTrails.includes(trail.id)} onClick={() => onToggleTrail(trail.id)}>{hiddenTrails.includes(trail.id) ? 'Pokaż na mapie' : 'Ukryj na mapie'}</button></div>
            ))}
        </div>
    );
}

export interface ShareTarget {
    kind: 'places' | 'trails';
    id: string;
    name: string;
}
export function SharingDialog({
    target,
    recipients,
    onClose,
    onCollection,
    notify,
    onFriends,
}: {
    target: ShareTarget | null;
    recipients: Person[];
    onClose: () => void;
    onCollection: (data: Collection) => void;
    notify: (message: string) => void;
    onFriends: () => void;
}) {
    const [friends, setFriends] = useState<Friendship[]>([]);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!target) return;
        const controller = new AbortController();
        setLoading(true);
        setError('');
        collectionRequest<{ friends: Friendship[] }>('/pinezka/friends', 'GET', undefined, controller.signal)
            .then((result) => setFriends(result.friends.filter((friend) => friend.status === 'accepted')))
            .catch((error) => {
                if (!controller.signal.aborted) setError(message(error));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [target]);
    async function toggle(userId: number, shared: boolean) {
        if (!target || busy) return;
        setBusy(true);
        try {
            const data = await collectionRequest(
                `/pinezka/${target.kind}/${target.id}/shares${shared ? `/${userId}` : ''}`,
                shared ? 'DELETE' : 'POST',
                shared ? undefined : { user_id: userId },
            );
            onCollection(data);
            notify(shared ? 'Udostępnienie cofnięte.' : 'Udostępniono znajomemu.');
        } catch (error) {
            setError(message(error));
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog
            open={target !== null}
            onClose={() => {
                if (!busy) onClose();
            }}
            className="pn-dialog-root"
        >
            <div className="pn-backdrop" />
            <div className="pn-dialog-wrap">
                <DialogPanel className="pn-dialog">
                    <button className="pn-close" onClick={onClose} disabled={busy} aria-label="Zamknij udostępnianie">
                        <X size={20} />
                    </button>
                    <span className="pn-eyebrow">ODKRYWAJCIE RAZEM</span>
                    <DialogTitle>Udostępnij znajomym</DialogTitle>
                    <p>
                        {target?.name} — dostęp do przeglądania{target?.kind === 'places' ? ', wraz ze zdjęciami' : ''}. Możesz go cofnąć w każdej
                        chwili.
                    </p>
                    {loading && <p role="status">Wczytywanie znajomych…</p>}
                    {error && (
                        <p className="pn-social-status" role="alert">
                            {error}
                        </p>
                    )}
                    {friends.map((friend) => {
                        const shared = recipients.some((person) => person.id === friend.user.id);
                        return (
                            <div className="pn-person" key={friend.id}>
                                <span className="pn-avatar">{friend.user.name.slice(0, 1)}</span>
                                <div>
                                    <strong>{friend.user.name}</strong>
                                    <small>{shared ? 'Ma dostęp' : 'Bez dostępu'}</small>
                                </div>
                                <button
                                    className={shared ? 'pn-text-button' : 'pn-primary'}
                                    disabled={busy || loading}
                                    onClick={() => void toggle(friend.user.id, shared)}
                                >
                                    {shared ? 'Cofnij dostęp' : 'Udostępnij'}
                                </button>
                            </div>
                        );
                    })}
                    {!loading && !error && !friends.length && (
                        <div className="pn-empty">
                            <Users size={30} />
                            <h3>Dodaj pierwszego znajomego</h3>
                            <p>Udostępnianie będzie dostępne po akceptacji zaproszenia.</p>
                            <button className="pn-primary" onClick={onFriends}>
                                Przejdź do znajomych
                            </button>
                        </div>
                    )}
                </DialogPanel>
            </div>
        </Dialog>
    );
}
