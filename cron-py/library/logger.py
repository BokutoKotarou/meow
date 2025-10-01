import logging
import os

# Menentukan direktori log di dalam folder cron-py
LOG_DIR = os.path.join(os.path.dirname(__file__), '..', 'logs')
# Pastikan folder logs ada, jika tidak buat
if not os.path.exists(LOG_DIR):
    os.makedirs(LOG_DIR)

# Membuat file log dengan nama telegram_bot.log
LOG_FILE = os.path.join(LOG_DIR, 'error.log')

# Fungsi untuk mengonfigurasi logging
def setup_logger():
    """Setup logger untuk aplikasi ini"""
    logger = logging.getLogger()
    logger.setLevel(logging.ERROR)  # Hanya mencatat log dengan level ERROR dan lebih tinggi
    
    # Format log
    formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')

    # File handler untuk menyimpan log di file
    file_handler = logging.FileHandler(LOG_FILE)
    file_handler.setFormatter(formatter)

    # Menambahkan file handler ke logger
    logger.addHandler(file_handler)

    # Console handler untuk menampilkan log ke console (optional)
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)

    return logger

# Memastikan logger telah dikonfigurasi
logger = setup_logger()
