export type Coordinate = [number, number];
export type Category = 'Natura' | 'Jedzenie' | 'Kultura' | 'Inne';
export interface Person {
    id: number;
    name: string;
}
export interface Friendship {
    id: number;
    user: Person;
    status: 'accepted' | 'incoming' | 'outgoing';
}
export interface Place {
    id: string;
    name: string;
    description: string;
    category: Category;
    position: Coordinate;
    photos: string[];
    owner?: Person;
    sharedWith?: Person[];
}
export interface Trail {
    routingMode?: 'straight' | 'driving';
    geometry?: Coordinate[] | null;
    distanceM?: number | null;
    id: string;
    name: string;
    description: string;
    points: Coordinate[];
    owner?: Person;
    sharedWith?: Person[];
}
export interface Collection {
    places: Place[];
    trails: Trail[];
    sharedPlaces?: Place[];
    sharedTrails?: Trail[];
}
export const categoryColors: Record<Category, string> = { Natura: '#3c7653', Jedzenie: '#d08345', Kultura: '#7973b3', Inne: '#607f94' };
export const initialCollection: Collection = {
    places: [
        {
            id: 'demo-1',
            name: 'Łazienki Królewskie',
            description: 'Zielona przerwa w środku miasta. Idealne miejsce na spokojny spacer.',
            category: 'Natura',
            position: [52.215, 21.035],
            photos: [],
        },
        {
            id: 'demo-2',
            name: 'Bulwary Wiślane',
            description: 'Spacer nad Wisłą, najlepiej o zachodzie słońca.',
            category: 'Natura',
            position: [52.242, 21.029],
            photos: [],
        },
        {
            id: 'demo-3',
            name: 'Stare Miasto',
            description: 'Kolorowe kamienice, małe uliczki i dużo miejsc do odkrycia.',
            category: 'Kultura',
            position: [52.2497, 21.0122],
            photos: [],
        },
    ],
    trails: [
        {
            id: 'demo-route',
            name: 'Popołudnie nad Wisłą',
            description: 'Przykładowa trasa spacerowa. Punkty połączone prostymi odcinkami.',
            points: [
                [52.2497, 21.0122],
                [52.248, 21.023],
                [52.242, 21.029],
                [52.231, 21.04],
            ],
        },
    ],
};
