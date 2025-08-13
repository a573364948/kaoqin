import requests
import json

try:
    # 获取C125列车信息
    response = requests.get('http://localhost:3000/api/timetable/trains?search=C125&limit=1')
    if response.status_code == 200:
        data = response.json()
        trains = data.get('trains', [])
        if trains:
            train = trains[0]
            train_id = train['id']
            print(f'C125列车信息:')
            print(f'  ID: {train_id}')
            print(f'  车次: {train["train_number"]}')
            print(f'  始发站: {train["origin_station"]}')
            print(f'  终到站: {train["destination_station"]}')
            
            # 获取站点信息
            stations_response = requests.get(f'http://localhost:3000/api/timetable/trains/{train_id}/stations')
            if stations_response.status_code == 200:
                stations_data = stations_response.json()
                print(f'\nAPI返回的原始JSON:')
                print(json.dumps(stations_data, ensure_ascii=False, indent=2))
                
                stations = stations_data.get('stations', [])
                print(f'\n解析后的站点信息:')
                for station in stations:
                    station_name = station['station_name']
                    print(f'  站序{station["station_sequence"]}: "{station_name}" (长度:{len(station_name)})')
                    # 检查每个字符
                    for i, char in enumerate(station_name):
                        print(f'    字符{i}: "{char}" (ASCII: {ord(char)})')
            else:
                print(f'获取站点信息失败: {stations_response.status_code}')
                print(stations_response.text)
        else:
            print('未找到C125列车')
    else:
        print(f'API调用失败: {response.status_code}')
        print(response.text)
        
except Exception as e:
    print(f'错误: {e}')
