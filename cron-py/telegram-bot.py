import os
from dotenv import load_dotenv
from telegram.ext import Application, CommandHandler, MessageHandler, filters, ConversationHandler
from library.telegram_function import start, menu, daftar, cek_nik, receive_location, cancel, unknown, NIK_INPUT
from typing import cast

# Load environment variables
load_dotenv()

TELE_TOKEN: str = os.getenv("TELE_TOKEN")  # type: ignore
if not TELE_TOKEN:
    raise ValueError("TELE_TOKEN tidak ditemukan di environment variable.")

def main():
    app = Application.builder().token(TELE_TOKEN).build()
    
    conv_handler = ConversationHandler(
        entry_points=[MessageHandler(filters.Regex("^Daftar$"), daftar)],
        states={
            NIK_INPUT: [MessageHandler(filters.TEXT & ~filters.COMMAND, cek_nik)],
        },
        fallbacks=[CommandHandler("cancel", cancel)],
    )
    
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("menu", menu))
    # app.add_handler(CommandHandler("kehadiran", kehadiran))
    # app.add_handler(MessageHandler(filters.Regex("^Check In$"), check_in))
    app.add_handler(MessageHandler(filters.LOCATION, receive_location))
    app.add_handler(conv_handler)
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, unknown))
    
    app.run_polling()

if __name__ == "__main__":
    main()
