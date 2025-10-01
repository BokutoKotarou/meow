import EasyLink from "easylink-js";

// Inisialisasi EasyLink
const easyLink = new EasyLink({
  host: "http://192.168.106:5005",
  serialNumber: "616202024381635",
});

async function checkLogs() {
  try {
    console.log("🔄 Inisialisasi perangkat...");
    await easyLink.init();

    console.log("📅 Sinkronisasi tanggal dan waktu...");
    await easyLink.syncDateTime();

    console.log("✅ Mendapatkan log scan terbaru...");
    const logs = await easyLink.getNewScanLogs();

    if (logs && logs.length > 0) {
      console.log("📥 Log Scan Diterima:", logs);
    } else {
      console.log("ℹ️ Tidak ada log baru.");
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

// Jalankan fungsi
checkLogs();
