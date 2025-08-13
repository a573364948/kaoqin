import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

# 查找所有C125列车
cursor.execute('SELECT id, train_number FROM trains WHERE train_number = "C125"')
c125_trains = cursor.fetchall()
print('C125列车记录:')
for train in c125_trains:
    print(f'  ID: {train[0]}, 车次: {train[1]}')

# 检查每个C125列车的站点
for train in c125_trains:
    train_id = train[0]
    print(f'\n列车ID {train_id} 的站点:')
    cursor.execute('''
        SELECT station_sequence, station_name, arrival_time, departure_time
        FROM train_stations 
        WHERE train_id = ?
        ORDER BY station_sequence
    ''', [train_id])
    
    stations = cursor.fetchall()
    for station in stations:
        station_name = station[1]
        print(f'  站序{station[0]}: "{station_name}"')

# 检查是否有其他列车的站点包含"0"
print('\n\n检查包含"0"的站名:')
cursor.execute('''
    SELECT t.train_number, ts.station_name, COUNT(*) as count
    FROM train_stations ts
    JOIN trains t ON ts.train_id = t.id
    WHERE ts.station_name LIKE '%0%'
    GROUP BY t.train_number, ts.station_name
    ORDER BY t.train_number, ts.station_name
    LIMIT 20
''')

stations_with_zero = cursor.fetchall()
for row in stations_with_zero:
    print(f'  {row[0]}: "{row[1]}" (出现{row[2]}次)')

conn.close()
