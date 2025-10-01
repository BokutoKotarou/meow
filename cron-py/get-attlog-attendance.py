import os
import sys
import pathlib
import requests
import json
import pytz
from dotenv import load_dotenv
from datetime import datetime, timedelta, timezone
# from datetime import datetime, timedelta, UTC
from library.logger import logger
from library.db_connection_pool import get_connection, close_connection
from library.send_telegram import send_telegram_message
from library.custom_function import generate_id, is_active_hours, create_lock_file, remove_lock_file, check_lock_file, release_signature_string
import time

load_dotenv()

KEY_SIGNATURE = os.getenv('SIGNATURE_TOKEN_SECRET')
LOCK_FILE = 'get-log-attendance.lock'
URL_GETATTLOG = f"{os.getenv('URL_PROVIDER_PATH')}{os.getenv('URL_PROVIDER_GETATTLOG')}"

def process_leave_request(corporate_id, connection):
    max_retries = 3
    retry_count = 0
    
    while retry_count < max_retries:
        try:
            cursor = connection.cursor(dictionary=True)
            tanggal_sekarang = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
            tanggal_gmt7 = datetime.now(pytz.timezone('Asia/Jakarta')).strftime('%Y-%m-%d')
            cursor.execute("""
                           SELECT leave_requests.leave_request_id, users.employee_id 
                           FROM leave_requests 
                           LEFT JOIN users ON leave_requests.user_id = users.user_id
                           WHERE leave_requests.corporate_id = %s 
                           AND (leave_requests.start_date <= %s AND leave_requests.end_date >= %s)
                           AND leave_requests.status = %s
                           """, (corporate_id,tanggal_sekarang,tanggal_sekarang,'APPROVED'))
            leave_request_data = cursor.fetchall()

            if not leave_request_data:
                return False
            
            for lrd in leave_request_data:
                cursor.execute("""
                            INSERT INTO attendances (attendance_id, employee_id, corporate_id, work_date, reff_id)
                            VALUES (%s, %s, %s, %s, %s)
                        """, (generate_id(), lrd["employee_id"], corporate_id, tanggal_gmt7, lrd["leave_request_id"]))
            
            connection.commit()
            return True
            
        except Exception as e:
            logger.error(f"Attempt {retry_count + 1} failed for leave request: {e}")
            retry_count += 1
            if retry_count < max_retries:
                time.sleep(2)  # Tunggu 2 detik sebelum retry
            else:
                logger.error(f"Failed to process leave request after {max_retries} attempts")
                return False

def process_get_attlog(data, device_id, corporate_id, connection):
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT is_time_set, check_in_start, check_in_limit, check_out_start, check_out_limit FROM corporates WHERE corporate_id = %s", (corporate_id,))
        corporate_data = cursor.fetchone()

        check_in_start = corporate_data["check_in_start"]
        check_in_limit = corporate_data["check_in_limit"]
        check_out_start = corporate_data["check_out_start"]
        check_out_limit = corporate_data["check_out_limit"]
        is_time_set = corporate_data["is_time_set"]

        for scan_data in data:
            employee_pin = scan_data["pin"]
            scan_time_gmt7 = scan_data['scan_date']
            status_scan = scan_data['status_scan']

            if len(scan_time_gmt7) == 16:  # Format tanpa detik, tambahkan ':00'
                scan_time_gmt7 += ":00"

            cursor.execute("""
                SELECT employees.employee_id, employees.telegram_chat_id 
                FROM employees 
                LEFT JOIN users ON employees.employee_id = users.employee_id
                WHERE employees.id_number = %s AND users.corporate_id = %s
            """, (employee_pin, corporate_id,))
            employee = cursor.fetchone()
            if not employee:
                continue

            employee_id = employee["employee_id"]
            employee_telegram_chat_id = employee["telegram_chat_id"]

            scan_time = datetime.strptime(scan_time_gmt7, "%Y-%m-%d %H:%M:%S")
            work_date = scan_time.date()
            work_year = scan_time.year
            work_month= scan_time.month
            scan_time_to_utc = pytz.timezone("Asia/Jakarta").localize(scan_time).astimezone(pytz.utc)
            scan_time_utc = scan_time_to_utc.strftime("%Y-%m-%d %H:%M:%S")
            work_date_utc = scan_time_to_utc.date()
            work_time_utc = scan_time_to_utc.time()
            now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

            if is_time_set == "YES":
                if check_in_start and check_in_limit:
                    check_in_start_time = datetime.strptime(str(check_in_start), "%H:%M:%S").time()
                    check_in_limit_time = datetime.strptime(str(check_in_limit), "%H:%M:%S").time()
                    
                    if check_in_start_time <= check_in_limit_time:
                        valid_check = check_in_start_time <= work_time_utc <= check_in_limit_time
                    else:
                        valid_check = work_time_utc >= check_in_start_time or work_time_utc <= check_in_limit_time

                    if valid_check:
                        status_scan = '0'

                if check_out_start and check_out_limit:
                    check_out_start_time = datetime.strptime(str(check_out_start), "%H:%M:%S").time()
                    check_out_limit_time = datetime.strptime(str(check_out_limit), "%H:%M:%S").time()
                    
                    if check_out_start_time <= check_out_limit_time:
                        valid_check = check_out_start_time <= work_time_utc <= check_out_limit_time
                    else:
                        valid_check = work_time_utc >= check_out_start_time or work_time_utc <= check_out_limit_time

                    if valid_check:
                        status_scan = '1'

            max_retries = 3
            retry_count = 0
            while retry_count < max_retries:
                try:
                    if str(status_scan) == '0':
                        cursor.execute("""
                            SELECT attendance_id FROM attendances 
                            WHERE employee_id = %s AND DATE(work_date) = %s AND corporate_id = %s
                        """, (employee_id, work_date, corporate_id,))
                        
                        if not cursor.fetchone():
                            attendance_id = generate_id()
                            late_check_in = None
                            if check_in_start and check_in_limit:
                                check_in_start_time = datetime.strptime(str(check_in_start), "%H:%M:%S").time()
                                check_in_limit_time = datetime.strptime(str(check_in_limit), "%H:%M:%S").time()
                                if check_in_start_time > check_in_limit_time:  # Kasus rentang check-in melewati tengah malam
                                    is_late = not (check_in_start_time <= work_time_utc or work_time_utc <= check_in_limit_time)
                                else:  # Kasus rentang check-in normal
                                    is_late = work_time_utc > check_in_limit_time

                                if is_late:
                                    lateness_delta = datetime.combine(work_date_utc, work_time_utc) - datetime.combine(work_date_utc, check_in_limit_time)

                                    if lateness_delta:
                                        total_seconds = int(lateness_delta.total_seconds())
                                        hours, remainder = divmod(total_seconds, 3600)
                                        minutes, seconds = divmod(remainder, 60)
                                        late_check_in = f"{hours:02}:{minutes:02}:{seconds:02}"  # Format jadi "HH:MM:SS"
                                    else:
                                        late_check_in = "00:00:00"  

                                    cursor.execute("""
                                        SELECT permission_log_id, late_qty FROM permission_logs 
                                        WHERE employee_id = %s AND corporate_id = %s 
                                        AND YEAR(report_date) = %s
                                        AND MONTH(report_date) = %s
                                    """, (employee_id, corporate_id, work_year, work_month))
                                    permission_log = cursor.fetchone()

                                    new_late_qty = 1
                                    if permission_log:
                                        new_late_qty = permission_log["late_qty"] + 1
                                        cursor.execute("""
                                            UPDATE permission_logs 
                                            SET late_qty = %s 
                                            WHERE permission_log_id = %s
                                        """, (new_late_qty, permission_log["permission_log_id"]))
                                    else:
                                        permission_log_id = generate_id()
                                        cursor.execute("""
                                            INSERT INTO permission_logs (permission_log_id, employee_id, corporate_id, report_date, late_qty) 
                                            VALUES (%s, %s, %s, %s, %s)
                                        """, (permission_log_id, employee_id, corporate_id, work_date, new_late_qty))

                                    if employee_telegram_chat_id:
                                        try:
                                            send_telegram_message(f'Anda terlambat check-in {new_late_qty} kali bulan ini', employee_telegram_chat_id)
                                        except Exception as e:
                                            logger.error(f"Failed to send Telegram message: {e}")

                            cursor.execute("""
                                INSERT INTO attendances (attendance_id, employee_id, check_in, corporate_id, check_in_device, work_date, late_check_in)
                                VALUES (%s, %s, %s, %s, %s, %s, %s)
                            """, (attendance_id, employee_id, scan_time_utc, corporate_id, device_id, work_date, late_check_in))
                            connection.commit()
                            break  # Keluar dari loop jika berhasil
                            
                    else:
                        cursor.execute("""
                            SELECT attendance_id FROM attendances 
                            WHERE employee_id = %s AND DATE(work_date) = %s AND check_out IS NULL
                        """, (employee_id, work_date))
                        
                        attendance = cursor.fetchone()
                        if attendance:
                            cursor.execute("""
                                UPDATE attendances 
                                SET check_out = %s, check_out_device = %s
                                WHERE attendance_id = %s
                            """, (scan_time_utc, device_id, attendance["attendance_id"]))
                            connection.commit()
                            break  # Keluar dari loop jika berhasil
                            
                except Exception as e:
                    logger.error(f"Attempt {retry_count + 1} failed for processing attendance: {e}")
                    retry_count += 1
                    if retry_count < max_retries:
                        time.sleep(2)  # Tunggu 2 detik sebelum retry
                    else:
                        logger.error(f"Failed to process attendance after {max_retries} attempts")
        return True
    except Exception as e:
        logger.error(f"Failed to process get att log: {e}")
        return False

def get_attlog_attendance():
    if check_lock_file(LOCK_FILE):
        send_telegram_message('Get Log Attendance already running.')
        sys.exit(0)

    create_lock_file(LOCK_FILE)
    
    max_retries = 3
    retry_count = 0
    
    while retry_count < max_retries:
        try:
            connection = get_connection()
            if connection:
                break  # Keluar dari loop jika berhasil
        except Exception as e:
            logger.error(f"Attempt {retry_count + 1} failed to connect to database: {e}")
            retry_count += 1
            if retry_count < max_retries:
                time.sleep(5)  # Tunggu 5 detik sebelum retry
            else:
                send_telegram_message('Failed to connect to database after multiple attempts.')
                remove_lock_file(LOCK_FILE)
                sys.exit(1)

    try:
        cursor = connection.cursor(dictionary=True)
        
        query = """
            SELECT device_id, code, auth_code, corporate_id
            FROM devices
            WHERE status = %s
            ORDER BY created_at ASC
            LIMIT 100
        """
        cursor.execute(query, ('ACTIVE',))
        rows = cursor.fetchall()

        if not rows:
            remove_lock_file(LOCK_FILE)
            # cursor.close()
            return

        now = datetime.now(pytz.timezone('Asia/Jakarta')).strftime('%Y-%m-%d')
        
        for row in rows:
            device_id = row['device_id']
            code = row['code']
            auth_code = row['auth_code']
            corporate_id = row['corporate_id']
            
            max_retries = 3
            retry_count = 0
            
            while retry_count < max_retries:
                try:
                    decrypted_auth_code = release_signature_string(auth_code, KEY_SIGNATURE)
                    
                    post_data = json.dumps({
                        "trans_id": generate_id(),
                        "cloud_id": code,
                        "start_date": now,
                        "end_date": now
                    })

                    headers = {
                        'Content-Type': 'application/json',
                        'Authorization': f'Bearer {decrypted_auth_code}'
                    }

                    response = requests.post(URL_GETATTLOG, headers=headers, data=post_data)
                    
                    if response.status_code == 200:
                        response_json = response.json()
                        if response_json.get('success'):
                            data_log = response_json.get('data', [])
                            process_leave_request(corporate_id, connection)
                            process_get_attlog(data_log, device_id, corporate_id, connection)
                            break  # Keluar dari loop jika berhasil
                        else:
                            logger.error(f"Request failed for device {device_id}: {response_json.get('message')}")
                    else:
                        logger.error(f"HTTP Error for device {device_id}: {response.status_code}")
                
                except Exception as e:
                    logger.error(f"Attempt {retry_count + 1} failed for device {device_id}: {e}")
                
                retry_count += 1
                if retry_count < max_retries:
                    time.sleep(5)  # Tunggu 5 detik sebelum retry

    except Exception as e:
        logger.error(f"Error occurred: {e}")
    finally:
        remove_lock_file(LOCK_FILE)
        cursor.close()
        close_connection(connection)

if __name__ == "__main__":
    get_attlog_attendance()