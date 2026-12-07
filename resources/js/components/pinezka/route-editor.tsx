import { ArrowDown, ArrowUp, MapPin, Trash2 } from 'lucide-react';
import type { Coordinate } from './types';

export default function RouteEditor({
    points,
    onChange,
    onFocus,
}: {
    points: Coordinate[];
    onChange: (points: Coordinate[]) => void;
    onFocus: (point: Coordinate) => void;
}) {
    function move(index: number, direction: -1 | 1) {
        const next = [...points];
        [next[index], next[index + direction]] = [next[index + direction], next[index]];
        onChange(next);
    }
    return (
        <div className="pn-route-editor">
            <h3>Punkty Twojej trasy</h3>
            <p>Kliknij mapę, żeby dodać punkt. Przeciągnij numerowaną pinezkę, żeby zmienić jej położenie.</p>
            {!points.length && (
                <div className="pn-empty">
                    <MapPin size={28} />
                    <p>Zaznacz początek swojej trasy.</p>
                </div>
            )}
            {points.map((point, index) => (
                <div className="pn-route-stop" key={index}>
                    <button className="pn-stop-position" onClick={() => onFocus([...point])} aria-label={`Pokaż punkt ${index + 1} na mapie`}>
                        <span>{index + 1}</span>
                        <div>
                            <strong>{index === 0 ? 'Początek' : index === points.length - 1 ? 'Koniec' : `Punkt ${index + 1}`}</strong>
                            <small>{point.map((value) => value.toFixed(4)).join(', ')}</small>
                        </div>
                    </button>
                    <div className="pn-stop-actions">
                        <button aria-label={`Przesuń punkt ${index + 1} wcześniej`} disabled={index === 0} onClick={() => move(index, -1)}>
                            <ArrowUp size={14} />
                        </button>
                        <button
                            aria-label={`Przesuń punkt ${index + 1} później`}
                            disabled={index === points.length - 1}
                            onClick={() => move(index, 1)}
                        >
                            <ArrowDown size={14} />
                        </button>
                        <button aria-label={`Usuń punkt ${index + 1}`} onClick={() => onChange(points.filter((_, position) => position !== index))}>
                            <Trash2 size={14} />
                        </button>
                    </div>
                </div>
            ))}
            <p className="pn-route-limit">{points.length}/500 punktów · minimum 2 do zapisu</p>
        </div>
    );
}
