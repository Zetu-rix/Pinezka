<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('friendships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_low_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('user_high_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('requester_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 10)->default('pending');
            $table->timestamps();
            $table->unique(['user_low_id', 'user_high_id']);
        });
        foreach (['place', 'trail'] as $type) {
            Schema::create($type.'_shares', function (Blueprint $table) use ($type) {
                $table->id();
                $table->foreignUuid($type.'_id')->constrained($type.'s')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->timestamps();
                $table->unique([$type.'_id', 'user_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('trail_shares');
        Schema::dropIfExists('place_shares');
        Schema::dropIfExists('friendships');
    }
};
