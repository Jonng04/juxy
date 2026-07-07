import sqlite3
import json
import os
import time
import threading

DB_FILE = os.getenv("DB_FILE", "pool.db")

START_TIME = time.time()

db_lock = threading.Lock()

def get_db():
    conn = sqlite3.connect(DB_FILE, check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL")  # For much better concurrency
    return conn

usage_stats = []  # thin in-memory cache, used only for log_stream_wrapper backward compat

def ensure_table(table_name: str):
    with db_lock:
        conn = get_db()
        conn.execute(f"CREATE TABLE IF NOT EXISTS {table_name} (id TEXT PRIMARY KEY, data TEXT)")
        conn.commit()
        conn.close()

def load_table(table_name: str) -> list:
    ensure_table(table_name)
    with db_lock:
        conn = get_db()
        cursor = conn.execute(f"SELECT data FROM {table_name}")
        result = [json.loads(row[0]) for row in cursor.fetchall()]
        conn.close()
        return result

def save_table(table_name: str, items: list, id_key="id"):
    ensure_table(table_name)
    with db_lock:
        conn = get_db()
        current_ids = [item.get(id_key) for item in items if item.get(id_key)]
        if current_ids:
            placeholders = ','.join('?' * len(current_ids))
            conn.execute(f"DELETE FROM {table_name} WHERE id NOT IN ({placeholders})", current_ids)
        else:
            conn.execute(f"DELETE FROM {table_name}")
            
        for item in items:
            item_id = item.get(id_key)
            if item_id:
                conn.execute(f"REPLACE INTO {table_name} (id, data) VALUES (?, ?)", (item_id, json.dumps(item)))
        conn.commit()
        conn.close()

def init_db():
    with db_lock:
        conn = get_db()
        c = conn.cursor()
        c.execute("CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, data TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS api_keys (id TEXT PRIMARY KEY, data TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS proxy_providers (id TEXT PRIMARY KEY, data TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS usage_stats (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS models (id TEXT PRIMARY KEY, data TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS custom_models (id TEXT PRIMARY KEY, data TEXT)")
        conn.commit()
        conn.close()

init_db()

def load_accounts():
    return load_table("accounts")

def load_api_keys():
    return load_table("api_keys")

def load_proxy_providers():
    return load_table("proxy_providers")

def load_usage_stats():
    """Load all usage stats from DB (không dùng RAM cache)."""
    conn = get_db()
    cursor = conn.execute("SELECT data FROM usage_stats ORDER BY id DESC")
    result = [json.loads(row[0]) for row in cursor.fetchall()]
    conn.close()
    return result

def save_accounts(accounts_list):
    save_table("accounts", accounts_list)

def save_api_keys(keys_list):
    save_table("api_keys", keys_list)

def save_proxy_providers(items):
    save_table("proxy_providers", items)

def save_usage_stats(rows):
    global usage_stats
    usage_stats[:] = rows[-1000:]
    # Usually we don't save full list in db, this is just a shim if it's called
    pass

def clear_usage_stats():
    global usage_stats
    with db_lock:
        conn = get_db()
        conn.execute("DELETE FROM usage_stats")
        conn.commit()
        conn.close()
        usage_stats.clear()

def record_usage(row):
    with db_lock:
        conn = get_db()
        conn.execute("INSERT INTO usage_stats (data) VALUES (?)", (json.dumps(row),))
        conn.commit()
        conn.close()
        # Không ghi vào RAM - đọc thẳng DB khi cần

# New Atomic Update Functions for Proxy Engine!
def update_account_usage(account_id: str, req_inc: int, token_inc: int, credit_inc: float):
    with db_lock:
        conn = get_db()
        c = conn.cursor()
        c.execute("""
            UPDATE accounts 
            SET data = json_set(
                data, 
                '$.requestCount', COALESCE(json_extract(data, '$.requestCount'), 0) + ?,
                '$.totalTokens', COALESCE(json_extract(data, '$.totalTokens'), 0) + ?,
                '$.totalCredits', COALESCE(json_extract(data, '$.totalCredits'), 0) + ?,
                '$.lastUsed', ?
            )
            WHERE id = ?
        """, (req_inc, token_inc, credit_inc, int(time.time()), account_id))
        conn.commit()
        conn.close()

def update_api_key_usage(api_key_id: str, req_inc: int, token_inc: int):
    with db_lock:
        conn = get_db()
        c = conn.cursor()
        c.execute("""
            UPDATE api_keys 
            SET data = json_set(
                data, 
                '$.usedRequests', COALESCE(json_extract(data, '$.usedRequests'), 0) + ?,
                '$.usedTokens', COALESCE(json_extract(data, '$.usedTokens'), 0) + ?
            )
            WHERE id = ?
        """, (req_inc, token_inc, api_key_id))
        conn.commit()
        conn.close()
