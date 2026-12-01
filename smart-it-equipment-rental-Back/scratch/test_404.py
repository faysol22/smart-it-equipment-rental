import requests

url = "http://localhost:8000/api/locationinterne/maintenance/rapports/creer/"
# Note: I don't have a token here, but 404 happens BEFORE 401/403 usually in URL matching
try:
    response = requests.post(url, json={"equipement_id": 1})
    print(f"Status: {response.status_code}")
    print(f"Content: {response.content}")
except Exception as e:
    print(f"Error: {e}")
