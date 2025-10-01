import requests
from dotenv import load_dotenv
import os
from .logger import logger

load_dotenv()

def send_telegram_message(message, chat_id=None, title=None):
    """Mengirim pesan ke Telegram menggunakan Bot API"""
    bot_token = os.getenv("TELE_TOKEN")  # Mendapatkan token bot dari env
    if not bot_token:
        logger.error("Telegram bot token is not set in environment variables.")
        return

    # Jika chat_id kosong, ambil dari env
    if chat_id is None:
        chat_id = os.getenv("TELE_CHAT_ID")
    
    if not chat_id:
        logger.error("Chat ID is not provided and not set in environment variables.")
        return

    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"

    if title:
        formatted_message = f"<b>{title}</b>\n\n{message}"  # Menggunakan HTML formatting
    else:
        formatted_message = message  # Hanya menampilkan pesan jika title tidak tersedia
    
    params = {
        'chat_id': chat_id,
        'text': formatted_message,
        'parse_mode': 'HTML'
    }
    
    try:
        response = requests.post(url, data=params)
        response.raise_for_status()  # Jika status bukan 200, akan muncul exception
        logger.info(f"Message sent to Telegram: {title}\n{message}")  # Log informasi sukses
    except Exception as e:
        logger.error(f"Failed to send message to Telegram: {e}")  # Log error jika gagal
