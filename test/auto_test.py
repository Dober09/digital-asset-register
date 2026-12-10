import os
import tempfile
import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

options = webdriver.ChromeOptions()
options.add_argument("--no-sandbox")
options.add_argument("--disable-dev-shm-usage")

# Use an isolated temporary profile directory per run
user_data_dir = tempfile.mkdtemp(prefix="selenium-profile-")
options.add_argument(f"--user-data-dir={user_data_dir}")

# Uncomment if running headless / without a display:
# options.add_argument("--headless=new")

print("Starting Chrome driver...", flush=True)
driver = webdriver.Chrome(options=options)
driver.set_page_load_timeout(20)
wait = WebDriverWait(driver, 10)

try:
    url = "http://10.196.0.128:8000/index.php"
    print(f"Navigating to {url}...", flush=True)
    driver.get(url)
    print("Page loaded.", flush=True)

    id_field = wait.until(EC.presence_of_element_located((By.ID, "idNumber")))
    id_field.send_keys("9001015009087")

    driver.find_element(By.ID, "firstName").send_keys("Selenium")
    driver.find_element(By.ID, "surname").send_keys("Tester")
    driver.find_element(By.ID, "email").send_keys("selenium@test.com")
    driver.find_element(By.ID, "phone").send_keys("0712345678")
    driver.find_element(By.ID, "personNumber").send_keys("EMP-TEST-001")
    driver.find_element(By.ID, "department").send_keys("QA Department")
    print("Personal details filled.", flush=True)

    device_entry = driver.find_element(By.CSS_SELECTOR, ".device-entry")
    device_entry.find_element(By.NAME, "asset_category").send_keys("Laptop")
    device_entry.find_element(By.NAME, "asset_name").send_keys("Dell Latitude 5540")
    device_entry.find_element(By.NAME, "asset_identifier").send_keys("AST-SELENIUM-001")
    device_entry.find_element(By.NAME, "asset_descriptor").send_keys("Silver laptop with black bag")
    print("Device details filled.", flush=True)

    driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    print("Form submitted. Waiting for QR pass...", flush=True)

    WebDriverWait(driver, 15).until(
        EC.text_to_be_present_in_element((By.ID, "passIdDisplay"), "PASS ID:")
    )

    qr_canvas = driver.find_element(By.CSS_SELECTOR, "#userQr canvas")
    if qr_canvas:
        print("SUCCESS: QR Pass generated successfully!", flush=True)
        print(f"Pass ID Text: {driver.find_element(By.ID, 'passIdDisplay').text}", flush=True)
    else:
        print("FAILURE: Pass ID text appeared but QR canvas was not found.", flush=True)

except Exception as e:
    print(f"Test encountered an error: {type(e).__name__}: {e}", flush=True)

finally:
    time.sleep(200)
    # driver.quit()