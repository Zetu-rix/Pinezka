<?php

namespace App\Http\Controllers;

use App\Models\Place;
use App\Models\Trail;
use App\Services\MapAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MapCollectionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $friends = MapAccess::friendIds($userId);
        $shared = fn ($query) => $query->whereIn('user_id', $friends)->whereHas('sharedWith', fn ($q) => $q->where('users.id', $userId));

        return response()->json([
            'places' => Place::with(['owner', 'sharedWith'])->where('user_id', $userId)->oldest()->get()->map(fn ($place) => $this->placeData($place, true)),
            'trails' => Trail::with(['owner', 'sharedWith'])->where('user_id', $userId)->oldest()->get()->map(fn ($trail) => $this->trailData($trail, true)),
            'sharedPlaces' => Place::with('owner')->where($shared)->oldest()->get()->map(fn ($place) => $this->placeData($place, false)),
            'sharedTrails' => Trail::with('owner')->where($shared)->oldest()->get()->map(fn ($trail) => $this->trailData($trail, false)),
        ])->header('Cache-Control', 'private, no-store');
    }

    private function placeData(Place $place, bool $owned): array
    {
        return [
            'id' => $place->id, 'name' => $place->name, 'description' => $place->description ?? '',
            'category' => $place->category, 'position' => $place->position,
            'photos' => array_map(fn ($path, $index) => $this->photoUrl($place->id, $index, $path), $place->photos, array_keys($place->photos)),
            'owner' => ['id' => $place->owner->id, 'name' => $place->owner->name],
            'sharedWith' => $owned ? $place->sharedWith->map(fn ($user) => ['id' => $user->id, 'name' => $user->name])->values()->all() : [],
        ];
    }

    private function trailData(Trail $trail, bool $owned): array
    {
        return [
            'id' => $trail->id, 'name' => $trail->name, 'description' => $trail->description ?? '', 'points' => $trail->points, 'routingMode' => $trail->routing_mode ?? 'straight', 'geometry' => $trail->geometry, 'distanceM' => $trail->distance_m, 'color' => $trail->color,
            'owner' => ['id' => $trail->owner->id, 'name' => $trail->owner->name],
            'sharedWith' => $owned ? $trail->sharedWith->map(fn ($user) => ['id' => $user->id, 'name' => $user->name])->values()->all() : [],
        ];
    }

    public function storePlace(Request $request): JsonResponse
    {
        $request->validate(['id' => ['required', 'uuid', Rule::unique('places', 'id')]]);

        return $this->savePlace($request, new Place(['id' => $request->string('id')->toString(), 'user_id' => $request->user()->id]));
    }

    public function updatePlace(Request $request, string $id): JsonResponse
    {
        return $this->savePlace($request, Place::where('user_id', $request->user()->id)->findOrFail($id));
    }

    private function savePlace(Request $request, Place $place): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'not_regex:/^\s*$/u'],
            'description' => ['nullable', 'string', 'max:1500'],
            'category' => ['required', Rule::in(['Natura', 'Jedzenie', 'Kultura', 'Inne'])],
            'position' => ['required', 'array', 'list', 'size:2'],
            'position.0' => ['required', 'numeric', 'between:-90,90'],
            'position.1' => ['required', 'numeric', 'between:-180,180'],
            'photos' => ['present', 'array', 'list', 'max:4'],
            'photos.*' => ['required', 'string', 'max:3000000'],
        ]);
        $oldPaths = $place->photos ?? [];
        $paths = [];
        $createdPaths = [];
        try {
            foreach ($validated['photos'] as $index => $photo) {
                $existing = null;
                foreach ($oldPaths as $oldIndex => $oldPath) {
                    if ($photo === $this->photoUrl($place->id, $oldIndex, $oldPath)) {
                        $existing = $oldPath;
                    }
                }
                if ($existing !== null) {
                    $paths[] = $existing;

                    continue;
                }
                if (! preg_match('#^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$#D', $photo, $matches)) {
                    throw ValidationException::withMessages(["photos.$index" => 'Nieprawidłowy plik zdjęcia.']);
                }
                $bytes = base64_decode($matches[2], true);
                $info = $bytes === false ? false : @getimagesizefromstring($bytes);
                if (! $info || strlen($bytes) > 2 * 1024 * 1024 || $info[0] > 4096 || $info[1] > 4096 || ! in_array($info['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
                    throw ValidationException::withMessages(["photos.$index" => 'Zdjęcie musi być plikiem JPG, PNG lub WebP do 2 MB i 4096 px.']);
                }
                $extension = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'][$info['mime']];
                $path = 'places/'.$request->user()->id.'/'.$place->id.'/'.Str::uuid().'.'.$extension;
                if (! Storage::disk('local')->put($path, $bytes)) {
                    throw new \RuntimeException('Photo storage failed.');
                }
                $createdPaths[] = $path;
                $paths[] = $path;
            }
            $place->fill([
                'name' => trim($validated['name']), 'description' => $validated['description'] ?? '',
                'category' => $validated['category'], 'position' => array_map('floatval', array_values($validated['position'])), 'photos' => $paths,
            ])->save();
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($createdPaths);
            throw $exception;
        }
        Storage::disk('local')->delete(array_values(array_diff($oldPaths, $paths)));

        return $this->index($request);
    }

    public function deletePlace(Request $request, string $id): JsonResponse
    {
        $place = Place::where('user_id', $request->user()->id)->findOrFail($id);
        $paths = $place->photos;
        $place->delete();
        Storage::disk('local')->delete($paths);

        return $this->index($request);
    }

    public function photo(Request $request, string $id, int $index)
    {
        $place = Place::findOrFail($id);
        abort_unless(MapAccess::canReadPlace($place, $request->user()->id), 404);
        $path = $place->photos[$index] ?? null;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    private function photoUrl(string $id, int $index, string $path): string
    {
        return '/pinezka/places/'.$id.'/photos/'.$index.'?v='.substr(hash('sha256', $path), 0, 12);
    }

    public function storeTrail(Request $request): JsonResponse
    {
        $request->validate(['id' => ['required', 'uuid', Rule::unique('trails', 'id')]]);

        return $this->saveTrail($request, new Trail(['id' => $request->string('id')->toString(), 'user_id' => $request->user()->id]));
    }

    public function updateTrail(Request $request, string $id): JsonResponse
    {
        return $this->saveTrail($request, Trail::where('user_id', $request->user()->id)->findOrFail($id));
    }

    private function saveTrail(Request $request, Trail $trail): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'not_regex:/^\s*$/u'], 'description' => ['nullable', 'string', 'max:1500'],
            'color' => ['sometimes', 'nullable', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'routingMode' => ['sometimes', 'in:straight,driving'],
            'points' => ['required', 'array', 'list', 'min:2', 'max:500'], 'points.*' => ['required', 'array', 'list', 'size:2'],
            'points.*.0' => ['required', 'numeric', 'between:-90,90'], 'points.*.1' => ['required', 'numeric', 'between:-180,180'],
        ]);
        $mode = $validated['routingMode'] ?? 'straight';
        $road = $mode === 'driving' ? app(\App\Services\RoadRouter::class)->calculate($validated['points']) : null;
        $trail->fill(['color' => $validated['color'] ?? $trail->color, 'routing_mode' => $mode, 'geometry' => $road['geometry'] ?? null, 'distance_m' => $road['distance_m'] ?? null, 'name' => trim($validated['name']), 'description' => $validated['description'] ?? '', 'points' => array_values(array_map(fn ($point) => array_map('floatval', array_values($point)), $validated['points']))])->save();

        return $this->index($request);
    }

    public function deleteTrail(Request $request, string $id): JsonResponse
    {
        Trail::where('user_id', $request->user()->id)->findOrFail($id)->delete();

        return $this->index($request);
    }
}
