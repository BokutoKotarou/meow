import os
import time
import pytz
import uuid
import hashlib
from Crypto.Cipher import AES
from datetime import datetime, timedelta
import base64

def generate_id():
    return hashlib.md5(str(uuid.uuid4()).encode()).hexdigest()

def is_active_hours():
    now_utc = datetime.now(pytz.utc)
    now_gmt7 = now_utc.astimezone(pytz.timezone('Asia/Jakarta'))
    start_active_hour = now_gmt7.replace(hour=3, minute=0, second=0, microsecond=0)
    end_active_hour = now_gmt7.replace(hour=18, minute=0, second=0, microsecond=0)
    return start_active_hour <= now_gmt7 <= end_active_hour

def create_lock_file(lock_file_name):
    with open(lock_file_name, 'w') as f:
        f.write(str(time.time()))

def remove_lock_file(lock_file_name):
    if os.path.exists(lock_file_name):
        os.remove(lock_file_name)

def check_lock_file(lock_file_name):
    return os.path.exists(lock_file_name)

def create_signature_string(text: str, key: str) -> str:
    key_bytes = hashlib.sha1(key.encode()).hexdigest()[:16].encode()
    cipher = AES.new(key_bytes, AES.MODE_ECB)
    padded_text = text + (16 - len(text) % 16) * chr(16 - len(text) % 16)  # PKCS7 padding
    encrypted_bytes = cipher.encrypt(padded_text.encode())
    return base64.b64encode(encrypted_bytes).decode()

def release_signature_string(encrypted_text: str, key: str) -> str:
    key_bytes = hashlib.sha1(key.encode()).hexdigest()[:16].encode()
    cipher = AES.new(key_bytes, AES.MODE_ECB)
    decrypted_bytes = cipher.decrypt(base64.b64decode(encrypted_text))
    return decrypted_bytes[:-decrypted_bytes[-1]].decode()  # Remove PKCS7 padding