import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { trailColor, categoryColors, type Coordinate, type Place, type Trail } from './types';

interface Props {
    places: Place[];
    trails: Trail[];
    selected: string | null;
    focus: Coordinate | null;
    draft: Coordinate[];
    draftGeometry?: Coordinate[];
    draftColor?: string;
    picking: boolean;
    onPick: (point: Coordinate) => void;
    onSelect: (id: string) => void;
    onError: (message: string) => void;
    onMovePoint: (index: number, point: Coordinate) => void;
    found: { name: string; position: Coordinate } | null;
}
function Events({ focus, picking, onPick }: Pick<Props, 'focus' | 'picking' | 'onPick'>) {
    const map = useMapEvents({
        click: (e) => {
            if (picking) onPick([e.latlng.lat, e.latlng.lng]);
        },
    });
    useEffect(() => {
        if (focus) map.flyTo(focus, 14, { duration: 0.7 });
    }, [focus, map]);
    return null;
}
export default function MapView(props: Props) {
    const lastMarkerDrag = useRef(0);
    return (
        <MapContainer center={[52.231, 21.022]} zoom={13} zoomControl={false} className={props.picking ? 'pinezka-map picking' : 'pinezka-map'}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Routing: <a href="https://project-osrm.org/">OSRM</a>'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                eventHandlers={{ tileerror: () => props.onError('Nie udało się pobrać fragmentu mapy. Sprawdź połączenie z internetem.') }}
            />
            <Events
                focus={props.focus}
                picking={props.picking}
                onPick={(point) => {
                    if (Date.now() - lastMarkerDrag.current > 500) props.onPick(point);
                }}
            />
            {props.places.map((place) => (
                <Marker
                    key={place.id}
                    title={place.name}
                    alt={place.name}
                    position={place.position}
                    icon={L.divIcon({
                        className: 'pinezka-marker',
                        html: `<span style="background:${categoryColors[place.category]};${props.selected === place.id ? 'outline:5px solid #ffffff90;' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span>`,
                        iconSize: [38, 42],
                        iconAnchor: [19, 42],
                    })}
                    eventHandlers={{ click: () => props.onSelect(place.id) }}
                >
                    <Tooltip direction="top" offset={[0, -38]}>
                        {place.name}
                    </Tooltip>
                </Marker>
            ))}
            {props.trails.map((trail) => (
                <Polyline key={trail.id} positions={trail.geometry ?? trail.points} pathOptions={{ color: trailColor(trail), weight: 4, dashArray: '8 8', opacity: 0.85 }}>
                    <Tooltip>{trail.name}</Tooltip>
                </Polyline>
            ))}
            {props.found && (
                <CircleMarker
                    center={props.found.position}
                    radius={9}
                    pathOptions={{ color: '#cf7946', fillColor: '#f6d8b8', fillOpacity: 1, weight: 3 }}
                >
                    <Tooltip>{props.found.name.split(',')[0]}</Tooltip>
                </CircleMarker>
            )}
            {props.draft.length > 0 && <Polyline positions={props.draftGeometry ?? props.draft} pathOptions={{ color: props.draftColor ?? '#cf7946', weight: 4 }} />}
            {props.draft.map((point, index) => (
                <Marker
                    key={index}
                    position={point}
                    title={`Punkt ${index + 1} — przeciągnij, aby przesunąć`}
                    draggable={props.picking}
                    eventHandlers={{
                        dragstart: () => {
                            lastMarkerDrag.current = Infinity;
                        },
                        dragend: (event) => {
                            lastMarkerDrag.current = Date.now();
                            const position = (event.target as L.Marker).getLatLng();
                            props.onMovePoint(index, [position.lat, position.lng]);
                        },
                    }}
                    icon={L.divIcon({ className: 'route-point', html: `<span>${index + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] })}
                />
            ))}
            <ZoomButtons />
        </MapContainer>
    );
}
function ZoomButtons() {
    const map = useMap();
    const controls = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (controls.current) L.DomEvent.disableClickPropagation(controls.current);
    }, []);
    return (
        <div className="map-zoom" ref={controls}>
            <button aria-label="Przybliż mapę" onClick={() => map.zoomIn()}>
                +
            </button>
            <button aria-label="Oddal mapę" onClick={() => map.zoomOut()}>
                −
            </button>
        </div>
    );
}
