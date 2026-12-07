<?php

namespace App\Http\Controllers;

use App\Models\Place;
use App\Models\Trail;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FriendshipController extends Controller
{
    public function index(Request $request)
    {
        $id = $request->user()->id;
        $relations = DB::table('friendships')->where(fn ($q) => $q->where('user_low_id', $id)->orWhere('user_high_id', $id))->get();
        $users = User::whereIn('id', $relations->map(fn ($r) => $r->user_low_id === $id ? $r->user_high_id : $r->user_low_id))->get()->keyBy('id');

        return response()->json(['friends' => $relations->map(fn ($row) => [
            'id' => $row->id,
            'user' => ['id' => ($user = $users[$row->user_low_id === $id ? $row->user_high_id : $row->user_low_id])->id, 'name' => $user->name],
            'status' => $row->status === 'accepted' ? 'accepted' : ($row->requester_id === $id ? 'outgoing' : 'incoming'),
        ])->values()])->header('Cache-Control', 'private, no-store');
    }

    public function search(Request $request)
    {
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:60']]);
        $term = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], trim($data['q']));
        if (mb_strlen(trim($data['q'])) < 2) {
            throw ValidationException::withMessages(['q' => 'Wpisz co najmniej 2 znaki.']);
        }

        return response()->json(['users' => User::where('id', '!=', $request->user()->id)
            ->whereRaw("name LIKE ? ESCAPE '!'", ['%'.$term.'%'])->orderBy('name')->orderBy('id')->limit(20)->get(['id', 'name']),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request)
    {
        $data = $request->validate(['user_id' => ['required', 'integer', 'exists:users,id']]);
        $id = $request->user()->id;
        if ($id === (int) $data['user_id']) {
            throw ValidationException::withMessages(['user_id' => 'Nie możesz zaprosić siebie.']);
        }
        $inserted = DB::table('friendships')->insertOrIgnore([
            'user_low_id' => min($id, $data['user_id']), 'user_high_id' => max($id, $data['user_id']),
            'requester_id' => $id, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now(),
        ]);
        if (! $inserted) {
            throw ValidationException::withMessages(['user_id' => 'Zaproszenie lub znajomość już istnieje. Odśwież listę.']);
        }

        return $this->index($request);
    }

    public function accept(Request $request, int $id)
    {
        $row = $this->relation($request, $id);
        abort_if($row->requester_id === $request->user()->id || $row->status !== 'pending', 403);
        DB::table('friendships')->where('id', $id)->where('status', 'pending')->update(['status' => 'accepted', 'updated_at' => now()]);

        return $this->index($request);
    }

    public function destroy(Request $request, int $id)
    {
        $row = $this->relation($request, $id);
        DB::transaction(function () use ($row) {
            DB::table('friendships')->where('id', $row->id)->lockForUpdate()->first();
            // Removing a friendship also removes its grants, so re-adding a friend never restores old access.
            foreach (['place' => Place::class, 'trail' => Trail::class] as $type => $model) {
                DB::table($type.'_shares')->where(function ($q) use ($row, $type, $model) {
                    $q->where(fn ($a) => $a->where('user_id', $row->user_low_id)->whereIn($type.'_id', $model::where('user_id', $row->user_high_id)->select('id')))
                        ->orWhere(fn ($a) => $a->where('user_id', $row->user_high_id)->whereIn($type.'_id', $model::where('user_id', $row->user_low_id)->select('id')));
                })->delete();
            }
            DB::table('friendships')->where('id', $row->id)->delete();
        });

        return $this->index($request);
    }

    private function relation(Request $request, int $id): object
    {
        return DB::table('friendships')->where('id', $id)
            ->where(fn ($q) => $q->where('user_low_id', $request->user()->id)->orWhere('user_high_id', $request->user()->id))->firstOrFail();
    }
}
