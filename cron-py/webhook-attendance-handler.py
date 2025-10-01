import os
import sys
import pathlib
import json
import pytz
from datetime import datetime, timedelta
from library.logger import logger
from library.db_connection_pool import get_connection, close_connection
from library.send_telegram import send_telegram_message
from library.custom_function import generate_id, is_active_hours, create_lock_file, remove_lock_file, check_lock_file

LOCK_FILE = 'webhook-attendance.lock'
ROOT_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS_DIR = ROOT_PATH + '/assets/webhook-log-file'

yesterday = datetime.now() - timedelta(days=1)
today = datetime.now()

def process_attendance_log(file_path, connection, set_device_id):
    try:
        with open(file_path, 'r') as f:
            content = json.load(f)
        
        if content.get("type") != "attlog":
            return False
        
        cloud_id = content.get("cloud_id")
        device_type = content.get("device", "")
        scan_data = content.get("data", {})
        employee_pin = scan_data.get("pin")
        scan_time_gmt7 = scan_data.get("scan")

        if len(scan_time_gmt7) == 16:  # Format tanpa detik, tambahkan ':00'
            scan_time_gmt7 += ":00"

        status_scan = scan_data.get("status_scan")
        
        cursor = connection.cursor(dictionary=True)
        
        if device_type and device_type == "telegram":
            cursor.execute("SELECT corporate_id, check_in_limit, is_time_set, check_in_start, check_out_start, check_out_limit FROM corporates WHERE corporate_id = %s", (cloud_id,))
            device = cursor.fetchone()

            if not device:
                return False

            device["device_id"] = "1"

        else:

            # 1. Ambil device_id berdasarkan cloud_id
            cursor.execute("SELECT devices.device_id, devices.corporate_id, corporates.check_in_limit, corporates.is_time_set, corporates.check_in_start, corporates.check_out_start, corporates.check_out_limit FROM devices LEFT JOIN corporates ON devices.corporate_id = corporates.corporate_id WHERE devices.device_id = %s", (set_device_id,))
            device = cursor.fetchone()

            if not device:
                return False

        device_id = device["device_id"] or None
        corporate_id = device["corporate_id"]
        check_in_start = device["check_in_start"]
        check_in_limit = device["check_in_limit"]
        check_out_start = device["check_out_start"]
        check_out_limit = device["check_out_limit"]
        is_time_set = device["is_time_set"]
        
        # 2. Cek employee berdasarkan id_number
        cursor.execute("""
                       SELECT employees.employee_id, employees.telegram_chat_id, users.user_id 
                       FROM employees
                       LEFT JOIN users ON employees.employee_id = users.employee_id
                       WHERE employees.id_number = %s AND users.corporate_id = %s
                       """, (employee_pin, corporate_id, ))
        employee = cursor.fetchone()

        if not employee:
            return False
        
        employee_id = employee["employee_id"]
        employee_telegram_chat_id = employee["telegram_chat_id"]
        user_id = employee["user_id"]

        # ini setignan buat gmt +7 wkwkwkwk
        start_date_check = yesterday.replace(hour=17, minute=0, second=0, microsecond=0)
        end_date_check = today.replace(hour=16, minute=59, second=59, microsecond=0)
        
        cursor.execute("""
                SELECT leave_requests.leave_request_id, leave_requests.leave_type_id, leave_requests.start_date, leave_requests.end_date 
                FROM leave_requests
                LEFT JOIN leave_types ON leave_requests.leave_type_id = leave_types.leave_type_id
                WHERE leave_requests.user_id LIKE %s AND (start_date BETWEEN %s AND %s ) AND leave_types.duration_type = %s AND leave_requests.status = %s
                """, (user_id, start_date_check, end_date_check, 'HOUR', 'APPROVED',))
        dayPermission = cursor.fetchone()

        if dayPermission:
            checked_end_time = dayPermission["end_date"].time()
            check_in_limit = checked_end_time
        
        # 3. Konversi waktu dari GMT+7 ke UTC
        scan_time = datetime.strptime(scan_time_gmt7, "%Y-%m-%d %H:%M:%S")
        work_date = scan_time.date()
        work_date_str = work_date.strftime("%Y-%m-%d")  # Pastikan dalam format string
        work_time = scan_time.time()
        work_year = scan_time.year
        work_month= scan_time.month
        scan_time_to_utc = pytz.timezone("Asia/Jakarta").localize(scan_time).astimezone(pytz.utc)
        scan_time_utc = scan_time_to_utc.strftime("%Y-%m-%d %H:%M:%S")
        work_date_utc = scan_time_to_utc.date()
        work_time_utc = scan_time_to_utc.time()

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

        # 4. Proses Check-in / Check-out
        if str(status_scan) == '0' :
            # Cek apakah sudah ada check-in untuk hari yang sama
            cursor.execute("""
                SELECT attendance_id FROM attendances 
                WHERE employee_id = %s AND DATE(work_date) = %s
            """, (employee_id, work_date))
            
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
                            late_check_in = f"{hours:02}:{minutes:02}:{seconds:02}"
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
                            # Jika sudah ada, update late_qty dengan menambah 1
                            new_late_qty = permission_log["late_qty"] + 1
                            cursor.execute("""
                                UPDATE permission_logs 
                                SET late_qty = %s 
                                WHERE permission_log_id = %s
                            """, (new_late_qty, permission_log["permission_log_id"]))
                        else:
                            # Jika belum ada, insert baru ke permission_logs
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

                if not device_type:
                    cursor.execute("""
                        INSERT INTO attendances (attendance_id, employee_id, check_in, corporate_id, check_in_device, work_date, late_check_in)
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """, (attendance_id, employee_id, scan_time_utc, corporate_id, device_id, work_date, late_check_in,))
                    connection.commit()
                else:
                    cursor.execute("""
                        INSERT INTO attendances (attendance_id, employee_id, check_in, corporate_id, work_date, late_check_in, check_in_lat, check_in_lon)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """, (attendance_id, employee_id, scan_time_utc, corporate_id, work_date, late_check_in, content.get("lat"), content.get("lon"),))
                    connection.commit()

        else:
            # Cek apakah ada check-in tanpa check-out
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
        
        return True
    except Exception as e:
        logger.error(f"Failed to process attendance log {file_path}: {e}")
        return False

def handler_attendance_webhook():
    if check_lock_file(LOCK_FILE):
        send_telegram_message('Webhook Attendance already running.')
        sys.exit(0)
    
    # if is_active_hours():
    #     sys.exit(0)

    create_lock_file(LOCK_FILE)
    
    connection = get_connection()
    if not connection:
        send_telegram_message('koneksi lost.')
        remove_lock_file(LOCK_FILE)
        sys.exit(1)

    try:
        cursor = connection.cursor(dictionary=True)
        
        query = """
            SELECT webhook_log_id, log_file, device_id, corporate_id, created_at
            FROM webhook_device_log
            WHERE status = %s AND log_file IS NOT NULL AND type = %s
            ORDER BY created_at ASC
            LIMIT 10
        """
        cursor.execute(query, ('PENDING', 'ATTLOG'))
        rows = cursor.fetchall()

        if not rows:
            remove_lock_file(LOCK_FILE)
            # cursor.close()
            return

        for row in rows:
            webhook_log_id = row['webhook_log_id']
            log_file = row['log_file']
            created_at = row['created_at']
            selected_device_id = row['device_id']

            # print(log_file)
            
            file_name = pathlib.Path(log_file).name
            file_path = os.path.join(ASSETS_DIR, file_name)

            # print(file_name)
            # print(file_path)

            success = False
            if os.path.exists(file_path):
                success = process_attendance_log(file_path, connection, selected_device_id)
                os.remove(file_path)
            
            try:
                status_baru = 'SUCCESS' if success else 'FAILED'
                log_file_status = 'USED' if success else 'DELETED'

                update_query = """
                    UPDATE webhook_device_log 
                    SET log_file = NULL, status = %s, log_file_status = %s 
                    WHERE webhook_log_id = %s
                """

                cursor.execute(update_query, (status_baru, log_file_status, webhook_log_id))
                connection.commit()
            except Exception as e:
                logger.error(f"Failed to update webhook_log_id {webhook_log_id}: {e}")

    except Exception as e:
        logger.error(f"Error occurred: {e}")
    finally:
        remove_lock_file(LOCK_FILE)
        cursor.close()
        close_connection(connection)

if __name__ == "__main__":
    handler_attendance_webhook()