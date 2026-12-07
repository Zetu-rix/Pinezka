import { LoaderCircle, MapPin, Plus, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { collectionRequest } from './api';
import type { Coordinate } from './types';

export interface LocationResult {
    id: string;
    name: string;
    position: Coordinate;
}
export default function LocationSearch({
    onSelect,
    onSave,
    disabled,
    canSave,
}: {
    onSelect: (result: LocationResult | null) => void;
    onSave: (result: LocationResult) => void;
    disabled: boolean;
    canSave: boolean;
}) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<LocationResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [error, setError] = useState('');
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    function clear() {
        request.current?.abort();
        setLoading(false);
        setQuery('');
        setResults([]);
        setSearched(false);
        setError('');
        onSelect(null);
    }
    async function search(event: FormEvent) {
        event.preventDefault();
        if (query.trim().length < 3 || disabled) return;
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setError('');
        setSearched(false);
        setResults([]);
        onSelect(null);
        try {
            const response = await collectionRequest<{ results: LocationResult[] }>(
                '/pinezka/geocode',
                'POST',
                { q: query.trim() },
                controller.signal,
            );
            if (controller.signal.aborted) return;
            setResults(response.results);
            setSearched(true);
        } catch (error) {
            if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Nie udało się wyszukać miejsca.');
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }
    return (
        <div className="pn-location-search">
            <form onSubmit={search}>
                <Search size={16} />
                <input
                    type="search"
                    aria-label="Szukaj na mapie"
                    minLength={3}
                    maxLength={150}
                    value={query}
                    disabled={disabled}
                    placeholder="Miejscowość, adres lub miejsce…"
                    onChange={(event) => {
                        request.current?.abort();
                        setLoading(false);
                        setQuery(event.target.value);
                        setResults([]);
                        setSearched(false);
                        setError('');
                        onSelect(null);
                    }}
                />
                {query && (
                    <button type="button" aria-label="Wyczyść wyszukiwanie mapy" onClick={clear}>
                        <X size={15} />
                    </button>
                )}
                <button type="submit" aria-label="Wyszukaj lokalizację" disabled={disabled || loading || query.trim().length < 3}>
                    {loading ? <LoaderCircle size={16} className="pn-search-spinner" /> : <Search size={16} />}
                </button>
            </form>
            <small>
                Wyszukiwanie:{' '}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                    OpenStreetMap
                </a>{' '}
                /{' '}
                <a href="https://nominatim.org" target="_blank" rel="noreferrer">
                    Nominatim
                </a>
            </small>
            {(loading || error || searched) && (
                <div className="pn-location-results">
                    {loading && <p role="status">Szukamy miejsca…</p>}
                    {error && <p role="alert">{error}</p>}
                    {searched && !results.length && <p role="status">Nie znaleziono miejsca. Dodaj miejscowość do adresu lub spróbuj innej nazwy.</p>}
                    {results.map((result) => (
                        <div key={result.id}>
                            <button className="pn-location-result" onClick={() => onSelect(result)}>
                                <MapPin size={16} />
                                <span>{result.name}</span>
                            </button>
                            <button
                                className="pn-location-save"
                                disabled={!canSave || disabled}
                                aria-label={`Zapisz miejsce ${result.name}`}
                                title={canSave ? 'Zapisz jako pinezkę' : 'Zakończ edycję, aby zapisać miejsce'}
                                onClick={() => {
                                    onSave(result);
                                    setSearched(false);
                                    setResults([]);
                                }}
                            >
                                <Plus size={16} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
