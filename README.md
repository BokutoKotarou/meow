# hris
human resource information  system
## Payroll
1. select employee by corporate
2. select attendance data filter by checkIn between start_date and end_date
3. result 2 data array (employee_data, attendance_data)
4. group or count attendance_data by employee_id, 
5. finish json result may be like this 

```json
{
    "employee_id": "xxxx",
    "basic_salary": "",
    "working_day_qty": 20, // diambil dari count attendance_data
    "legal_off_day_qty": 2, // diambil dari count 'approved' leave_request
    "illegal_off_day_qty": 3 // diambil dari selisih hari aktif - (working_day_qty + legal_off_day_qty) 
}
```

Ijin 3 :
1. mengurangi A (basic_salary, transport, meal)
2. mengirangi B basic_salary only
3. tidak mengurangi apa apa C

weekly
jika z < 7 > z cegah
active_day = 5
holiday = 2

```json
{
    "employee_id": "xxxx",
    "basic_salary": "",
    "working_day_qty": 3, // diambil dari count attendance_data
    "permission": 1, 
    "detail_permission": 
    {
        "A": 1,
        "B": 0,
        "C": 0,    
    },
    "selisih": "active_day - (working_day_qty + permission)", // selisih e masuk dek permiiison A
}
```

## REDIS

### Webhook Queue dengan BullMQ & ioredis

Sistem HRIS ini menggunakan **BullMQ** (penerus Bull) dan **ioredis** untuk menangani antrian (queue) webhook secara scalable dan modern. Berikut rangkuman setup dan alur penggunaannya:

#### 1. Instalasi
- Uninstall Bull lama: `npm uninstall bull`
- Install BullMQ: `npm install bullmq`
- Install ioredis (sudah dependency BullMQ): `npm install ioredis`

#### 2. Struktur File Utama
- `src/queue/queue-client-mq.js` → Untuk menambah job ke queue (producer)
- `src/queue/webhook-worker-mq.js` → Worker untuk memproses job webhook

#### 3. Cara Kerja
- **Main app** menerima webhook dari provider, lalu menambah job ke Redis queue menggunakan BullMQ.
- **Worker** (proses terpisah) mengambil job dari queue dan meneruskan (forward) ke endpoint client.
- Semua komunikasi dengan Redis menggunakan ioredis (otomatis via BullMQ).

#### 4. Contoh Kode Producer (add job)
```js
import { Queue } from 'bullmq';
const connection = { host: '127.0.0.1', port: 6379 };
const webhookQueue = new Queue('webhook-forward', { connection });
await webhookQueue.add('webhook', { destination_url, request, ... });
```

#### 5. Contoh Kode Worker
```js
import { Worker } from 'bullmq';
const connection = { host: '127.0.0.1', port: 6379 };
const worker = new Worker('webhook-forward', async job => {
  // Forward ke client pakai axios
}, { connection });
```

#### 6. Monitoring & Error Handling
- BullMQ otomatis reconnect ke Redis jika Redis down.
- Gunakan event handler (`worker.on('error', ...)`) untuk notifikasi error Redis.
- Gunakan opsi `removeOnComplete` dan `removeOnFail` untuk mencegah Redis overload.

#### 7. Best Practice
- Jalankan worker dan main app sebagai proses terpisah.
- Satu Redis bisa digunakan untuk banyak queue/worker (misal: webhook, email, notifikasi).
- Monitor memory Redis dan lakukan clean/prune jika job sangat banyak.

#### 8. Keuntungan
- Kompatibel dengan Redis 5, 6, 7, 8.
- Scalable, reliable, dan future-proof.
- Tidak perlu checkRedisHealth manual, cukup gunakan event handler BullMQ.

---
