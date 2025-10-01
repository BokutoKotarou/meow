import mysql.connector

cloud_db = mysql.connector.connect(
    host="45.77.244.85",
    user="adminbisbas",
    password="R1@F0nd@",
    database="indodigi_appbisbas"
)

cloud_cursor = cloud_db.cursor(dictionary=True)

cloud_cursor.execute("SELECT * FROM t_orders WHERE status_warehouse = 0 AND DATE(transaction_date)= '2025-02-20' ORDER BY transaction_date ASC LIMIT 10")
rows = cloud_cursor.fetchall()

print(rows)

cloud_db.close()
