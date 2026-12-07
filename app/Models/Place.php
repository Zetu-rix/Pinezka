<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Place extends Model
{
    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function sharedWith()
    {
        return $this->belongsToMany(User::class, 'place_shares')->withTimestamps();
    }

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'user_id', 'name', 'description', 'category', 'position', 'photos'];

    protected function casts(): array
    {
        return ['position' => 'array', 'photos' => 'array'];
    }
}
