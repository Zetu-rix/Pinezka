import type { Collection } from './types';

export async function collectionRequest<T = Collection>(
    path = '/pinezka/collection',
    method = 'GET',
    body?: unknown,
    signal?: AbortSignal,
): Promise<T> {
    const token = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.slice(11);
    const response = await fetch(path, {
        method,
        signal,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { 'X-XSRF-TOKEN': decodeURIComponent(token) } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
        if (response.status === 503) throw new Error('Usługa jest chwilowo niedostępna. Spróbuj ponownie później.');
        if (response.status === 429) throw new Error('Zbyt wiele zapytań. Odczekaj chwilę i spróbuj ponownie.');
        if ([401, 419].includes(response.status)) throw new Error('Sesja wygasła. Odśwież stronę i zaloguj się ponownie.');
        if (response.status === 422) {
            const result = await response.json();
            throw new Error(
                Object.values(result.errors || {})
                    .flat()
                    .join(' ') || 'Sprawdź dane formularza.',
            );
        }
        if (response.status === 413) throw new Error('Zdjęcia zajmują zbyt dużo miejsca. Wybierz mniejsze pliki.');
        if (response.status === 404) throw new Error('Ten element już nie istnieje lub nie masz do niego dostępu. Odśwież stronę.');
        throw new Error('Nie udało się połączyć z serwerem. Spróbuj ponownie.');
    }
    return response.json();
}

// Each UI action changes one record. Send that mutation, never overwrite the entire collection.
export async function saveCollectionChange(previous: Collection, next: Collection): Promise<Collection> {
    for (const key of ['places', 'trails'] as const) {
        const removed = previous[key].find((item) => !next[key].some((candidate) => candidate.id === item.id));
        if (removed) return collectionRequest(`/pinezka/${key}/${removed.id}`, 'DELETE');
        const changed = next[key].find(
            (item) => JSON.stringify(item) !== JSON.stringify(previous[key].find((candidate) => candidate.id === item.id)),
        );
        if (changed) {
            const exists = previous[key].some((item) => item.id === changed.id);
            return collectionRequest(`/pinezka/${key}${exists ? `/${changed.id}` : ''}`, exists ? 'PUT' : 'POST', changed);
        }
    }
    return previous;
}
