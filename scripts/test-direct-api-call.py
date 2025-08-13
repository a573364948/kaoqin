import requests
import json

# 直接测试API调用，检查原始响应
try:
    print('=== 测试列车列表API ===')
    response = requests.get('http://localhost:3000/api/timetable/trains?search=C125&limit=1')
    if response.status_code == 200:
        data = response.json()
        trains = data.get('trains', [])
        if trains:
            train = trains[0]
            train_id = train['id']
            print(f'找到C125列车，ID: {train_id}')
            
            print('\n=== 测试站点API ===')
            # 直接测试站点API
            stations_response = requests.get(f'http://localhost:3000/api/timetable/trains/{train_id}/stations')
            
            print(f'状态码: {stations_response.status_code}')
            print(f'响应头: {dict(stations_response.headers)}')
            
            # 获取原始文本响应
            raw_text = stations_response.text
            print(f'\n原始响应文本 (前500字符):')
            print(repr(raw_text[:500]))
            
            if stations_response.status_code == 200:
                try:
                    data = stations_response.json()
                    stations = data.get('stations', [])
                    
                    print(f'\n解析后的站点数据:')
                    for i, station in enumerate(stations):
                        station_name = station['station_name']
                        print(f'站点{i+1}: "{station_name}"')
                        
                        # 检查是否有隐藏字符
                        for j, char in enumerate(station_name):
                            if ord(char) < 32 or ord(char) > 126:
                                if not (ord(char) >= 0x4e00 and ord(char) <= 0x9fff):  # 不是中文字符
                                    print(f'  位置{j}有特殊字符: {repr(char)} (ASCII: {ord(char)})')
                        
                        # 检查是否以"0"结尾
                        if station_name.endswith('0'):
                            print(f'  ⚠️ 站名以"0"结尾!')
                            
                except json.JSONDecodeError as e:
                    print(f'JSON解析错误: {e}')
            else:
                print(f'API错误: {stations_response.text}')
        else:
            print('未找到C125列车')
    else:
        print(f'列车API调用失败: {response.status_code}')
        
except Exception as e:
    print(f'请求错误: {e}')
