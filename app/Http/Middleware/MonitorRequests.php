<?php

namespace App\Http\Middleware;

use App\Models\RequestLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class MonitorRequests
{
    // Dipanggil saat request MASUK: catat waktu mulai dan tambah penghitung "sedang berjalan".
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->is('api/monitoring*')) {
            $request->attributes->set('mulai', microtime(true));
            Cache::add('monitor_inflight', 0);
            Cache::increment('monitor_inflight');
        }

        return $next($request);
    }

    // Dipanggil SETELAH jawaban terkirim ke klien, jadi pencatatan tidak memperlambat respons.
    public function terminate(Request $request, Response $response): void
    {
        if ($request->is('api/monitoring*')) {
            return; // endpoint monitoring tidak ikut dihitung
        }

        Cache::decrement('monitor_inflight');

        try {
            $durasi = round((microtime(true) - $request->attributes->get('mulai', microtime(true))) * 1000, 2);
            $status = $response->getStatusCode();

            $data = [
                'method'      => $request->method(),
                'path'        => $request->route()?->uri() ?? $request->path(),
                'status'      => $status,
                'duration_ms' => $durasi,
                'memory_kb'   => (int) (memory_get_peak_usage(true) / 1024),
                'ip'          => $request->ip(),
            ];

            RequestLog::create($data);

            // Logging ke file storage/logs/monitoring-TANGGAL.log, level sesuai status
            $level = $status >= 500 ? 'error' : ($status >= 400 ? 'warning' : 'info');
            Log::build([
                'driver' => 'daily',
                'path'   => storage_path('logs/monitoring.log'),
                'days'   => 14,
            ])->$level('request', $data);
        } catch (\Throwable $e) {
            // Monitoring tidak boleh membuat API ikut error
        }
    }
}