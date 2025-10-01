import mysql.connector
from mysql.connector import Error, pooling
from dotenv import load_dotenv
from .logger import logger
import os

load_dotenv()

# Inisialisasi pool koneksi
try:
    connection_pool = mysql.connector.pooling.MySQLConnectionPool(
        pool_name="mypool",
        pool_size=5,
        host=os.getenv("DB_HOST"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME"),
    )
    logger.info("Database connection pool created successfully")
except Error as e:
    logger.error(f"Error creating connection pool: {e}")
    connection_pool = None

def get_connection():
    """Retrieve a connection from the pool."""
    if connection_pool:
        try:
            connection = connection_pool.get_connection()
            if connection:
                logger.info("Connection obtained from pool successfully.")
                if connection.is_connected():
                    return connection
                else:
                    logger.error("Connection obtained from pool is not valid.")
                    connection.close()  # Menutup koneksi yang tidak valid
                    return None
            else:
                logger.error("Failed to get a connection from pool: No connection returned.")
                return None
        except Error as e:
            logger.error(f"Error getting connection from pool: {e}")
            return None
    else:
        logger.error("Connection pool is not available")
        return None

def close_connection(connection):
    """Tutup koneksi jika terhubung."""
    try:
        if connection and connection.is_connected():
            connection.close()
            logger.info("Connection closed and returned to pool.")
        else:
            logger.error("Connection is already closed or invalid.")
    except Error as e:
        logger.error(f"Error closing connection: {e}")