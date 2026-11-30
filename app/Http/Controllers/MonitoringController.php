<?php

namespace App\Http\Controllers;

use App\Models\RequestLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class MonitoringController extends Controller
{
    // GET /api/monitoring?menit=60  -> ringkasan Four Golden Signals untuk N menit terakhir
    public function index(Request $request)
    {
        $menit = max(1, min((int) $request->query('menit', 60), 1440));

        // Pakai jam database (NOW()) supaya sama dengan kolom created_at
        $base = fn () => RequestLog::whereRaw('created_at >= NOW() - INTERVAL ? MINUTE', [$menit]);

        $rows  = $base()->get(['method', 'path', 'status', 'duration_ms', 'memory_kb']);
        $total = $rows->count();

        // ---------- 1. LATENCY ----------
        $durasi = $rows->pluck('duration_ms')->all();

        $perEndpoint = $rows
            ->groupBy(fn ($r) => $r->method . ' ' . $r->path)
            ->map(function ($grup, $nama) {
                $d = $grup->pluck('duration_ms')->all();

                return [
                    'endpoint' => $nama,
                    'jumlah'   => count($d),
                    'rata_ms'  => round(array_sum($d) / count($d), 2),
                    'p95_ms'   => $this->persentil($d, 95),
                    'maks_ms'  => round(max($d), 2),
                    'error'    => $grup->where('status', '>=', 400)->count(),
                ];
            })
            ->sortByDesc('jumlah')
            ->values();

        $latency = [
            'rata_ms' => $total ? round(array_sum($durasi) / $total, 2) : 0,
            'p95_ms'  => $this->persentil($durasi, 95),
            'maks_ms' => $total ? round(max($durasi), 2) : 0,
        ];

        // ---------- 2. TRAFFIC ----------
        $perMenit = $base()
            ->selectRaw("DATE_FORMAT(created_at, '%H:%i') as menit, COUNT(*) as jumlah, ROUND(AVG(duration_ms), 2) as rata_ms, SUM(status >= 400) as error")
            ->groupBy('menit')
            ->orderByDesc('menit')
            ->limit(30)
            ->get()
            ->reverse()
            ->values();

        $traffic = [
            'total_request'     => $total,
            'request_per_menit' => round($total / $menit, 2),
            'per_method'        => $rows->groupBy('method')->map->count(),
            'per_menit'         => $perMenit,
        ];

        // ---------- 3. ERRORS ----------
        $err4 = $rows->whereBetween('status', [400, 499])->count();
        $err5 = $rows->where('status', '>=', 500)->count();

        $errors = [
            'error_4xx'    => $err4,
            'error_5xx'    => $err5,
            'persen_error' => $total ? round(($err4 + $err5) / $total * 100, 2) : 0,
            'per_status'   => $rows->groupBy('status')->map->count()->sortKeys(),
        ];

        // ---------- 4. SATURATION ----------
        $batas    = ini_get('memory_limit');
        $puncak   = memory_get_peak_usage(true);
        $dbUkuran = DB::selectOne(
            'SELECT ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) AS mb
             FROM information_schema.tables WHERE table_schema = ?',
            [DB::getDatabaseName()]
        )->mb;

        $saturation = [
            'request_berjalan'    => max(0, (int) Cache::get('monitor_inflight', 0)),
            'memori_rata_mb'      => $total ? round($rows->avg('memory_kb') / 1024, 2) : 0,
            'memori_maks_mb'      => $total ? round($rows->max('memory_kb') / 1024, 2) : 0,
            'memori_proses_mb'    => round($puncak / 1024 / 1024, 2),
            'batas_memori_php'    => $batas,
            'ukuran_database_mb'  => (float) $dbUkuran,
            'baris_log_tersimpan' => RequestLog::count(),
            'beban_cpu'           => function_exists('sys_getloadavg') ? sys_getloadavg() : null, // null di Windows
        ];

        return response()->json([
            'jendela_menit' => $menit,
            'latency'       => $latency + ['per_endpoint' => $perEndpoint],
            'traffic'       => $traffic,
            'errors'        => $errors,
            'saturation'    => $saturation,
            'log_terbaru'   => RequestLog::latest('id')
                ->take(15)
                ->get(['created_at', 'method', 'path', 'status', 'duration_ms']),
        ]);
    }

    // Persentil sederhana: p95 = nilai yang 95% request-nya lebih cepat dari itu
    private function persentil(array $nilai, int $p): float
    {
        if (! $nilai) {
            return 0;
        }

        sort($nilai);
        $indeks = (int) ceil($p / 100 * count($nilai)) - 1;

        return round($nilai[max(0, $indeks)], 2);
    }
}