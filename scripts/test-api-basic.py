import requests

try:
    # 测试基本的列车API
    response = requests.get('http://localhost:3000/api/timetable/trains?limit=5')
    print(f'状态码: {response.status_code}')
    print(f'响应头: {response.headers}')
    
    if response.status_code == 200:
        data = response.json()
        print(f'响应数据: {data}')
    else:
        print(f'错误响应: {response.text}')
        
except Exception as e:
    print(f'请求错误: {e}')
