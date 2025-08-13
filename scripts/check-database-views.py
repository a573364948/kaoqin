import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

print('=== 检查数据库视图和其他对象 ===')

# 查看所有数据库对象
cursor.execute("SELECT type, name, sql FROM sqlite_master ORDER BY type, name")
objects = cursor.fetchall()

print('数据库中的所有对象:')
for obj in objects:
    obj_type, name, sql = obj
    print(f'  {obj_type}: {name}')
    if sql and 'station' in sql.lower():
        print(f'    SQL: {sql[:100]}...' if len(sql) > 100 else f'    SQL: {sql}')

print('\n=== 检查是否有视图 ===')
views = [obj for obj in objects if obj[0] == 'view']
if views:
    for view in views:
        print(f'  视图: {view[1]}')
        print(f'    定义: {view[2]}')
else:
    print('  没有找到视图')

print('\n=== 检查是否有触发器 ===')
triggers = [obj for obj in objects if obj[0] == 'trigger']
if triggers:
    for trigger in triggers:
        print(f'  触发器: {trigger[1]}')
        print(f'    定义: {trigger[2]}')
else:
    print('  没有找到触发器')

print('\n=== 检查数据库编码设置 ===')
cursor.execute('PRAGMA encoding')
encoding = cursor.fetchone()
print(f'数据库编码: {encoding[0]}')

cursor.execute('PRAGMA table_info(train_stations)')
columns = cursor.fetchall()
print('\ntrain_stations表结构详细信息:')
for col in columns:
    print(f'  {col[1]} {col[2]} (主键: {col[5]}, 非空: {col[3]}, 默认值: {col[4]})')

conn.close()
