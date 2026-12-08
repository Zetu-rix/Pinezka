<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class RoadRouter
{
    public function calculate(array $points): array
    {
        if (count($points) > 25) {
            throw ValidationException::withMessages(['points' => 'Trasa po drogach może mieć maksymalnie 25 punktów pośrednich.']);
        }
        $coordinates = implode(';', array_map(fn ($p) => sprintf('%.6F,%.6F', $p[1], $p[0]), $points));
        $url = rtrim(config('routing.url'), '/').'/route/v1/driving/'.$coordinates;
        $key = 'road-route:'.hash('sha256', $url);
        if ($cached = Cache::get($key)) {
            return $cached;
        }
        $lock = Cache::lock('road-router-request', 25);
        abort_unless($lock->get(), 429, 'Odczekaj chwilę i spróbuj ponownie.');
        try {
            if ($cached = Cache::get($key)) {
                return $cached;
            }
            abort_unless(Cache::add('road-router-cooldown', true, 2), 429);
            try {
                $response = Http::acceptJson()->withUserAgent('Pinezka/1.0 (local map project)')
                    ->connectTimeout(5)->timeout(20)->get($url, [
                        'overview' => 'full', 'geometries' => 'geojson', 'steps' => 'false',
                        'radiuses' => implode(';', array_fill(0, count($points), '1000')),
                    ]);
            } catch (\Illuminate\Http\Client\ConnectionException) {
                abort(503, 'Wyznaczanie trasy jest chwilowo niedostępne.');
            }
            if (in_array($response->json('code'), ['NoRoute', 'NoSegment'])) {
                throw ValidationException::withMessages(['points' => 'Nie znaleziono połączenia drogowego. Przesuń punkty bliżej dróg.']);
            }
            $raw = $response->json('routes.0.geometry.coordinates');
            $distance = $response->json('routes.0.distance');
            abort_unless($response->successful() && $response->json('code') === 'Ok' && is_array($raw)
                && count($raw) >= 2 && count($raw) <= 100000 && is_numeric($distance) && is_finite((float) $distance) && $distance >= 0, 503);
            $geometry = [];
            foreach ($raw as $p) {
                abort_unless(is_array($p) && count($p) === 2 && is_numeric($p[0]) && is_numeric($p[1])
                    && is_finite((float) $p[0]) && is_finite((float) $p[1]) && abs($p[0]) <= 180 && abs($p[1]) <= 90, 503);
                $geometry[] = [(float) $p[1], (float) $p[0]];
            }
            $result = ['geometry' => $geometry, 'distance_m' => (float) $distance];
            Cache::put($key, $result, now()->addDay());
            return $result;
        } finally {
            $lock->release();
        }
    }
}
