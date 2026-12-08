import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import {
    ArrowLeft,
    ArrowUpRight,
    Check,
    ChevronRight,
    Coffee,
    Compass,
    ImagePlus,
    Landmark,
    Leaf,
    LocateFixed,
    LockKeyhole,
    Map,
    MapPin,
    Pencil,
    Plus,
    Route,
    Search,
    Share2,
    Trash2,
    Undo2,
    Users,
    X,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import '../../../css/pinezka.css';
import { collectionRequest, saveCollectionChange } from './api';
import { createId } from './create-id';
import LocationSearch, { type LocationResult } from './location-search';
import RouteEditor from './route-editor';
import { trailColors, trailColor, categoryColors, initialCollection, type Category, type Collection, type Coordinate, type Place, type Trail } from './types';

import { FriendsPanel, SharedPanel, SharingDialog, type ShareTarget } from './social';

const MapView = lazy(() => import('./map-view'));
const categories: Category[] = ['Natura', 'Jedzenie', 'Kultura', 'Inne'];
const categoryIcons = { Natura: Leaf, Jedzenie: Coffee, Kultura: Landmark, Inne: Compass };
type Tab = 'places' | 'trails' | 'shared' | 'friends';
const tabs: { id: Tab; label: string; icon: typeof MapPin }[] = [
    { id: 'places', label: 'Moje miejsca', icon: MapPin },
    { id: 'trails', label: 'Moje trasy', icon: Route },
    { id: 'shared', label: 'Udostępnione', icon: Share2 },
    { id: 'friends', label: 'Znajomi', icon: Users },
];

function validCollection(value: unknown): value is Collection {
    if (!value || typeof value !== 'object') return false;
    const data = value as Collection;
    const point = (p: unknown): p is Coordinate =>
        Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
    return (
        Array.isArray(data.places) &&
        Array.isArray(data.trails) &&
        data.places.every(
            (p) =>
                typeof p.id === 'string' &&
                typeof p.name === 'string' &&
                typeof p.description === 'string' &&
                categories.includes(p.category) &&
                point(p.position) &&
                Array.isArray(p.photos) &&
                p.photos.every((s) => typeof s === 'string' && s.startsWith('data:image/')),
        ) &&
        data.trails.every(
            (t) =>
                typeof t.id === 'string' &&
                typeof t.name === 'string' &&
                typeof t.description === 'string' &&
                Array.isArray(t.points) &&
                t.points.length >= 2 &&
                t.points.every(point),
        )
    );
}

export default function Pinezka({
    storageKey = 'pinezka-preview-v1',
    name = 'Odkrywco',
    account,
    serverMode = false,
}: {
    storageKey?: string;
    name?: string;
    account?: ReactNode;
    serverMode?: boolean;
}) {
    const [data, setData] = useState<Collection>(serverMode ? { places: [], trails: [] } : initialCollection);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
    const [collectionRefreshing, setCollectionRefreshing] = useState(false);
    const [ready, setReady] = useState(false);
    const [tab, setTab] = useState<Tab>('places');
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Category | 'Wszystkie'>('Wszystkie');
    const [selected, setSelected] = useState<string | null>(null);
    const [focus, setFocus] = useState<Coordinate | null>(null);
    const [foundLocation, setFoundLocation] = useState<LocationResult | null>(null);
    const [suggestedName, setSuggestedName] = useState('');
    const [mode, setMode] = useState<'browse' | 'place' | 'route'>('browse');
    const [draft, setDraft] = useState<Coordinate[]>([]);
    const [routingMode, setRoutingMode] = useState<'straight' | 'driving'>('straight');
    const [roadBusy, setRoadBusy] = useState(false);
    const roadRequest = useRef(0);
    const [road, setRoad] = useState<{ key: string; geometry: Coordinate[]; distance_m: number } | null>(null);
    const roadKey = JSON.stringify(draft);
    const roadReady = routingMode === 'straight' || road?.key === roadKey;
    async function calculateRoad() {
        const requestId = ++roadRequest.current;
        const key = JSON.stringify(draft);
        setRoadBusy(true);
        try {
            const result = await collectionRequest<{ geometry: Coordinate[]; distance_m: number }>('/pinezka/road-route', 'POST', { points: draft });
            if (requestId === roadRequest.current) setRoad({ ...result, key });
        } catch (error) {
            if (requestId === roadRequest.current) notice(error instanceof Error ? error.message : 'Nie udało się wyznaczyć trasy.');
        } finally {
            if (requestId === roadRequest.current) setRoadBusy(false);
        }
    }
    function resetRoad() {
        roadRequest.current++;
        setRoadBusy(false);
        setRoad(null);
        setRoutingMode('straight');
    }
    const [modal, setModal] = useState<'place' | 'route' | null>(null);
    const [editing, setEditing] = useState<Place | null>(null);
    const [editingTrail, setEditingTrail] = useState<Trail | null>(null);
    const [routeName, setRouteName] = useState('');
    const [routeColor, setRouteColor] = useState(trailColors[0]);
    const [hiddenTrails, setHiddenTrails] = useState<string[]>([]);
    useEffect(() => {
        try {
            const value: unknown = JSON.parse(localStorage.getItem(`${storageKey}:hidden-trails`) ?? '[]');
            setHiddenTrails(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 5000) : []);
        } catch { setHiddenTrails([]); }
    }, [storageKey]);
    function toggleTrail(id: string) {
        const next = hiddenTrails.includes(id) ? hiddenTrails.filter((item) => item !== id) : [...hiddenTrails, id];
        setHiddenTrails(next);
        try { localStorage.setItem(`${storageKey}:hidden-trails`, JSON.stringify(next)); }
        catch { notice('Widoczność zmieniono, ale przeglądarka nie pozwala jej zapamiętać.'); }
    }
    const [routeDescription, setRouteDescription] = useState('');
    const [photos, setPhotos] = useState<string[]>([]);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [toast, setToast] = useState('');
    const [mapError, setMapError] = useState('');
    const fileInput = useRef<HTMLInputElement>(null);
    const notice = (message: string) => setToast(message);
    useEffect(() => {
        if (serverMode) {
            const controller = new AbortController();
            void collectionRequest(undefined, undefined, undefined, controller.signal)
                .then((collection) => {
                    setData(collection);
                    setReady(true);
                })
                .catch((error) => {
                    if (!controller.signal.aborted) notice(error instanceof Error ? error.message : 'Błąd odczytu danych.');
                });
            return () => controller.abort();
        }
        try {
            const saved = localStorage.getItem(storageKey);
            if (saved) {
                const parsed: unknown = JSON.parse(saved);
                if (validCollection(parsed)) setData(parsed);
                else notice('Nie udało się odczytać zapisanych danych. Pokazano przykłady.');
            }
        } catch {
            notice('Zapis lokalny jest niedostępny w tej przeglądarce.');
        }
        setReady(true);
    }, [storageKey, serverMode]);
    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(''), 6000);
        return () => clearTimeout(timer);
    }, [toast]);
    async function persist(next: Collection) {
        if (savingRef.current || !ready) return false;
        savingRef.current = true;
        setSaving(true);
        try {
            if (serverMode) {
                setData(await saveCollectionChange(data, next));
                return true;
            }
            localStorage.setItem(storageKey, JSON.stringify(next));
            setData(next);
            return true;
        } catch (error) {
            notice(
                serverMode
                    ? error instanceof Error
                        ? error.message
                        : 'Nie udało się zapisać danych.'
                    : 'Brak miejsca na zapis. Usuń część zdjęć lub danych i spróbuj ponownie.',
            );
            return false;
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    }
    async function refreshCollection() {
        if (!serverMode || collectionRefreshing) return;
        setCollectionRefreshing(true);
        try {
            setData(await collectionRequest());
        } catch (error) {
            notice(error instanceof Error ? error.message : 'Błąd odczytu danych.');
        } finally {
            setCollectionRefreshing(false);
        }
    }
    const sharedPlaces = data.sharedPlaces ?? [];
    const sharedTrails = data.sharedTrails ?? [];
    const activePlace = [...data.places, ...sharedPlaces].find((p) => p.id === selected);
    const readOnly = !!activePlace && !data.places.some((p) => p.id === activePlace.id);
    const shareRecipients = shareTarget ? (data[shareTarget.kind].find((item) => item.id === shareTarget.id)?.sharedWith ?? []) : [];
    const shownPlaces = data.places.filter(
        (p) =>
            (filter === 'Wszystkie' || p.category === filter) &&
            `${p.name} ${p.description}`.toLocaleLowerCase('pl').includes(query.toLocaleLowerCase('pl')),
    );
    const shownTrails = data.trails.filter((t) => t.name.toLocaleLowerCase('pl').includes(query.toLocaleLowerCase('pl')));
    function begin(kind: 'place' | 'route') {
        setRouteColor(trailColors[data.trails.length % trailColors.length]);
        resetRoad();
        setSuggestedName('');
        setFoundLocation(null);
        setEditingTrail(null);
        setRouteName('');
        setRouteDescription('');
        setSelected(null);
        setEditing(null);
        setPhotos([]);
        setDraft([]);
        setMode(kind);
        setTab(kind === 'place' ? 'places' : 'trails');
    }
    function cancel() {
        resetRoad();
        setSuggestedName('');
        setEditingTrail(null);
        setRouteName('');
        setRouteDescription('');
        setModal(null);
        setMode('browse');
        setDraft([]);
        setEditing(null);
        setPhotos([]);
    }
    function pick(point: Coordinate) {
        if (mode === 'place') {
            setSuggestedName('');
            setDraft([point]);
            setModal('place');
        } else if (mode === 'route') {
            if (draft.length >= 500) {
                notice('Trasa może mieć maksymalnie 500 punktów.');
                return;
            }
            setDraft((points) => [...points, point]);
        }
    }
    function editTrail(trail: Trail) {
        setRouteColor(trailColor(trail));
        resetRoad();
        setRoutingMode(trail.routingMode ?? 'straight');
        if (trail.geometry) setRoad({ key: JSON.stringify(trail.points), geometry: trail.geometry, distance_m: trail.distanceM ?? 0 });
        setEditing(null);
        setSelected(null);
        setEditingTrail(trail);
        setRouteName(trail.name);
        setRouteDescription(trail.description);
        setDraft(trail.points.map((point) => [...point]));
        setMode('route');
        setTab('trails');
        setFocus([...trail.points[0]]);
    }
    function selectPlace(id: string) {
        const place = [...data.places, ...(data.sharedPlaces ?? [])].find((p) => p.id === id);
        if (place && mode === 'browse') {
            setSelected(id);
            setFocus([...place.position]);
        }
    }
    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (photoBusy || savingRef.current) return;
        const form = new FormData(event.currentTarget);
        const title = String(form.get('name') || '').trim();
        if (!title) return;
        const description = String(form.get('description') || '').trim();
        if (modal === 'place') {
            const position = editing?.position || draft[0];
            if (!position) return;
            const place: Place = {
                id: editing?.id || createId(),
                name: title,
                description,
                position,
                category: form.get('category') as Category,
                photos,
            };
            if (!(await persist({ ...data, places: editing ? data.places.map((p) => (p.id === editing.id ? place : p)) : [...data.places, place] })))
                return;
            cancel();
            setSelected(place.id);
            setFocus([...position]);
            notice(serverMode ? 'Miejsce zapisane na Twoim koncie.' : 'Miejsce zapisane w tej przeglądarce.');
        } else {
            if (draft.length < 2) return;
            if (!roadReady || roadBusy) { notice('Najpierw wyznacz trasę po drogach dla aktualnych punktów.'); return; }
            const trail: Trail = { ...editingTrail, id: editingTrail?.id || createId(), name: title, description, points: draft, color: routeColor, routingMode, geometry: routingMode === 'driving' ? road?.geometry : null, distanceM: routingMode === 'driving' ? road?.distance_m : null };
            if (
                !(await persist({
                    ...data,
                    trails: editingTrail ? data.trails.map((item) => (item.id === editingTrail.id ? trail : item)) : [...data.trails, trail],
                }))
            )
                return;
            cancel();
            notice(serverMode ? 'Trasa zapisana na Twoim koncie.' : 'Trasa zapisana w tej przeglądarce.');
        }
    }
    async function addPhotos(files: FileList | null) {
        if (!files) return;
        if (photos.length + files.length > 4) {
            notice('Możesz dodać maksymalnie 4 zdjęcia.');
            return;
        }
        setPhotoBusy(true);
        try {
            const results: string[] = [];
            for (const file of Array.from(files)) {
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
                    throw new Error('Wybierz pliki JPG, PNG lub WebP do 8 MB.');
                const bitmap = await createImageBitmap(file);
                const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(bitmap.width * scale);
                canvas.height = Math.round(bitmap.height * scale);
                canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                bitmap.close();
                results.push(canvas.toDataURL('image/jpeg', 0.75));
            }
            setPhotos((current) => [...current, ...results]);
        } catch (error) {
            notice(error instanceof Error ? error.message : 'Nie udało się odczytać zdjęcia.');
        } finally {
            setPhotoBusy(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    }
    function locate() {
        if (!navigator.geolocation) {
            notice('Przeglądarka nie obsługuje lokalizacji.');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => setFocus([position.coords.latitude, position.coords.longitude]),
            () => notice('Nie udało się ustalić lokalizacji. Sprawdź zgodę w przeglądarce.'),
            { timeout: 10000 },
        );
    }
    return (
        <div className="pinezka-app">
            <aside className="pn-sidebar">
                <a className="pn-logo" href={storageKey === 'pinezka-preview-v1' ? '/preview.html' : '/dashboard'}>
                    <span>
                        <MapPin size={23} fill="currentColor" />
                    </span>
                    pinezka<span className="logo-dot">.</span>
                </a>
                <div className="pn-nav-label">TWOJA PRZESTRZEŃ</div>
                <nav aria-label="Główna nawigacja">
                    {tabs.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            aria-label={label}
                            title={label}
                            aria-current={tab === id ? 'page' : undefined}
                            className={tab === id ? 'active' : ''}
                            onClick={() => {
                                cancel();
                                setTab(id);
                                if (id === 'shared') void refreshCollection();
                                setSelected(null);
                                setQuery('');
                            }}
                        >
                            <Icon size={19} />
                            <span>{label}</span>
                            {id === 'places' && <small>{data.places.length}</small>}
                            {id === 'trails' && <small>{data.trails.length}</small>}
                        </button>
                    ))}
                </nav>
                <div className="pn-sidebar-bottom">
                    <div className="pn-note">
                        <Compass size={26} />
                        <strong>
                            Małe odkrycia.
                            <br />
                            Wielkie wspomnienia.
                        </strong>
                        <p>Zapisz miejsce, do którego chcesz wrócić.</p>
                    </div>
                    <div className="pn-profile">
                        <span className="pn-avatar">{name.slice(0, 1).toUpperCase()}</span>
                        <div>
                            <strong>{name}</strong>
                            <small>Twoja mapa wspomnień</small>
                        </div>
                        {account || (
                            <a href="/settings/profile" aria-label="Ustawienia konta">
                                <ChevronRight size={18} />
                            </a>
                        )}
                    </div>
                </div>
            </aside>
            <main className="pn-main">
                <header className="pn-header">
                    {serverMode && (
                        <details className="pn-account-mobile">
                            <summary aria-label="Menu konta" title="Menu konta">
                                <span className="pn-avatar">{name.slice(0, 1).toUpperCase()}</span>
                            </summary>
                            <div>
                                <strong>{name}</strong>
                                {account}
                            </div>
                        </details>
                    )}
                    <div className="pn-breadcrumb">
                        Moja przestrzeń <ChevronRight size={14} />
                        <span>{tabs.find((t) => t.id === tab)?.label}</span>
                    </div>
                    <span className="pn-demo">
                        <span />
                        {serverMode ? (saving ? 'Zapisywanie…' : 'Twoje konto') : 'Wersja lokalna'}
                    </span>
                </header>
                <div className="pn-heading">
                    <div>
                        <div className="pn-eyebrow">ZBIERAJ MIEJSCA, NIE TYLKO ZDJĘCIA</div>
                        <h1>
                            {tab === 'places'
                                ? 'Dobre miejsca zostają.'
                                : tab === 'trails'
                                  ? 'Każda trasa ma historię.'
                                  : tab === 'friends'
                                    ? 'Odkrywajcie razem.'
                                    : 'Wspomnienia do dzielenia.'}
                        </h1>
                        <p>
                            {tab === 'places'
                                ? 'Twoje odkrycia i ulubione zakątki. Wszystkie na jednej mapie.'
                                : tab === 'trails'
                                  ? 'Zaplanuj kolejną drogę i zachowaj ją na później.'
                                  : 'Miejsca i trasy są jeszcze lepsze w dobrym towarzystwie.'}
                        </p>
                    </div>
                    {(tab === 'places' || tab === 'trails') && (
                        <button
                            className="pn-primary"
                            disabled={!ready || saving || mode !== 'browse'}
                            onClick={() => begin(tab === 'trails' ? 'route' : 'place')}
                        >
                            <Plus size={18} />
                            {tab === 'trails' ? 'Nowa trasa' : 'Dodaj miejsce'}
                        </button>
                    )}
                </div>
                <section className="pn-workspace">
                    <div className="pn-list-panel">
                        <div className="pn-panel-heading">
                            <h2>{tabs.find((t) => t.id === tab)?.label}</h2>
                            {tab !== 'friends' && (
                                <span>
                                    {tab === 'places'
                                        ? data.places.length
                                        : tab === 'trails'
                                          ? data.trails.length
                                          : sharedPlaces.length + sharedTrails.length}
                                </span>
                            )}
                        </div>
                        {(tab === 'places' || tab === 'trails') && mode !== 'route' && (
                            <>
                                <label className="pn-search">
                                    <Search size={17} />
                                    <input
                                        placeholder={tab === 'places' ? 'Szukaj swojego miejsca…' : 'Szukaj trasy…'}
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        aria-label="Wyszukaj"
                                    />
                                </label>
                                {tab === 'places' && (
                                    <div className="pn-filters">
                                        {(['Wszystkie', ...categories] as const).map((category) => (
                                            <button
                                                key={category}
                                                className={category === filter ? 'active' : ''}
                                                onClick={() => setFilter(category)}
                                            >
                                                {category}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                        <div className="pn-items">
                            {mode === 'route' && <>
                                <div className="pn-road-options">
                                    <label>Sposób tworzenia trasy
                                        <select value={routingMode} onChange={(e) => setRoutingMode(e.target.value as 'straight' | 'driving')}>
                                            <option value="straight">Proste odcinki</option>
                                            {serverMode && <option value="driving">Po drogach — samochód</option>}
                                        </select>
                                    </label>
                                    {routingMode === 'driving' && <>
                                        <p>Do 25 punktów. Wyznaczanie wysyła ich współrzędne do OSRM. Trasa samochodowa.</p>
                                        <button className="pn-primary" onClick={() => void calculateRoad()} disabled={roadBusy || draft.length < 2 || draft.length > 25}>
                                            {roadBusy ? 'Wyznaczanie…' : 'Wyznacz po drogach'}
                                        </button>
                                        <p role="status">{roadReady && road ? `${(road.distance_m / 1000).toFixed(2)} km · trasa gotowa do zapisu` : 'Po zmianie punktów wyznacz przebieg ponownie.'}</p>
                                        <small>Routing: <a href="https://project-osrm.org/" target="_blank" rel="noreferrer">OSRM</a> · dane OpenStreetMap</small>
                                    </>}
                                </div>
                                <RouteEditor points={draft} onChange={setDraft} onFocus={setFocus} />
                            </>}
                            {tab === 'places' &&
                                shownPlaces.map((place, index) => {
                                    const Icon = categoryIcons[place.category];
                                    return (
                                        <button
                                            className={`pn-place ${selected === place.id ? 'selected' : ''}`}
                                            key={place.id}
                                            onClick={() => selectPlace(place.id)}
                                        >
                                            <div
                                                className={`pn-thumb scene-${place.category}`}
                                                style={
                                                    place.photos[0]
                                                        ? { backgroundImage: `url(${place.photos[0]})`, backgroundSize: 'cover' }
                                                        : undefined
                                                }
                                            >
                                                {!place.photos[0] && <Icon size={30} />}
                                                <span>{String(index + 1).padStart(2, '0')}</span>
                                            </div>
                                            <div className="pn-place-body">
                                                <span className="pn-category" style={{ color: categoryColors[place.category] }}>
                                                    <Icon size={12} />
                                                    {place.category}
                                                </span>
                                                <h3>{place.name}</h3>
                                                <p>{place.description || 'Miejsce na Twoją historię.'}</p>
                                                <div className="pn-card-footer">
                                                    <span>
                                                        <LockKeyhole size={11} />
                                                        {place.sharedWith?.length ? `Dostęp: ${place.sharedWith.length} os.` : 'Tylko Ty'}
                                                    </span>
                                                    <ArrowUpRight size={16} />
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            {tab === 'trails' &&
                                mode !== 'route' &&
                                shownTrails.map((trail) => (
                                    <div className="pn-trail" key={trail.id}>
                                        <button onClick={() => setFocus([...trail.points[0]])}>
                                            <span className="pn-trail-icon" style={{ color: trailColor(trail) }}>
                                                <Route size={24} />
                                            </span>
                                            <h3>{trail.name}</h3>
                                            <p>{trail.description || 'Twoja własna droga.'}</p>
                                            <small>{trail.points.length} pkt · {trail.routingMode === 'driving' ? `po drogach${trail.distanceM != null ? ` · ${(trail.distanceM / 1000).toFixed(2)} km` : ''}` : 'odcinki proste'}</small>
                                        </button>
                                        <button className="pn-text-button" aria-pressed={!hiddenTrails.includes(trail.id)} onClick={() => toggleTrail(trail.id)}>
                                            {hiddenTrails.includes(trail.id) ? 'Pokaż na mapie' : 'Ukryj na mapie'}
                                        </button>
                                        <button className="pn-text-button" onClick={() => editTrail(trail)} disabled={saving}>
                                            <Pencil size={14} />
                                            Edytuj trasę
                                        </button>
                                        {serverMode && (
                                            <button
                                                className="pn-text-button"
                                                onClick={() => setShareTarget({ kind: 'trails', id: trail.id, name: trail.name })}
                                            >
                                                <Share2 size={14} />
                                                Udostępnij{trail.sharedWith?.length ? ` (${trail.sharedWith.length})` : ''}
                                            </button>
                                        )}
                                        <button
                                            className="pn-text-button"
                                            disabled={saving}
                                            onClick={async () => {
                                                if (confirm('Usunąć tę trasę?')) {
                                                    if (await persist({ ...data, trails: data.trails.filter((t) => t.id !== trail.id) }))
                                                        notice('Trasa usunięta.');
                                                }
                                            }}
                                        >
                                            <Trash2 size={14} />
                                            Usuń
                                        </button>
                                    </div>
                                ))}
                            {mode !== 'route' && ((tab === 'places' && !shownPlaces.length) || (tab === 'trails' && !shownTrails.length)) && (
                                <div className="pn-empty">
                                    <Search />
                                    <h3>Tu jeszcze nic nie ma</h3>
                                    <p>Zmień wyszukiwanie lub dodaj swoje pierwsze odkrycie.</p>
                                </div>
                            )}
                            {serverMode && tab === 'friends' && <FriendsPanel notify={notice} onChanged={() => void refreshCollection()} />}
                            {serverMode && tab === 'shared' && (
                                <SharedPanel
                                    places={sharedPlaces}
                                    trails={sharedTrails}
                                    hiddenTrails={hiddenTrails}
                                    onToggleTrail={toggleTrail}
                                    onPlace={selectPlace}
                                    onTrail={(trail) => {
                                        setSelected(null);
                                        setFocus([...trail.points[0]]);
                                    }}
                                    refresh={() => void refreshCollection()}
                                />
                            )}
                            {!serverMode && (tab === 'friends' || tab === 'shared') && (
                                <div className="pn-empty">
                                    <Users size={30} />
                                    <h3>Odkrywaj ze znajomymi</h3>
                                    <p>Znajomi i udostępnianie są dostępne w pełnej aplikacji po zalogowaniu.</p>
                                    <a className="pn-primary" href="http://127.0.0.1:8000/dashboard">
                                        Otwórz aplikację
                                    </a>
                                </div>
                            )}
                        </div>
                        <div className="pn-panel-footer">
                            <LockKeyhole size={13} />
                            {serverMode
                                ? ready
                                    ? 'Miejsca i trasy zapisane na Twoim koncie'
                                    : 'Odczytywanie danych konta…'
                                : 'Zapis lokalny · dane przykładowe na start'}
                            {serverMode && !ready && (
                                <button className="pn-text-button" onClick={() => window.location.reload()}>
                                    Ponów
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="pn-map-panel">
                        <Suspense fallback={<div className="pn-map-loading">Przygotowujemy Twoją mapę…</div>}>
                            {ready && (
                                <MapView
                                    places={tab === 'shared' ? sharedPlaces : tab === 'places' ? shownPlaces : data.places}
                                    trails={
                                        tab === 'shared'
                                            ? sharedTrails.filter((trail) => !hiddenTrails.includes(trail.id))
                                            : tab === 'trails'
                                              ? shownTrails.filter((trail) => trail.id !== editingTrail?.id && !hiddenTrails.includes(trail.id))
                                              : []
                                    }
                                    selected={selected}
                                    focus={focus}
                                    found={foundLocation}
                                    draft={draft}
                                    draftColor={routeColor}
                                    draftGeometry={routingMode === 'driving' ? (road?.key === roadKey ? road.geometry : []) : undefined}
                                    picking={mode !== 'browse' && !modal}
                                    onPick={pick}
                                    onSelect={selectPlace}
                                    onError={setMapError}
                                    onMovePoint={(index, point) =>
                                        setDraft((points) => points.map((current, position) => (position === index ? point : current)))
                                    }
                                />
                            )}
                        </Suspense>
                        {serverMode && (
                            <LocationSearch
                                disabled={!ready || saving || modal !== null}
                                canSave={mode === 'browse'}
                                onSelect={(result) => {
                                    setFoundLocation(result);
                                    if (result) {
                                        setSelected(null);
                                        setFocus([...result.position]);
                                    }
                                }}
                                onSave={(result) => {
                                    begin('place');
                                    setSuggestedName(result.name.split(',')[0].trim().slice(0, 100));
                                    setDraft([[...result.position]]);
                                    setFocus([...result.position]);
                                    setModal('place');
                                }}
                            />
                        )}
                        {!serverMode && (
                            <div className="pn-map-label">
                                <span className="pn-live-dot" />
                                <Map size={15} />
                                Twoja mapa <span>Warszawa i dalej</span>
                            </div>
                        )}
                        <button className="pn-locate" onClick={locate} aria-label="Pokaż moją lokalizację">
                            <LocateFixed size={21} />
                        </button>
                        {mapError && (
                            <div className="pn-map-error" role="status">
                                {mapError}
                                <button aria-label="Zamknij komunikat" onClick={() => setMapError('')}>
                                    <X size={16} />
                                </button>
                            </div>
                        )}
                        {mode !== 'browse' && (
                            <div className="pn-drawing">
                                <div>
                                    <strong>
                                        {mode === 'place'
                                            ? 'Gdzie dodamy pinezkę?'
                                            : `${editingTrail ? 'Edycja trasy' : 'Twoja trasa'} · ${draft.length} pkt`}
                                    </strong>
                                    <p>{mode === 'place' ? 'Kliknij wybrane miejsce na mapie.' : 'Klikaj na mapie, aby dodać kolejne punkty.'}</p>
                                </div>
                                <div className="pn-drawing-actions">
                                    {mode === 'route' && (
                                        <>
                                            <button
                                                aria-label="Cofnij ostatni punkt"
                                                disabled={!draft.length}
                                                onClick={() => setDraft((d) => d.slice(0, -1))}
                                            >
                                                <Undo2 size={17} />
                                            </button>
                                            <button className="pn-primary" disabled={draft.length < 2 || !roadReady || roadBusy} onClick={() => setModal('route')}>
                                                <Check size={16} />
                                                Zapisz
                                            </button>
                                        </>
                                    )}
                                    <button aria-label="Anuluj dodawanie" onClick={cancel}>
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>
                        )}
                        {activePlace && mode === 'browse' && (
                            <div className="pn-detail">
                                <button className="pn-close" aria-label="Zamknij szczegóły" onClick={() => setSelected(null)}>
                                    <X size={18} />
                                </button>
                                <span className="pn-eyebrow">{readOnly ? `OD ${activePlace.owner?.name ?? 'ZNAJOMEGO'}` : 'TWOJE MIEJSCE'}</span>
                                <h2>{activePlace.name}</h2>
                                <p>{activePlace.description}</p>
                                {activePlace.photos.length > 0 && (
                                    <div className="pn-detail-photos">
                                        {activePlace.photos.map((photo, i) => (
                                            <a key={i} href={photo} download={`pinezka-${i + 1}.jpg`}>
                                                <img src={photo} alt={`${activePlace.name} — zdjęcie ${i + 1}`} />
                                            </a>
                                        ))}
                                    </div>
                                )}
                                <small>{activePlace.position.map((n) => n.toFixed(5)).join(', ')}</small>
                                {!readOnly && (
                                    <div className="pn-detail-actions">
                                        <button
                                            disabled={saving}
                                            onClick={() => {
                                                setEditing(activePlace);
                                                setPhotos(activePlace.photos);
                                                setModal('place');
                                            }}
                                        >
                                            <Pencil size={15} />
                                            Edytuj
                                        </button>
                                        <button
                                            disabled={saving}
                                            onClick={async () => {
                                                if (confirm(`Usunąć miejsce „${activePlace.name}”?`)) {
                                                    if (await persist({ ...data, places: data.places.filter((p) => p.id !== activePlace.id) })) {
                                                        setSelected(null);
                                                        notice('Miejsce usunięte.');
                                                    }
                                                }
                                            }}
                                        >
                                            <Trash2 size={15} />
                                            Usuń
                                        </button>
                                        {serverMode && (
                                            <button onClick={() => setShareTarget({ kind: 'places', id: activePlace.id, name: activePlace.name })}>
                                                <Share2 size={15} />
                                                Udostępnij
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                        {mode === 'browse' && !activePlace && (
                            <div className="pn-map-caption">
                                <Compass size={19} />
                                <span>
                                    Jeszcze tyle do odkrycia.<small>Dodaj pinezkę i zacznij swoją historię.</small>
                                </span>
                            </div>
                        )}
                    </div>
                </section>
                <footer className="pn-bottom">
                    <span>Każde miejsce ma swoją historię. Zapisz swoją.</span>
                    <span>
                        <Leaf size={13} />Z myślą o odkrywaniu
                    </span>
                </footer>
            </main>
            <Dialog
                open={modal !== null}
                onClose={() => {
                    if (!photoBusy && !saving) cancel();
                }}
                className="pn-dialog-root"
            >
                <div className="pn-backdrop" />
                <div className="pn-dialog-wrap">
                    <DialogPanel className="pn-dialog">
                        <button className="pn-close" onClick={cancel} disabled={photoBusy || saving} aria-label="Zamknij formularz">
                            <X size={20} />
                        </button>
                        <span className="pn-eyebrow">ZACHOWAJ NA PÓŹNIEJ</span>
                        <DialogTitle>
                            {modal === 'route'
                                ? editingTrail
                                    ? 'Zapisz zmiany trasy'
                                    : 'Zapisz swoją trasę'
                                : editing
                                  ? 'Edytuj miejsce'
                                  : 'Nowe miejsce, nowa historia'}
                        </DialogTitle>
                        <p>
                            {modal === 'route'
                                ? routingMode === 'driving' ? `${draft.length} punktów · po drogach · ${((road?.distance_m ?? 0) / 1000).toFixed(2)} km` : `${draft.length} punktów połączonych prostymi odcinkami.`
                                : 'Nadaj pinezce nazwę i dodaj coś od siebie.'}
                        </p>
                        <form key={editing?.id || editingTrail?.id || modal} onSubmit={save}>
                            <label>
                                Nazwa
                                <input
                                    autoFocus
                                    name="name"
                                    required
                                    maxLength={100}
                                    defaultValue={modal === 'route' ? routeName : editing?.name || suggestedName}
                                    onChange={(event) => {
                                        if (modal === 'route') setRouteName(event.target.value);
                                    }}
                                    placeholder={modal === 'route' ? 'Np. Niedzielny spacer' : 'Np. Mój ulubiony zakątek'}
                                />
                            </label>
                            {modal === 'place' && (
                                <label>
                                    Kategoria
                                    <select name="category" defaultValue={editing?.category || 'Natura'}>
                                        {categories.map((c) => (
                                            <option key={c}>{c}</option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <label>
                                Opis <small>opcjonalnie</small>
                                <textarea
                                    name="description"
                                    maxLength={1500}
                                    rows={3}
                                    defaultValue={modal === 'route' ? routeDescription : editing?.description}
                                    onChange={(event) => {
                                        if (modal === 'route') setRouteDescription(event.target.value);
                                    }}
                                    placeholder="Co sprawia, że chcesz tu wrócić?"
                                />
                            </label>
                            {modal === 'route' && (
                                <label>Kolor trasy
                                    <input type="color" value={routeColor} onChange={(event) => setRouteColor(event.target.value)} aria-label="Kolor trasy" />
                                </label>
                            )}
                            {modal === 'place' && (
                                <>
                                    <label>
                                        Zdjęcia <small>do 4 zdjęć, maks. 8 MB każde</small>
                                    </label>
                                    <div className="pn-photo-list">
                                        {photos.map((photo, i) => (
                                            <div key={i}>
                                                <img src={photo} alt={`Dodane zdjęcie ${i + 1}`} />
                                                <button
                                                    type="button"
                                                    aria-label={`Usuń zdjęcie ${i + 1}`}
                                                    onClick={() => setPhotos((p) => p.filter((_, index) => index !== i))}
                                                >
                                                    <X size={13} />
                                                </button>
                                            </div>
                                        ))}
                                        {photos.length < 4 && (
                                            <button
                                                className="pn-upload"
                                                type="button"
                                                disabled={photoBusy}
                                                onClick={() => fileInput.current?.click()}
                                            >
                                                <ImagePlus size={22} />
                                                <span>{photoBusy ? 'Wczytywanie…' : 'Dodaj zdjęcia'}</span>
                                            </button>
                                        )}
                                    </div>
                                    <input
                                        ref={fileInput}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        multiple
                                        hidden
                                        onChange={(e) => void addPhotos(e.target.files)}
                                    />
                                </>
                            )}
                            <div className="pn-form-footer">
                                {modal === 'route' && (
                                    <button className="pn-text-button" type="button" disabled={saving} onClick={() => setModal(null)}>
                                        <MapPin size={16} />
                                        Zmień punkty
                                    </button>
                                )}
                                <button className="pn-text-button" type="button" disabled={photoBusy || saving} onClick={cancel}>
                                    <ArrowLeft size={16} />
                                    Anuluj
                                </button>
                                <button className="pn-primary" disabled={photoBusy || !ready || saving}>
                                    <Check size={17} />
                                    Zapisz {modal === 'route' ? 'trasę' : 'miejsce'}
                                </button>
                            </div>
                        </form>
                    </DialogPanel>
                </div>
            </Dialog>
            <SharingDialog
                target={shareTarget}
                recipients={shareRecipients}
                onClose={() => setShareTarget(null)}
                onCollection={setData}
                notify={notice}
                onFriends={() => {
                    setShareTarget(null);
                    setTab('friends');
                    setSelected(null);
                }}
            />
            {toast && (
                <div className="pn-toast" role="status">
                    {toast}
                    <button aria-label="Zamknij komunikat" onClick={() => setToast('')}>
                        <X size={16} />
                    </button>
                </div>
            )}
        </div>
    );
}
