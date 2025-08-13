import requests
import json

try:
    # 调用API获取列车数据
    response = requests.get('http://localhost:3000/api/timetable/trains?limit=10')
    if response.status_code == 200:
        data = response.json()
        trains = data.get('trains', [])
        
        print('API返回的前10个列车:')
        print('=' * 80)
        for train in trains:
            train_id = train.get('id')
            train_number = train.get('train_number')
            origin = train.get('origin_station')
            destination = train.get('destination_station')
            departure = train.get('departure_time')
            arrival = train.get('arrival_time')
            speed_level = train.get('speed_level')
            squad_names = train.get('squad_names')
            
            print(f'ID: {train_id}')
            print(f'车次: {train_number}')
            print(f'始发站: {origin} -> 终到站: {destination}')
            print(f'始发时间: {departure} -> 终到时间: {arrival}')
            print(f'速度等级: {speed_level}')
            print(f'担当车队: {squad_names}')
            print('-' * 40)
            
        print(f'\n总数据量: {data.get("pagination", {}).get("total", 0)}')
        print(f'分页信息: {data.get("pagination", {})}')
    else:
        print(f'API调用失败: {response.status_code}')
        print(response.text)
        
except Exception as e:
    print(f'错误: {e}')
