import requests
import sqlite3

# 先从API获取0G7871的ID
response = requests.get('http://localhost:3000/api/timetable/trains?search=0G7871&limit=1')
if response.status_code == 200:
    data = response.json()
    trains = data.get('trains', [])
    if trains:
        train_id = trains[0]['id']
        print(f'0G7871列车ID: {train_id}')
        
        # 获取API返回的站点信息
        stations_response = requests.get(f'http://localhost:3000/api/timetable/trains/{train_id}/stations')
        if stations_response.status_code == 200:
            stations_data = stations_response.json()
            api_stations = stations_data.get('stations', [])
            
            print(f'\nAPI返回的站点数量: {len(api_stations)}')
            print('API返回的站点:')
            for station in api_stations[:5]:  # 只显示前5个
                seq = station['station_sequence']
                name = station['station_name']
                arrival = station['arrival_time']
                departure = station['departure_time']
                print(f'  站序{seq}: {name} - 到站:{arrival} 发车:{departure}')
        
        # 直接查询数据库中的站点信息
        conn = sqlite3.connect('kaoqin.db')
        cursor = conn.cursor()
        cursor.execute('SELECT station_sequence, station_name, arrival_time, departure_time FROM train_stations WHERE train_id = ? ORDER BY station_sequence', [train_id])
        db_stations = cursor.fetchall()
        
        print(f'\n数据库中的站点数量: {len(db_stations)}')
        print('数据库中的站点:')
        for station in db_stations[:5]:  # 只显示前5个
            print(f'  站序{station[0]}: {station[1]} - 到站:{station[2]} 发车:{station[3]}')
        
        conn.close()
    else:
        print('未找到0G7871列车')
else:
    print(f'API调用失败: {response.status_code}')
