import requests
import json

try:
    # 直接测试C125列车的站点API
    response = requests.get('http://localhost:3000/api/timetable/trains/1435/stations')
    print(f'状态码: {response.status_code}')
    
    if response.status_code == 200:
        data = response.json()
        print(f'\nAPI返回的原始JSON:')
        print(json.dumps(data, ensure_ascii=False, indent=2))
        
        stations = data.get('stations', [])
        print(f'\n站点详细信息:')
        for station in stations:
            station_name = station['station_name']
            print(f'  站序{station["station_sequence"]}: "{station_name}" (长度:{len(station_name)})')
            # 检查每个字符
            for i, char in enumerate(station_name):
                print(f'    字符{i}: "{char}" (ASCII: {ord(char)})')
    else:
        print(f'错误响应: {response.text}')
        
except Exception as e:
    print(f'请求错误: {e}')
