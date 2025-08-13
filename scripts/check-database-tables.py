import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

print('=== 检查数据库表结构 ===')

# 查看所有表
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()
print('数据库中的所有表:')
for table in tables:
    print(f'  - {table[0]}')

print('\n=== 检查是否有多个站点相关的表 ===')
station_tables = [table[0] for table in tables if 'station' in table[0].lower()]
print('包含"station"的表:')
for table in station_tables:
    print(f'  - {table}')
    # 查看表结构
    cursor.execute(f"PRAGMA table_info({table})")
    columns = cursor.fetchall()
    print(f'    表结构:')
    for col in columns:
        print(f'      {col[1]} {col[2]}')
    
    # 查看数据量
    cursor.execute(f"SELECT COUNT(*) FROM {table}")
    count = cursor.fetchone()[0]
    print(f'    数据量: {count}条')
    print()

print('=== 检查train_stations表的详细信息 ===')
# 检查train_stations表的索引
cursor.execute("PRAGMA index_list(train_stations)")
indexes = cursor.fetchall()
print('train_stations表的索引:')
for idx in indexes:
    print(f'  - {idx[1]} (unique: {idx[2]})')

# 检查是否有触发器
cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='trigger' AND tbl_name='train_stations'")
triggers = cursor.fetchall()
print('\ntrain_stations表的触发器:')
for trigger in triggers:
    print(f'  - {trigger[0]}')
    print(f'    SQL: {trigger[1]}')

conn.close()
