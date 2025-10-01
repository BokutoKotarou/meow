import os
import sys
import pathlib
import requests
import json
import pytz
from dotenv import load_dotenv
from datetime import datetime, timedelta, timezone
from library.logger import logger
from library.db_connection_pool import get_connection, close_connection
from library.send_telegram import send_telegram_message
from library.custom_function import generate_id, is_active_hours, create_lock_file, remove_lock_file, check_lock_file, release_signature_string

load_dotenv()

KEY_SIGNATURE = os.getenv('SIGNATURE_TOKEN_SECRET')
LOCK_FILE = 'send-notif-permission.lock'

def get_notif_datas():
    if check_lock_file(LOCK_FILE):
        send_telegram_message('Notif Permission Already Running',None,'== Absence Permissions ==')
        sys.exit(0)
    
    create_lock_file(LOCK_FILE)

    connection = get_connection()
    if not connection:
        send_telegram_message('Koneksi Terputus',None,'== Absence Permission ==')
        remove_lock_file(LOCK_FILE)
        sys.exit(1)

    try:
        cursor = connection.cursor(dictionary=True, buffered=True)
        # cursor = connection.cursor(dictionary=True)
        query = """
            SELECT leave_notifications.leave_request_id
            FROM leave_notifications 
            LEFT JOIN leave_requests ON leave_notifications.leave_request_id = leave_requests.leave_request_id
            WHERE leave_notifications.status = %s AND leave_notifications.is_notify = %s AND (leave_requests.status = %s OR leave_requests.status = %s) ORDER BY leave_notifications.created_at ASC
        """
        cursor.execute(query, ('PENDING','PENDING','PENDING','PROGRESS',))
        lastRequestData = cursor.fetchone()

        cursor.fetchall()

        if not (lastRequestData):
            remove_lock_file(LOCK_FILE)
            # cursor.close()
            return

        selectedRequestId = lastRequestData["leave_request_id"]
        cursor.execute("""
                    SELECT leave_requests.*, leave_types.name, users.employee_id, employees.nick_name, 
                       departments.name as department_name, departments.code as department_code, roles.name as role_name
                    FROM leave_requests 
                    LEFT JOIN leave_types ON leave_requests.leave_type_id = leave_types.leave_type_id   
                    LEFT JOIN users ON leave_requests.user_id = users.user_id
                    LEFT JOIN employees ON users.employee_id = employees.employee_id
                    LEFT JOIN departments ON employees.department_id = departments.department_id
                    LEFT JOIN roles ON employees.role_id = roles.role_id
                    WHERE leave_requests.leave_request_id = %s
                """, (selectedRequestId,))
        
        leaveRequestData = cursor.fetchone()
        if not (leaveRequestData):
            logger.error(f"Error occured: (file get permission data")
            remove_lock_file(LOCK_FILE)
            # cursor.close()
            return
        
        gmt7 = pytz.timezone('Asia/Jakarta')
        
        title_message = f"=== Absence Permission ==="
        main_message = ""
        main_message += f" Nama          : {leaveRequestData['nick_name']},\n"
        main_message += f" Dept            : {leaveRequestData['role_name']} - {leaveRequestData['department_name']},\n"

        start_date = leaveRequestData['start_date'].replace(tzinfo=pytz.utc).astimezone(gmt7)
        end_date = leaveRequestData['end_date'].replace(tzinfo=pytz.utc).astimezone(gmt7)

        main_message += f" Date Off      : {start_date.strftime('%A, %Y-%m-%d')},\n"
        main_message += f" Date In        : {end_date.strftime('%A, %Y-%m-%d')},\n"

        main_message += f" Duration      : {leaveRequestData['duration']},\n"
        main_message += f" Description : {leaveRequestData['reason']}"
        
        cursor.execute("""
                    SELECT leave_notifications.leave_notification_id, users.user_id, employees.telegram_chat_id
                    FROM leave_notifications 
                    LEFT JOIN users ON leave_notifications.recipient_id = users.user_id
                    LEFT JOIN employees ON users.employee_id = employees.employee_id
                    WHERE leave_notifications.leave_request_id = %s AND leave_notifications.status = %s AND leave_notifications.is_notify = %s
        """, (selectedRequestId,'PENDING','PENDING'))
        recepientData = cursor.fetchall()

        if not recepientData:
            remove_lock_file(LOCK_FILE)
            # cursor.close()
            return
        
        leave_notification_success_ids = []
        leave_notification_fail_ids = []
        for rw in recepientData:
           # cek apakah memiliki telegram id, jika punya maka dikirimi, jika tidak maka lewati 
           if rw['telegram_chat_id']:
               send_telegram_message(main_message,rw['telegram_chat_id'],title_message)
               leave_notification_success_ids.append(rw['leave_notification_id'])
            
           else:
               leave_notification_fail_ids.append(rw['leave_notification_id'])

        if leave_notification_success_ids:
            placeholdersuccess = ', '.join(['%s'] * len(leave_notification_success_ids))
            query = f"UPDATE leave_notifications SET is_notify = %s WHERE leave_notification_id IN ({placeholdersuccess})"
            cursor.execute(query, ('DONE', *leave_notification_success_ids))

        if leave_notification_fail_ids:
            placeholderfail = ', '.join(['%s'] * len(leave_notification_fail_ids))
            query = f"UPDATE leave_notifications SET is_notify = %s WHERE leave_notification_id IN ({placeholderfail})"
            cursor.execute(query, ('FAIL', *leave_notification_fail_ids))

        connection.commit()
    except Exception as e:
        logger.error(f"Error occured: {e}")
    finally:
        remove_lock_file(LOCK_FILE)
        cursor.close()
        close_connection(connection)

if __name__ == "__main__":
    get_notif_datas()

