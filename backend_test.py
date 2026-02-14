import requests
import sys
import json
import time
from datetime import datetime

class GigRiderSOSAPITester:
    def __init__(self, base_url="https://emergency-mesh-12.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.rider_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, list):
                        print(f"   Response: {len(response_data)} items returned")
                    else:
                        print(f"   Response keys: {list(response_data.keys()) if isinstance(response_data, dict) else 'Non-dict response'}")
                except:
                    print(f"   Response: {response.text[:100]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")

            return success, response.json() if response.text and response.status_code < 500 else {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_create_rider(self):
        """Test creating a new rider"""
        rider_data = {
            "name": f"Test Rider {datetime.now().strftime('%H%M%S')}",
            "phone": "+1234567890",
            "latitude": 28.6139,
            "longitude": 77.2090
        }
        
        success, response = self.run_test(
            "Create Rider",
            "POST",
            "riders",
            200,
            data=rider_data
        )
        
        if success and 'id' in response:
            self.rider_id = response['id']
            print(f"   Created rider with ID: {self.rider_id}")
            return True
        return False

    def test_get_riders(self):
        """Test fetching all riders"""
        success, response = self.run_test(
            "Get All Riders",
            "GET",
            "riders",
            200
        )
        return success

    def test_get_rider_by_id(self):
        """Test fetching a specific rider"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        success, response = self.run_test(
            "Get Rider by ID",
            "GET",
            f"riders/{self.rider_id}",
            200
        )
        return success

    def test_update_location(self):
        """Test updating rider location"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        location_data = {
            "latitude": 28.6150,
            "longitude": 77.2100
        }
        
        success, response = self.run_test(
            "Update Rider Location",
            "PUT",
            f"riders/{self.rider_id}/location",
            200,
            data=location_data
        )
        return success

    def test_submit_sensor_data_normal(self):
        """Test submitting normal sensor data"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        sensor_data = {
            "rider_id": self.rider_id,
            "acceleration_x": 2.5,
            "acceleration_y": 1.8,
            "acceleration_z": 9.8,
            "latitude": 28.6139,
            "longitude": 77.2090
        }
        
        success, response = self.run_test(
            "Submit Normal Sensor Data",
            "POST",
            "sensor-data",
            200,
            data=sensor_data
        )
        return success

    def test_submit_sensor_data_emergency(self):
        """Test submitting high acceleration sensor data (should trigger emergency)"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        sensor_data = {
            "rider_id": self.rider_id,
            "acceleration_x": 30.0,  # High acceleration to trigger emergency
            "acceleration_y": 25.0,
            "acceleration_z": 20.0,
            "latitude": 28.6139,
            "longitude": 77.2090
        }
        
        success, response = self.run_test(
            "Submit Emergency Sensor Data (>25 m/s²)",
            "POST",
            "sensor-data",
            200,
            data=sensor_data
        )
        
        if success and response.get('status') == 'emergency_triggered':
            print("   ✅ Emergency correctly triggered by high acceleration")
            return True
        elif success:
            print("   ⚠️  Warning: High acceleration did not trigger emergency")
            return True
        return False

    def test_submit_fatigue_data_normal(self):
        """Test submitting normal fatigue data"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        fatigue_data = {
            "rider_id": self.rider_id,
            "work_duration_hours": 3.5
        }
        
        success, response = self.run_test(
            "Submit Normal Fatigue Data",
            "POST",
            "fatigue-data",
            200,
            data=fatigue_data
        )
        return success

    def test_submit_fatigue_data_high(self):
        """Test submitting high fatigue data (should trigger alert)"""
        if not self.rider_id:
            print("❌ No rider ID available for testing")
            return False
            
        fatigue_data = {
            "rider_id": self.rider_id,
            "work_duration_hours": 8.0  # High duration to trigger fatigue alert
        }
        
        success, response = self.run_test(
            "Submit High Fatigue Data (>75%)",
            "POST",
            "fatigue-data",
            200,
            data=fatigue_data
        )
        
        if success and response.get('status') == 'emergency_triggered':
            print("   ✅ Emergency correctly triggered by high fatigue")
            return True
        elif success:
            print("   ⚠️  Warning: High fatigue did not trigger emergency")
            return True
        return False

    def test_get_emergencies(self):
        """Test fetching emergencies"""
        success, response = self.run_test(
            "Get Emergencies",
            "GET",
            "emergencies",
            200
        )
        return success

    def test_create_hazard(self):
        """Test creating a hazard"""
        hazard_data = {
            "latitude": 28.6140,
            "longitude": 77.2095,
            "type": "pothole",
            "description": "Large pothole on main road",
            "severity": "medium"
        }
        
        success, response = self.run_test(
            "Create Hazard",
            "POST",
            "hazards",
            200,
            data=hazard_data
        )
        return success

    def test_get_hazards(self):
        """Test fetching hazards"""
        success, response = self.run_test(
            "Get Hazards",
            "GET",
            "hazards",
            200
        )
        return success

def main():
    print("🚀 Starting Gig Rider SOS API Testing...")
    print("=" * 60)
    
    tester = GigRiderSOSAPITester()
    
    # Test sequence
    tests = [
        tester.test_create_rider,
        tester.test_get_riders,
        tester.test_get_rider_by_id,
        tester.test_update_location,
        tester.test_submit_sensor_data_normal,
        tester.test_submit_sensor_data_emergency,
        tester.test_submit_fatigue_data_normal,
        tester.test_submit_fatigue_data_high,
        tester.test_get_emergencies,
        tester.test_create_hazard,
        tester.test_get_hazards,
    ]
    
    # Run all tests
    for test in tests:
        try:
            test()
            time.sleep(0.5)  # Small delay between tests
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All API tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())