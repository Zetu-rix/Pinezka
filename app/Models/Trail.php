<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Trail extends Model
{
    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function sharedWith()
    {
        return $this->belongsToMany(User::class, 'trail_shares')->withTimestamps();
    }

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'user_id', 'name', 'description', 'points', 'routing_mode', 'geometry', 'distance_m', 'color'];

    protected function casts(): array
    {
        return ['points' => 'array', 'geometry' => 'array', 'distance_m' => 'float'];
    }
}
