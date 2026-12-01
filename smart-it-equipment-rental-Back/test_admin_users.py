import urllib.request
import json
import urllib.error

url_login = 'http://localhost:8000/api/auth/login/'
data_login = json.dumps({'email': 'admin@itpark.dz', 'password': 'Test12345!'}).encode('utf-8')
req_login = urllib.request.Request(url_login, data=data_login, headers={'Content-Type': 'application/json'})

try:
    res = urllib.request.urlopen(req_login)
    response_data = json.loads(res.read().decode())
    token = response_data.get('access')
    print("Token length:", len(token))
except Exception as e:
    print(f"Login failed: {e}")
    exit(1)

url_api = 'http://localhost:8000/api/users/admin/users/'
req_api = urllib.request.Request(url_api, headers={'Authorization': f'Bearer {token}'})
try:
    res_api = urllib.request.urlopen(req_api)
    print("API Response Code:", res_api.getcode())
    print("API Response Body:", res_api.read().decode()[:200])
except urllib.error.HTTPError as e:
    print(f"API HTTP Error {e.code}")
    print(e.read().decode())
except Exception as e:
    print(f"API Error: {e}")