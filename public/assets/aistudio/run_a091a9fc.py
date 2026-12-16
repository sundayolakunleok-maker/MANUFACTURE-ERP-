#!/usr/bin/env python3
"""
Manufacturing Production Management System
==========================================
Launcher: starts Flask server and opens browser automatically.
Double-click this file or run: python run.py
"""

import sys
import os
import time
import threading
import webbrowser
import socket

# Add app directory to path
APP_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, APP_DIR)

def find_free_port(start=5000, end=5020):
    for port in range(start, end):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return 5000

def open_browser(port):
    """Wait for server to start, then open browser."""
    time.sleep(2)
    url = f'http://127.0.0.1:{port}'
    print(f"\n🌐 Opening browser at {url}")
    webbrowser.open(url)

def main():
    print("=" * 55)
    print("  🏭 Manufacturing Production Management System")
    print("  Mini-ERP v2.0 Pro")
    print("=" * 55)

    # Initialize database
    from database import init_db
    print("\n📦 Initializing database...")
    init_db()

    port = find_free_port()
    url = f'http://127.0.0.1:{port}'

    print(f"\n✅ Server starting at: {url}")
    print(f"   Default Login: Admin / 1234")
    print(f"\n💡 Press Ctrl+C to stop the server")
    print("-" * 55)

    # Start browser in background thread
    browser_thread = threading.Thread(target=open_browser, args=(port,), daemon=True)
    browser_thread.start()

    # Start Flask
    from app import app
    try:
        app.run(debug=False, host='127.0.0.1', port=port, use_reloader=False)
    except KeyboardInterrupt:
        print("\n\n🛑 Server stopped. Goodbye!")
        sys.exit(0)

if __name__ == '__main__':
    main()
