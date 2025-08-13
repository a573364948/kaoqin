import requests
import json

# 获取D10列车的ID
response = requests.get('http://localhost:3000/api/timetable/trains?search=D10&limit=1')
if response.status_code == 200:
    data = response.json()
    trains = data.get('trains', [])
    if trains:
        train_id = trains[0]['id']
        train_number = trains[0]['train_number']
        print(f'{train_number}列车ID: {train_id}')
        
        # 获取站点信息
        stations_response = requests.get(f'http://localhost:3000/api/timetable/trains/{train_id}/stations')
        if stations_response.status_code == 200:
            stations_data = stations_response.json()
            api_stations = stations_data.get('stations', [])
            
            print(f'\nAPI返回的站点数据:')
            print('=' * 60)
            print(f'原始JSON: {json.dumps(stations_data, ensure_ascii=False, indent=2)}')
            
            print(f'\n解析后的站点:')
            for station in api_stations:
                station_name = station['station_name']
                print(f'站序{station["station_sequence"]}: 站名="{station_name}" (长度:{len(station_name)})')
                # 检查每个字符
                for i, char in enumerate(station_name):
                    print(f'  字符{i}: "{char}" (ASCII: {ord(char)})')
                print('-' * 30)
        else:
            print(f'获取站点信息失败: {stations_response.status_code}')
    else:
        print('未找到D10列车，尝试其他列车...')
        
        # 尝试获取C125列车
        response2 = requests.get('http://localhost:3000/api/timetable/trains?search=C125&limit=1')
        if response2.status_code == 200:
            data2 = response2.json()
            trains2 = data2.get('trains', [])
            if trains2:
                train_id = trains2[0]['id']
                train_number = trains2[0]['train_number']
                print(f'{train_number}列车ID: {train_id}')
                
                # 获取站点信息
                stations_response = requests.get(f'http://localhost:3000/api/timetable/trains/{train_id}/stations')
                if stations_response.status_code == 200:
                    stations_data = stations_response.json()
                    api_stations = stations_data.get('stations', [])
                    
                    print(f'\nAPI返回的站点数据:')
                    print('=' * 60)
                    
                    print(f'\n解析后的站点:')
                    for station in api_stations[:3]:  # 只显示前3个
                        station_name = station['station_name']
                        print(f'站序{station["station_sequence"]}: 站名="{station_name}" (长度:{len(station_name)})')
                        # 检查每个字符
                        for i, char in enumerate(station_name):
                            print(f'  字符{i}: "{char}" (ASCII: {ord(char)})')
                        print('-' * 30)
else:
    print(f'API调用失败: {response.status_code}')
