import sqlite3

conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

# 查看train_stations表结构
cursor.execute('PRAGMA table_info(train_stations)')
columns = cursor.fetchall()
print('train_stations表结构:')
for col in columns:
    print(f'  {col[1]} {col[2]} (nullable: {not col[3]})')

# 查看一些实际数据
cursor.execute('SELECT station_name, length(station_name) FROM train_stations LIMIT 10')
stations = cursor.fetchall()
print('\n实际站名数据:')
for station in stations:
    print(f'  "{station[0]}" (长度: {station[1]})')

# 检查是否有包含数字0的站名
cursor.execute('SELECT station_name FROM train_stations WHERE station_name LIKE "%0%" LIMIT 10')
stations_with_zero = cursor.fetchall()
print('\n包含"0"的站名:')
for station in stations_with_zero:
    print(f'  "{station[0]}"')

conn.close()
