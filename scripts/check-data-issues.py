import sqlite3

# 连接数据库
conn = sqlite3.connect('kaoqin.db')
cursor = conn.cursor()

# 检查站点名称问题
print('检查站点名称:')
cursor.execute('SELECT station_name FROM train_stations LIMIT 10')
stations = cursor.fetchall()
for i, station in enumerate(stations):
    station_name = station[0]
    print(f'  站点{i+1}: "{station_name}" (长度: {len(station_name)})')
    if station_name.startswith('0'):
        print(f'    ⚠️  站名以0开头!')
    # 检查是否有特殊字符
    for j, char in enumerate(station_name):
        if ord(char) < 32 or ord(char) > 126:
            if not (ord(char) >= 0x4e00 and ord(char) <= 0x9fff):  # 不是中文字符
                print(f'    ⚠️  位置{j}有特殊字符: {repr(char)} (ASCII: {ord(char)})')

print()

# 检查列车数量
cursor.execute('SELECT COUNT(*) FROM trains')
total_trains = cursor.fetchone()[0]
print(f'数据库中实际列车数量: {total_trains}')

# 检查列车数据
cursor.execute('SELECT train_number, origin_station, destination_station FROM trains LIMIT 10')
trains = cursor.fetchall()
print('前10个列车:')
for i, train in enumerate(trains):
    train_number = train[0]
    origin = train[1]
    destination = train[2]
    print(f'  列车{i+1}: 车次="{train_number}", 始发="{origin}", 终到="{destination}"')
    
    # 检查车次是否有问题
    if train_number and train_number.startswith('0'):
        print(f'    ⚠️  车次以0开头!')

print()

# 检查站点数量
cursor.execute('SELECT COUNT(*) FROM train_stations')
total_stations = cursor.fetchone()[0]
print(f'数据库中实际站点数量: {total_stations}')

# 检查导入批次信息
cursor.execute('SELECT id, file_name, success_records, total_records FROM timetable_import_batches ORDER BY created_at DESC LIMIT 3')
batches = cursor.fetchall()
print('最近的导入批次:')
for batch in batches:
    print(f'  批次{batch[0]}: {batch[1]}, 成功={batch[2]}, 总计={batch[3]}')

conn.close()
