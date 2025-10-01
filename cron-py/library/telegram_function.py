import os
import sys
from datetime import datetime, timedelta
import pytz
import requests
from dotenv import load_dotenv
from telegram import Update, ReplyKeyboardMarkup, KeyboardButton
from telegram.ext import ConversationHandler, CallbackContext
from library.logger import logger
from library.db_connection_pool import get_connection, close_connection
from library.send_telegram import send_telegram_message

def get_datetime_gmt7():
    utc_now = datetime.now(pytz.UTC)
    gmt7_zone = pytz.timezone("Asia/Jakarta")
    gmt7_time = utc_now.astimezone(gmt7_zone)
    return gmt7_time

def convert_utc_to_gmt7(utc_time_str):
    """Mengonversi waktu dari UTC ke GMT+7 (WIB)."""
    utc_zone = pytz.utc
    gmt7_zone = pytz.timezone("Asia/Jakarta")

    # Parsing string waktu ke datetime
    utc_time = datetime.strptime(utc_time_str, "%Y-%m-%d %H:%M:%S")

    # Menambahkan zona waktu UTC
    utc_time = utc_zone.localize(utc_time)

    # Konversi ke zona waktu GMT+7
    gmt7_time = utc_time.astimezone(gmt7_zone)

    # Format ulang menjadi string
    return gmt7_time.strftime("%Y-%m-%d %H:%M:%S")

def calculate_distance(lat1, lon1, lat2, lon2):
    from math import radians, cos, sin, sqrt, atan2

    R = 6371.0  # Radius bumi dalam km
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat / 2)**2 + cos(lat1) * cos(lat2) * sin(dlon / 2)**2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return R * c  # Jarak dalam km

NIK_INPUT = 1

async def start(update: Update, context: CallbackContext) -> None:
    keyboard = [["Daftar"]]
    reply_markup = ReplyKeyboardMarkup(keyboard, one_time_keyboard=True, resize_keyboard=True)
    
    if update.message:
        await update.message.reply_text(
            "Selamat datang di Bot HRIS!\n\n"
            "Silakan pilih menu di bawah ini:",
            reply_markup=reply_markup
        )
    else:
        # Bisa log error atau abaikan
        pass

async def menu(update: Update, context: CallbackContext) -> None:
    try:
        keyboard = [["Data Absen"], [KeyboardButton("Check In", request_location=True)], ["Check Out"]]
        reply_markup = ReplyKeyboardMarkup(keyboard, resize_keyboard=True)
        if update.message:
            await update.message.reply_text("Silakan pilih menu:", reply_markup=reply_markup)
        else:
            # Bisa log error atau abaikan
            pass
        # await update.message.reply_text("Silakan pilih menu:", reply_markup=reply_markup)
    except Exception as e:
        logger.error(f"Error in menu function: {e}")
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan menu, coba lagi nanti.")

async def daftar(update: Update, context: CallbackContext) -> int:
    try:
        # await update.message.reply_text("Silakan masukkan NIK Anda:")
        if update.message:
            await update.message.reply_text("Silakan masukkan NIK Anda:")
        else:
            # Bisa log error atau abaikan
            pass
        return NIK_INPUT
    except Exception as e:
        logger.error(f"Error in daftar function: {e}")
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan daftar, coba lagi nanti.")
        return ConversationHandler.END

async def cek_nik(update: Update, context: CallbackContext) -> int:
    connection = get_connection()
    if not connection:
        logger.error("Database connection lost in cek_nik function.")
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan koneksi db, coba lagi nanti.")
        return ConversationHandler.END
    
    cursor_connection = connection.cursor(dictionary=True)
    try:
        if update.message and update.message.text:
            nik = update.message.text
        else:
            # Kirim pesan error ke user jika memungkinkan, atau log error
            if update.effective_chat:
                await context.bot.send_message(chat_id=update.effective_chat.id, text="NIK tidak ditemukan, silakan input ulang.")
            elif update.message:
                await update.message.reply_text("NIK tidak ditemukan, silakan input ulang.")
            else:
                logger.error("update.message dan effective_chat None, tidak bisa mendapatkan NIK.")
            return ConversationHandler.END

        user_data = get_user_by_nik(nik, cursor_connection)
        
        if user_data:
            if update.effective_chat:
                update_chat_id_in_db(user_data['employee_id'], update.effective_chat.id, connection, cursor_connection)
                keyboard = [["Data Absen"], ["Check In"], ["Check Out"]]
                reply_markup = ReplyKeyboardMarkup(keyboard, resize_keyboard=True)
            
            # await update.message.reply_text(
            #         f"Data ditemukan:\n\n"
            #         f"Nama: {user_data['nick_name']}\n"
            #         f"Department: {user_data['dept_name']}\n"
            #         f"Corporate: {user_data['corp_name']}\n",
            #         reply_markup=reply_markup
            #     )
            if update.message:
                # await update.message.reply_text("Silakan masukkan NIK Anda:")
                await update.message.reply_text(
                    f"Data ditemukan:\n\n"
                    f"Nama: {user_data['nick_name']}\n"
                    f"Department: {user_data['dept_name']}\n"
                    f"Corporate: {user_data['corp_name']}\n",
                    reply_markup=reply_markup
                )
            else:
                # Bisa log error atau abaikan
                pass
        else:
            reply_markup = ReplyKeyboardMarkup([["Daftar"]], one_time_keyboard=True, resize_keyboard=True)
            # await update.message.reply_text(
            #     "NIK tidak ditemukan. Silakan registrasi terlebih dahulu di: https://hris.bisbas.id",
            #     reply_markup=reply_markup
            # )
            if update.message:
                await update.message.reply_text(
                    "NIK tidak ditemukan. Silakan registrasi terlebih dahulu di: https://hris.bisbas.id",
                    reply_markup=reply_markup
                )
            else:
                pass
                
        return ConversationHandler.END
    except Exception as e:
        logger.error(f"Error in cek_nik function: {e}", exc_info=True)
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan, coba lagi nanti.")
        return ConversationHandler.END
    finally:
        cursor_connection.close()
        close_connection(connection)

def get_user_by_nik(nik: str, cursor_connection):
    try:
        cursor_connection.execute("""SELECT employees.employee_id, employees.nick_name, departments.name as dept_name, corporates.name as corp_name FROM employees 
                       LEFT JOIN departments ON employees.department_id = departments.department_id 
                       LEFT JOIN users ON employees.employee_id = users.employee_id
                       LEFT JOIN corporates ON users.corporate_id = corporates.corporate_id
                       WHERE employees.id_number = %s""", (nik,))
        return cursor_connection.fetchone()
    except Exception as e:
        logger.error(f"Error in get_user_by_nik function: {e}")
        return None

def update_chat_id_in_db(employee_id: str, chat_id: int, connection, cursor_connection):
    try:
        cursor_connection.execute("""
                       UPDATE employees SET telegram_chat_id = %s WHERE employee_id = %s
                       """, (chat_id, employee_id))
        connection.commit()
    except Exception as e:
        logger.error(f"Error in update_chat_id_in_db function: {e}")

async def kehadiran(update: Update, context: CallbackContext) -> int:
    try:
        if update.message : 
            await update.message.reply_text("Mohon tunggu sebentar, sedang diproses:")
        else :
            pass

        await cek_kehadiran_tujuh_hari(update, context)
        return ConversationHandler.END 

    except Exception as e:
        logger.error(f"Error in daftar function: {e}")
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan, coba lagi nanti.")
        return ConversationHandler.END

async def cek_kehadiran_tujuh_hari(update: Update, context: CallbackContext) -> int:
    connection = get_connection()

    if not connection:
        logger.error("Database connection lost in cek_nik function.")
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan, coba lagi nanti.")
        return ConversationHandler.END

    cursor_connection = connection.cursor(dictionary=True)
    try:
        title_message = f"=== Data Kehadiran ==="
        main_message = ""

        # tahun_sekarang = now.year
        # bulan_sekarang = now.month
        # now = datetime.now()
        # now_str = now.strftime("%Y-%m-%d %H:%M:%S")
        # now_gmt7 = datetime.strptime(convert_utc_to_gmt7(now_str), "%Y-%m-%d %H:%M:%S")
        
        end_date = get_datetime_gmt7().date()
        # end_date = now_gmt7.date()
        start_date = end_date - timedelta(days=7)
        
        if update.effective_chat:
            employee_chat_id = update.effective_chat.id
        else:
            # Kirim pesan error ke user jika memungkinkan, atau log error
            if update.message:
                await update.message.reply_text("Terjadi kesalahan: chat tidak ditemukan.")
            else:
                # Atau log error
                logger.error("effective_chat is None, tidak bisa mendapatkan chat_id.")
            return ConversationHandler.END

        cursor_connection.execute("""SELECT employees.employee_id, employees.nick_name, departments.name
                        FROM employees 
                        LEFT JOIN departments ON employees.department_id = departments.department_id
                        WHERE employees.telegram_chat_id = %s""", (employee_chat_id,))
        employee_data = cursor_connection.fetchone()

        if not employee_data:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Silahkan Daftar dahulu..")
            return ConversationHandler.END

        employee_id = employee_data["employee_id"]
        nickname = employee_data["nick_name"]
        department_name = employee_data["name"]

        cursor_connection.execute("""
        SELECT check_in, check_out, work_date 
        FROM attendances 
        WHERE (DATE(work_date) BETWEEN %s AND %s)
        AND employee_id LIKE %s ORDER BY work_date ASC
        """, 
        (start_date, end_date, employee_id,))

        attendance_data = cursor_connection.fetchall()

        if not attendance_data:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Tidak ada data absen 7 hari terakhir..")
            return ConversationHandler.END
            # await send_telegram_message("Tidak ada data absen bulan ini.", update.effective_chat.id, title_message)
            # return None

        main_message += f"Name         : {nickname},\n\n"

        # Create dictionary of existing attendance data
        attendance_dict = {ad["work_date"]: ad for ad in attendance_data}

        # Loop through all dates in range
        current_date = start_date
        while current_date <= end_date:
            tanggal_str = current_date.strftime("%A, %d %B %Y")
            
            # Get attendance data if exists, else None
            attendance = attendance_dict.get(current_date)
            
            check_in = "❌"
            check_out = "❌"
            
            if attendance:
                check_in = "❌" if attendance["check_in"] is None else f"✅ {convert_utc_to_gmt7(str(attendance['check_in']))}"
                check_out = "❌" if attendance["check_out"] is None else f"✅ {convert_utc_to_gmt7(str(attendance['check_out']))}"
            
            main_message += f"{tanggal_str}\n"
            main_message += f"Check in      :  {check_in}\n"
            main_message += f"Check out    :  {check_out}\n\n"
            
            current_date += timedelta(days=1)

        send_telegram_message(main_message,update.effective_chat.id, title_message)
        return ConversationHandler.END

    except Exception as e:
        logger.error(f"Error in cek_nik function: {e}", exc_info=True)
        if update.effective_chat:
            await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan, coba lagi nanti.")
        return ConversationHandler.END
    finally:
        cursor_connection.close()
        # connection.close()
        close_connection(connection)

async def cancel(update: Update, context: CallbackContext) -> int:
    if update.message:
        await update.message.reply_text("Pendaftaran dibatalkan.")
    else :
        pass
        
    return ConversationHandler.END

async def unknown(update: Update, context: CallbackContext) -> int:
    if update.message:
        if update.message.text == "Data Absen":
            return await kehadiran(update, context)
        await update.message.reply_text("Perintah tidak dikenali. Gunakan /menu untuk melihat menu.")
        return ConversationHandler.END
    else:
        logger.error("Received an unknown command, but update.message is None.")
        return ConversationHandler.END

async def receive_location(update: Update, context: CallbackContext) -> int:
    """Menerima lokasi dari pengguna dan validasi dengan lokasi kantor."""
    if update.effective_chat:
        employee_chat_id = update.effective_chat.id
    else:
        # Kirim pesan error ke user jika memungkinkan, atau log error
        if update.message:
            await update.message.reply_text("Terjadi kesalahan: chat tidak ditemukan.")
        else:
            # Atau log error
            logger.error("effective_chat is None, tidak bisa mendapatkan chat_id.")
        return ConversationHandler.END

    if update.message and update.message.location:
        user_location = update.message.location
    else:
        if update.message:
            await update.message.reply_text("Gagal mendapatkan lokasi. Silakan coba lagi.")
        else:
            logger.error("update.message None, tidak bisa mendapatkan lokasi.")
        return ConversationHandler.END
    
    connection = get_connection()
    if not connection:
        logger.error("Database connection lost in cek_nik function.")
        await context.bot.send_message(chat_id=update.effective_chat.id, text="Terjadi kesalahan, connection lost coba lagi nanti.")
        return ConversationHandler.END

    cursor_connection = connection.cursor(dictionary=True)

    # get setting corporate apakah memperbilehkan check in via telegram
    cursor_connection.execute("""
        SELECT 
            employees.employee_id,
            employees.telegram_chat_id,
            employees.id_number,
            users.corporate_id,
            corporates.presence_method,
            corporates.latitude,
            corporates.longitude,
            corporates.radius_tolerance
        FROM employees
        INNER JOIN users 
            ON employees.employee_id = users.employee_id
            AND users.status = %s
        LEFT JOIN corporates 
            ON users.corporate_id = corporates.corporate_id
        WHERE employees.telegram_chat_id = %s
    """, ('ACTIVE', employee_chat_id))

    employee_data = cursor_connection.fetchone()

    if not employee_data:
        await context.bot.send_message(chat_id=update.effective_chat.id, text="Silahkan Daftar dahulu..")
        return ConversationHandler.END

    if employee_data['presence_method'] == "FINGERSPOT":
        await context.bot.send_message(chat_id=employee_chat_id, text="Perusahaan Anda belum mengijinkan fitur ini...")
        return ConversationHandler.END

    # cek attendance hari ini sudah ada belum
    cursor_connection.execute("""
        SELECT COUNT(*) as jumlah_attendance 
        FROM attendances 
        WHERE employee_id = %s AND DATE(work_date) = %s
    """, (employee_data["employee_id"], get_datetime_gmt7().date(),))

    jum_exist_attendance = cursor_connection.fetchone()

    if jum_exist_attendance['jumlah_attendance'] > 0:
        await context.bot.send_message(chat_id=employee_chat_id, text="Anda sudah melakukan check in hari ini...")
        return ConversationHandler.END

    OFFICE_LAT = employee_data['latitude']
    OFFICE_LON = employee_data['longitude']
    RADIUS_TOLERANSI = employee_data['radius_tolerance']
    user_lat = user_location.latitude
    user_lon = user_location.longitude
    distance = calculate_distance(user_lat, user_lon, OFFICE_LAT, OFFICE_LON) * 1000

    if distance <= RADIUS_TOLERANSI:
        keyboard = [["Data Absen"], ["Check In"], ["Check Out"]]
        reply_markup = ReplyKeyboardMarkup(keyboard, resize_keyboard=True)

        if update.message:
            await update.message.reply_text(f"✅ Check-in berhasil! (Jarak: {distance:.2f} m)")
        else :
            pass
            
        # kirim ke api
        save_check_in_by_tele(user_lat, user_lon, employee_data['employee_id'], employee_chat_id, employee_data['corporate_id'], employee_data['id_number'], connection, cursor_connection)
        return ConversationHandler.END
    else:
        keyboard = [["Data Absen"], ["Check In"], ["Check Out"]]
        reply_markup = ReplyKeyboardMarkup(keyboard, resize_keyboard=True)

        if update.message :
            await update.message.reply_text(f"❌ Gagal! Anda berada di luar radius check-in. (Jarak: {distance:.2f} m)")
        else :
            pass

        return ConversationHandler.END

def save_check_in_by_tele(lat, lon, employee_id: str, chat_id: int, corporate_id: str, id_number: str, connection, cursor_connection):
    # now = datetime.now()
    # now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    # now_gmt7 = datetime.strptime(convert_utc_to_gmt7(now_str), "%Y-%m-%d %H:%M:%S")
    # work_date = now_gmt7.date()
    work_date = get_datetime_gmt7().date()

    try:
        webhook_data = {
            "type": "attlog",
            "cloud_id": corporate_id,
            "device": "telegram",
            "data": {
                "pin": id_number,
                "scan": get_datetime_gmt7().strftime("%Y-%m-%d %H:%M"),
                "verify": "1",
                "status_scan": "0",
                "lat": lat,
                "lon": lon,
                "employee_id": employee_id,
                "work_date": work_date.strftime("%Y-%m-%d")
            }
        }

        # post json data via postman :
        # {"type":"attlog", "cloud_id":"d309a6857e05b272a746397ac13dd92d", "device":"telegram", "data":{"pin":"3571012108890002", "scan":"2025-03-04 04:00", "verify":"1", "status_scan":"0"}}

        # print(webhook_data)
        if os.getenv('DEV') == 'DEV':
            webhook_url = 'http://localhost:3001/api/webhooks/receive'
        else :
            webhook_url = 'https://api-hris.bisbas.id/api/webhooks/receive'
        
        response = requests.post(webhook_url, json=webhook_data, timeout=10)  # Added timeout
        # print(response)
        response_data = response.json()

        # print(response_data)

        if response.status_code == 200 and response_data.get('code') == 0:
            send_telegram_message("✅ Check-in berhasil disimpan!", chat_id)
            return ConversationHandler.END
        else:
            error_message = "❌ Gagal menyimpan check-in: "
            if 'errors' in response_data:
                error_message += "Terjadi kesalahan sistem"
                logger.error(f"Webhook error: {response_data.get('errors')}")
            else:
                error_message += "Silakan coba lagi"
                logger.error(f"Webhook error: {response.status_code} - {response.text}")
            
            send_telegram_message(error_message, chat_id)
            return ConversationHandler.END
        # {"type":"attlog", "cloud_id":"corporate_id", "data":{"pin":"id_number", "scan": now_gmt7, "verify":"1", "status_scan":"0"}}
        # kirim json tersebut ke endpoint receive-webhook
        # jika berhasil, maka kirim pesan masuk pada telegram pengguna degan menggunakan 
        # jika gagal, maka kirim pesan gagal pada telegram pengguna
        
    except requests.Timeout:
        error_msg = "❌ Timeout saat menyimpan check-in. Silakan coba lagi."
        send_telegram_message(error_msg, chat_id)
        logger.error("Webhook timeout error")
        return ConversationHandler.END

    except Exception as e:
        logger.error(f"Error in save_check_in_by_tele function: {e}")
        send_telegram_message("❌ Terjadi kesalahan sistem. Silakan coba lagi.", chat_id)
        return ConversationHandler.END
    finally:
        cursor_connection.close()
        close_connection(connection)