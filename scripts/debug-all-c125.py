import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

# 查找所有C125相关的记录
print('=== 查找所有C125列车记录 ===')
cursor.execute('SELECT id, train_number FROM trains WHERE train_number LIKE "%C125%"')
all_c125 = cursor.fetchall()
for train in all_c125:
    print(f'  ID: {train[0]}, 车次: {train[1]}')

# 查找所有包含"0"的站名
print('\n=== 查找所有包含"0"的站名 ===')
cursor.execute('''
    SELECT DISTINCT ts.station_name, COUNT(*) as count
    FROM train_stations ts
    WHERE ts.station_name LIKE '%0%'
    GROUP BY ts.station_name
    ORDER BY ts.station_name
''')
stations_with_zero = cursor.fetchall()
if stations_with_zero:
    for station in stations_with_zero:
        print(f'  "{station[0]}" (出现{station[1]}次)')
else:
    print('  没有找到包含"0"的站名')

# 检查是否有重复的站点记录
print('\n=== 检查C125的所有站点记录 ===')
cursor.execute('''
    SELECT ts.id, ts.train_id, ts.station_sequence, ts.station_name, t.train_number
    FROM train_stations ts
    JOIN trains t ON ts.train_id = t.id
    WHERE t.train_number = 'C125'
    ORDER BY ts.train_id, ts.station_sequence
''')
all_stations = cursor.fetchall()
for station in all_stations:
    print(f'  记录ID: {station[0]}, 列车ID: {station[1]}, 站序: {station[2]}, 站名: "{station[3]}", 车次: {station[4]}')

# 检查是否有其他类似的站名
print('\n=== 检查类似的站名模式 ===')
cursor.execute('''
    SELECT DISTINCT station_name
    FROM train_stations
    WHERE station_name LIKE '%北京丰台%' OR station_name LIKE '%固安%' OR station_name LIKE '%保定%'
    ORDER BY station_name
''')
similar_stations = cursor.fetchall()
for station in similar_stations:
    print(f'  "{station[0]}"')

conn.close()
