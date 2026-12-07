<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class GeocodeController extends Controller
{
    public function __invoke(Request $request)
    {
        $validated = $request->validate(['q' => ['required', 'string', 'min:3', 'max:150']]);
        $query = preg_replace('/\s+/u', ' ', trim($validated['q']));
        if (mb_strlen($query) < 3) {
            throw ValidationException::withMessages(['q' => 'Wpisz co najmniej 3 znaki.']);
        }
        if (! config('services.geocoder.enabled')) {
            return response()->json(['message' => 'Wyszukiwanie jest wyłączone.'], 503);
        }

        $endpoint = rtrim(config('services.geocoder.url'), '/').'/search';
        $key = 'pinezka-geocode:'.hash('sha256', $endpoint.'|pl|'.mb_strtolower($query));
        if (($cached = Cache::get($key)) !== null) {
            return $this->result($cached);
        }

        // A shared cache serializes requests across all users and app workers.
        $lock = Cache::lock('pinezka-geocode-request', 15);
        if (! $lock->get()) {
            return response()->json(['message' => 'Odczekaj chwilę i spróbuj ponownie.'], 429)->header('Retry-After', '2');
        }
        try {
            if (($cached = Cache::get($key)) !== null) {
                return $this->result($cached);
            }
            if (! Cache::add('pinezka-geocode-cooldown', true, 2)) {
                return response()->json(['message' => 'Odczekaj chwilę i spróbuj ponownie.'], 429)->header('Retry-After', '2');
            }
            $response = Http::acceptJson()->withUserAgent(config('services.geocoder.user_agent'))
                ->connectTimeout(3)->timeout(8)->get($endpoint, ['q' => $query, 'format' => 'jsonv2', 'limit' => 5, 'accept-language' => 'pl']);
            $raw = $response->json();
            if (! $response->successful() || ! is_array($raw) || ! array_is_list($raw)) {
                return $this->unavailable();
            }
            $results = [];
            foreach (array_slice($raw, 0, 5) as $item) {
                if (! is_array($item) || ! is_numeric($item['lat'] ?? null) || ! is_numeric($item['lon'] ?? null) || ! is_string($item['display_name'] ?? null)) {
                    continue;
                }
                $lat = (float) $item['lat'];
                $lon = (float) $item['lon'];
                if (! is_finite($lat) || ! is_finite($lon) || abs($lat) > 90 || abs($lon) > 180) {
                    continue;
                }
                $results[] = ['id' => hash('sha256', $lat.','.$lon.','.$item['display_name']), 'name' => mb_substr($item['display_name'], 0, 500), 'position' => [$lat, $lon]];
            }
            Cache::put($key, $results, now()->addDay());

            return $this->result($results);
        } catch (ConnectionException) {
            return $this->unavailable();
        } finally {
            $lock->release();
        }
    }

    private function result(array $results)
    {
        return response()->json(['results' => $results])->header('Cache-Control', 'private, no-store');
    }

    private function unavailable()
    {
        return response()->json(['message' => 'Wyszukiwanie jest chwilowo niedostępne.'], 503);
    }
}
