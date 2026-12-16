import sqlite3
import os
import hashlib
import shutil
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), 'manufacturing.db')
BACKUP_DIR = os.path.join(os.path.dirname(__file__), 'backups')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def init_db():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    conn = get_db()
    c = conn.cursor()

    c.executescript('''
        CREATE TABLE IF NOT EXISTS company (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT, address TEXT, city TEXT, state TEXT,
            country TEXT, postal_code TEXT, phone TEXT, logo_path TEXT,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT DEFAULT 'User',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS manage_list (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            list_name TEXT NOT NULL,
            list_item TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS production_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            po_id TEXT UNIQUE,
            product_name TEXT,
            batch_no TEXT,
            start_date TEXT,
            end_date TEXT,
            materials_used TEXT,
            machine_name TEXT,
            operator_name TEXT,
            planned_qty INTEGER,
            actual_qty INTEGER,
            status TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS machines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            machine_name TEXT,
            type TEXT,
            location TEXT,
            machine_id TEXT UNIQUE,
            capacity_per_day INTEGER,
            status TEXT,
            last_maintenance TEXT,
            next_maintenance TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS raw_materials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_name TEXT,
            unit TEXT,
            transaction_type TEXT,
            reorder_level INTEGER,
            amount_issued REAL,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS employees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            role TEXT,
            shift_time TEXT,
            contact_no TEXT,
            email TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS suppliers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            supplier_name TEXT,
            company TEXT,
            address TEXT,
            email TEXT,
            phone TEXT,
            products_supplied TEXT,
            payment_terms TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS inventory (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_name TEXT,
            transaction_type TEXT,
            unit TEXT,
            quantity REAL,
            transaction_date TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS purchases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            po_number TEXT UNIQUE,
            supplier_name TEXT,
            item_name TEXT,
            quantity REAL,
            unit_price REAL,
            total_cost REAL,
            delivery_date TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT,
            amount REAL,
            date TEXT,
            description TEXT,
            payment_method TEXT,
            vendor TEXT,
            approved_by TEXT,
            status TEXT,
            department TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS quality_control (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id TEXT,
            batch_no TEXT,
            inspection_date TEXT,
            inspected_items TEXT,
            inspector_name TEXT,
            defect_type TEXT,
            qty_checked INTEGER,
            qty_defective INTEGER,
            qc_status TEXT,
            remark TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    ''')

    # Seed admin user
    admin = c.execute("SELECT id FROM users WHERE username='Admin'").fetchone()
    if not admin:
        c.execute("INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
                  ('Admin', hash_password('1234'), 'Admin'))

    # Seed default manage lists
    default_lists = [
        ('Machine Type', 'CNC'), ('Machine Type', 'Press'), ('Machine Type', 'Lathe'),
        ('Machine Type', 'Drill'), ('Machine Type', 'Welding'),
        ('Machine Status', 'Active'), ('Machine Status', 'Under Maintenance'),
        ('Machine Status', 'Inactive'), ('Machine Status', 'Decommissioned'),
        ('Location', 'Floor A'), ('Location', 'Floor B'), ('Location', 'Warehouse'),
        ('Transaction Type', 'IN'), ('Transaction Type', 'OUT'),
        ('Unit', 'Kg'), ('Unit', 'Litre'), ('Unit', 'Piece'), ('Unit', 'Box'),
        ('Unit', 'Meter'), ('Unit', 'Ton'),
        ('Production Status', 'Pending'), ('Production Status', 'In Progress'),
        ('Production Status', 'Completed'), ('Production Status', 'On Hold'),
        ('Production Status', 'Cancelled'),
        ('Employee Role', 'Operator'), ('Employee Role', 'Supervisor'),
        ('Employee Role', 'Engineer'), ('Employee Role', 'Manager'),
        ('Shift Time', 'Morning (6AM-2PM)'), ('Shift Time', 'Afternoon (2PM-10PM)'),
        ('Shift Time', 'Night (10PM-6AM)'),
        ('Payment Terms', 'Net 30'), ('Payment Terms', 'Net 60'),
        ('Payment Terms', 'COD'), ('Payment Terms', 'Advance'),
        ('Expense Category', 'Materials'), ('Expense Category', 'Labour'),
        ('Expense Category', 'Utilities'), ('Expense Category', 'Maintenance'),
        ('Expense Category', 'Transport'), ('Expense Category', 'Admin'),
        ('Payment Method', 'Cash'), ('Payment Method', 'Transfer'),
        ('Payment Method', 'Cheque'), ('Payment Method', 'POS'),
        ('Expense Status', 'Pending'), ('Expense Status', 'Approved'),
        ('Expense Status', 'Rejected'), ('Expense Status', 'Paid'),
        ('Department', 'Production'), ('Department', 'Finance'),
        ('Department', 'HR'), ('Department', 'Logistics'),
        ('Defect Type', 'Dimensional'), ('Defect Type', 'Surface Defect'),
        ('Defect Type', 'Assembly Error'), ('Defect Type', 'Material Defect'),
    ]
    for list_name, item in default_lists:
        exists = c.execute(
            "SELECT id FROM manage_list WHERE list_name=? AND list_item=?",
            (list_name, item)
        ).fetchone()
        if not exists:
            c.execute("INSERT INTO manage_list (list_name, list_item) VALUES (?, ?)",
                      (list_name, item))

    conn.commit()
    conn.close()
    print("✅ Database initialized successfully.")

def backup_db():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    ts = datetime.now().strftime('%Y%m%d_%H%M%S')
    dest = os.path.join(BACKUP_DIR, f'manufacturing_backup_{ts}.db')
    shutil.copy2(DB_PATH, dest)
    return dest

if __name__ == '__main__':
    init_db()
