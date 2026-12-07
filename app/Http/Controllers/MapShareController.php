<?php

namespace App\Http\Controllers;

use App\Models\Place;
use App\Models\Trail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MapShareController extends Controller
{
    public function store(Request $request, string $kind, string $id)
    {
        $item = $this->owned($request, $kind, $id);
        $data = $request->validate(['user_id' => ['required', 'integer', 'exists:users,id']]);
        DB::transaction(function () use ($request, $item, $data) {
            // Lock the pair while granting access; friendship removal uses the same lock.
            $friendship = DB::table('friendships')->where('user_low_id', min($request->user()->id, $data['user_id']))
                ->where('user_high_id', max($request->user()->id, $data['user_id']))->lockForUpdate()->first();
            if (! $friendship || $friendship->status !== 'accepted') {
                throw ValidationException::withMessages(['user_id' => 'Najpierw zaakceptujcie zaproszenie do znajomych.']);
            }
            $item->sharedWith()->syncWithoutDetaching([$data['user_id']]);
        });

        return app(MapCollectionController::class)->index($request);
    }

    public function destroy(Request $request, string $kind, string $id, int $userId)
    {
        $this->owned($request, $kind, $id)->sharedWith()->detach($userId);

        return app(MapCollectionController::class)->index($request);
    }

    private function owned(Request $request, string $kind, string $id): Place|Trail
    {
        $model = $kind === 'places' ? Place::class : Trail::class;

        return $model::where('user_id', $request->user()->id)->findOrFail($id);
    }
}
