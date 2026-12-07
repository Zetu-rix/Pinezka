<?php

namespace App\Services;

use App\Models\Place;
use Illuminate\Support\Facades\DB;

class MapAccess
{
    public static function friendIds(int $userId): array
    {
        return DB::table('friendships')->where('status', 'accepted')
            ->where(fn ($query) => $query->where('user_low_id', $userId)->orWhere('user_high_id', $userId))
            ->get()->map(fn ($row) => $row->user_low_id === $userId ? $row->user_high_id : $row->user_low_id)->all();
    }

    public static function areFriends(int $first, int $second): bool
    {
        return DB::table('friendships')->where('user_low_id', min($first, $second))
            ->where('user_high_id', max($first, $second))->where('status', 'accepted')->exists();
    }

    public static function canReadPlace(Place $place, int $userId): bool
    {
        return $place->user_id === $userId || (self::areFriends($place->user_id, $userId)
            && $place->sharedWith()->where('users.id', $userId)->exists());
    }
}
