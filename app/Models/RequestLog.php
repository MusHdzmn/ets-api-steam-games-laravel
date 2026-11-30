<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RequestLog extends Model
{
    public $timestamps = false;

    protected $fillable = ['method', 'path', 'status', 'duration_ms', 'memory_kb', 'ip'];
}