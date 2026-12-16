# 🏭 Manufacturing Production Management System
### Mini-ERP v2.0 Pro — Complete Setup & Usage Guide

---

## 📦 What's Included

```
ManufacturingERP/
├── run.py              ← Main launcher (double-click or run this)
├── app.py              ← Flask backend with all API routes
├── database.py         ← SQLite database setup & backup
├── requirements.txt    ← Python dependencies
├── START_ERP.bat       ← Windows one-click launcher
├── BUILD_EXE.bat       ← Builds a .EXE installer (Windows)
├── templates/
│   ├── login.html      ← Login page
│   └── dashboard.html  ← Full ERP dashboard
├── static/             ← CSS / JS / images
├── backups/            ← Automatic database backups
└── manufacturing.db    ← SQLite database (auto-created)
```

---

## 🚀 HOW TO RUN (3 Methods)

### Method 1 — Windows Double-Click (Easiest)
1. Double-click **`START_ERP.bat`**
2. Browser opens automatically to `http://127.0.0.1:5000`
3. Login: **Username:** `Admin` | **Password:** `1234`

### Method 2 — Python Command Line
```bash
# Install dependencies first (one time only)
pip install flask openpyxl pillow

# Run the app
python run.py
```

### Method 3 — Convert to .EXE (Install on any PC)
```
Step 1: Double-click BUILD_EXE.bat  (Windows only)
Step 2: Wait 2–5 minutes for build
Step 3: Find your EXE at:  dist/ManufacturingERP.exe
Step 4: Copy the 'dist' folder to any Windows PC
Step 5: Double-click ManufacturingERP.exe — no Python needed!
```

**Manual PyInstaller command:**
```bash
pip install pyinstaller
pyinstaller --onefile --windowed --name "ManufacturingERP" \
  --add-data "templates;templates" \
  --add-data "static;static" \
  --add-data "database.py;." \
  run.py
```

---

## 🔐 Login Credentials

| Username | Password | Role  |
|----------|----------|-------|
| Admin    | 1234     | Admin |

- Only **Admin** can create/delete users and manage lists
- Admin can create new users with custom roles (Admin/User)

---

## 📋 Modules Available

| # | Module               | Description                              |
|---|----------------------|------------------------------------------|
| 1 | 🏠 Dashboard         | KPIs, charts, quick actions              |
| 2 | 📋 Production Orders | Full production lifecycle management     |
| 3 | ⚙️ Machine Master    | Machine tracking & maintenance           |
| 4 | 📦 Raw Materials     | Material stock & transactions            |
| 5 | 🏪 Inventory         | IN/OUT inventory tracking                |
| 6 | 👷 Employees         | Employee records & shifts                |
| 7 | 🤝 Suppliers         | Supplier & vendor management             |
| 8 | 🛒 Purchases         | Purchase orders & procurement            |
| 9 | 💰 Expenses          | Expense tracking & approval              |
|10 | 🔍 Quality Control   | QC inspections (Pass/Fail)               |
|11 | 📊 Reports           | Exportable reports with date filters     |
|12 | 📝 Manage Lists      | Dynamic dropdown list manager            |
|13 | 👥 User Management   | User accounts & role access              |
|14 | 🏢 Company Info      | Company profile & logo                   |

---

## ⚙️ Features Per Module

- ✅ **Add New Record** — Modal form with validation
- ✏️ **Edit Record** — Update any existing record
- 🗑️ **Delete Record** — With confirmation prompt
- 🔍 **Search** — Real-time full-text search
- 📅 **Date Filters** — Filter by date range
- 🔃 **Sort** — Sort by any column (ASC/DESC)
- 📥 **Export to Excel** — Professional styled .xlsx export
- 💾 **Database Backup** — One-click backup from dashboard

---

## 💾 Database & Backup

- Database: **SQLite** — stored in `manufacturing.db`
- Backups: stored in `/backups/` folder with timestamp
- To backup: click **💾 Backup Database** on dashboard
- To restore: copy a backup `.db` file and rename it to `manufacturing.db`

---

## 🖥️ System Requirements

| Requirement | Minimum         |
|-------------|-----------------|
| OS          | Windows 7+, Mac, Linux |
| Python      | 3.8 or higher   |
| Browser     | Chrome, Edge, Firefox |
| RAM         | 512 MB          |
| Disk        | 100 MB          |

---

## 🛠️ Troubleshooting

**Port already in use?**
The app auto-finds an available port. Or change manually in `run.py`.

**Browser doesn't open?**
Go manually to: `http://127.0.0.1:5000`

**Can't install packages (corporate network)?**
```bash
pip install flask openpyxl --trusted-host pypi.org --trusted-host files.pythonhosted.org
```

**EXE doesn't start?**
Make sure the `dist/` folder contains `manufacturing.db` and `backups/`.

---

## 📞 Support

Default Admin credentials: **Admin / 1234**
Change password via: User Management → Reset button

---
*Manufacturing Production Management System v2.0 Pro*
*Built with Python + Flask + SQLite*
