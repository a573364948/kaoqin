import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

# 检查C125列车的站点信息
cursor.execute('''
    SELECT ts.station_sequence, ts.station_name, ts.arrival_time, ts.departure_time
    FROM train_stations ts
    JOIN trains t ON ts.train_id = t.id
    WHERE t.train_number = 'C125'
    ORDER BY ts.station_sequence
''')

stations = cursor.fetchall()
print('C125列车的站点信息（数据库）:')
print('=' * 60)
for station in stations:
    station_name = station[1]
    print(f'站序{station[0]}: 站名="{station_name}" (长度:{len(station_name)})')
    # 检查每个字符
    for i, char in enumerate(station_name):
        print(f'  字符{i}: "{char}" (ASCII: {ord(char)})')
    print('-' * 30)

# 检查是否有其他站名也包含"0"
print('\n检查所有包含"0"的站名:')
cursor.execute('SELECT DISTINCT station_name FROM train_stations WHERE station_name LIKE "%0%" ORDER BY station_name LIMIT 20')
stations_with_zero = cursor.fetchall()
for station in stations_with_zero:
    print(f'  "{station[0]}"')

conn.close()
