import datetime
import json
import os
import sys
import traceback
import requests

# Google Fit API Endpoint
FIT_API_URL = "https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate"
BIOMETRICS_PATH = "data/biometrics.json"

DEFAULT_TRENDS = {
    "calories_7d": [1800, 2200, 2100, 2400, 1900, 2300, 2100],
    "heart_rate_24h": [
        70, 72, 68, 65, 62, 60, 64, 68, 75, 80, 85, 82,
        78, 75, 72, 70, 74, 78, 82, 80, 76, 74, 72, 70,
    ],
    "hrv_7d": [58, 61, 59, 64, 63, 66, 62],
    "sleep_7d": [7.1, 6.8, 7.4, 7.9, 6.6, 7.3, 7.2],
}

DEFAULT_METRICS = {
    "system_recovery": 62,
    "neural_sync": 7.2,
    "metabolic_output": 2100,
    "current_heart_rate": 70,
}


def load_previous_biometrics():
    """Load existing biometrics.json as fallback when Google Fit returns empty buckets."""
    if not os.path.exists(BIOMETRICS_PATH):
        return {}
    try:
        with open(BIOMETRICS_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def has_positive_data(series):
    """Return True only when a series contains at least one non-zero value."""
    return isinstance(series, list) and any((v or 0) > 0 for v in series)


def resolve_series(new_series, prev_trends, key):
    """Prefer fresh non-zero series, else preserve previous valid history, else defaults."""
    if has_positive_data(new_series):
        return new_series
    prev_series = prev_trends.get(key)
    if has_positive_data(prev_series):
        return prev_series
    return DEFAULT_TRENDS[key]


def latest_positive(series, fallback):
    """Return the most recent positive value from a series or a fallback."""
    if isinstance(series, list):
        for val in reversed(series):
            if (val or 0) > 0:
                return val
    return fallback


def get_access_token():
    client_id = os.environ.get("GOOGLE_CLIENT_ID")
    client_secret = os.environ.get("GOOGLE_CLIENT_SECRET")
    refresh_token = os.environ.get("GOOGLE_REFRESH_TOKEN")

    if not all([client_id, client_secret, refresh_token]):
        raise Exception("Missing Google API credentials in environment")

    token_url = "https://oauth2.googleapis.com/token"
    data = {
        "client_id": client_id,
        "client_secret": client_secret,
        "refresh_token": refresh_token,
        "grant_type": "refresh_token",
    }

    response = requests.post(token_url, data=data, timeout=20)
    if response.status_code != 200:
        print(f"Auth Error Body: {response.text}")
        response.raise_for_status()
    return response.json()["access_token"]


def fetch_data(access_token, previous_data=None):
    previous_data = previous_data or {}
    prev_metrics = previous_data.get("metrics", {})
    prev_trends = previous_data.get("trends", {})

    # Timezone-aware UTC timestamps (Python 3.10+ compatible)
    now = datetime.datetime.now(datetime.timezone.utc)
    start_of_today = datetime.datetime(
        now.year, now.month, now.day, tzinfo=datetime.timezone.utc
    )
    start_7d = start_of_today - datetime.timedelta(days=7)
    start_24h = now - datetime.timedelta(hours=24)

    ts_now = int(now.timestamp() * 1000)
    ts_7d = int(start_7d.timestamp() * 1000)
    ts_24h = int(start_24h.timestamp() * 1000)

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
    }

    # 1. Fetch Daily Calories (Energy Output) for the last 7 days
    cal_payload = {
        "aggregateBy": [{"dataTypeName": "com.google.calories.expended"}],
        "bucketByTime": {"durationMillis": 86400000},
        "startTimeMillis": ts_7d,
        "endTimeMillis": ts_now,
    }
    cal_res = requests.post(FIT_API_URL, headers=headers, json=cal_payload, timeout=20)
    cal_data = cal_res.json()

    raw_cal = []
    if "bucket" in cal_data:
        for bucket in cal_data["bucket"]:
            val = 0
            if bucket.get("dataset") and bucket["dataset"][0].get("point"):
                val_data = bucket["dataset"][0]["point"][0]["value"][0]
                val = int(val_data.get("fpVal", val_data.get("intVal", 0)))
            raw_cal.append(val)

    history_cal = resolve_series(raw_cal, prev_trends, "calories_7d")
    latest_cal = latest_positive(
        history_cal, prev_metrics.get("metabolic_output", DEFAULT_METRICS["metabolic_output"])
    )

    # 2. Fetch Heart Rate for the last 24 hours (Hourly buckets)
    hr_payload = {
        "aggregateBy": [{"dataTypeName": "com.google.heart_rate.bpm"}],
        "bucketByTime": {"durationMillis": 3600000},
        "startTimeMillis": ts_24h,
        "endTimeMillis": ts_now,
    }
    hr_res = requests.post(FIT_API_URL, headers=headers, json=hr_payload, timeout=20)
    hr_data = hr_res.json()

    raw_hr = []
    current_hr = 0
    if "bucket" in hr_data:
        for bucket in hr_data["bucket"]:
            avg_hr = 0
            if bucket.get("dataset") and bucket["dataset"][0].get("point"):
                val_data = bucket["dataset"][0]["point"][0]["value"][0]
                avg_hr = int(val_data.get("fpVal", val_data.get("intVal", 0)))
            raw_hr.append(avg_hr)

    hr_history = resolve_series(raw_hr, prev_trends, "heart_rate_24h")

    # Fetch most recent raw HR point for live readout
    raw_hr_url = (
        "https://www.googleapis.com/fitness/v1/users/me/dataSources/"
        "derived:com.google.heart_rate.bpm:com.google.android.gms:merge_heart_rate_bpm/datasets/"
    )
    dataset_id = f"{ts_24h}000000-{ts_now}000000"
    raw_hr_res = requests.get(raw_hr_url + dataset_id, headers=headers, timeout=20)
    raw_hr_data = raw_hr_res.json()
    if raw_hr_data.get("point"):
        val_data = raw_hr_data["point"][-1]["value"][0]
        current_hr = int(val_data.get("fpVal", val_data.get("intVal", 0)))

    if current_hr <= 0:
        current_hr = latest_positive(
            hr_history, prev_metrics.get("current_heart_rate", DEFAULT_METRICS["current_heart_rate"])
        )

    # 3. Fetch Sleep for the last 7 days (Daily buckets)
    sleep_payload = {
        "aggregateBy": [{"dataTypeName": "com.google.sleep.segment"}],
        "bucketByTime": {"durationMillis": 86400000},
        "startTimeMillis": ts_7d,
        "endTimeMillis": ts_now,
    }
    sleep_res = requests.post(FIT_API_URL, headers=headers, json=sleep_payload, timeout=20)
    sleep_json = sleep_res.json()

    raw_sleep = []
    if "bucket" in sleep_json:
        for bucket in sleep_json["bucket"]:
            total_sleep_ms = 0
            if bucket.get("dataset") and bucket["dataset"][0].get("point"):
                for point in bucket["dataset"][0]["point"]:
                    start_ns = int(point["startTimeNanos"])
                    end_ns = int(point["endTimeNanos"])
                    total_sleep_ms += (end_ns - start_ns) // 1000000
            raw_sleep.append(round(total_sleep_ms / (1000 * 60 * 60), 1))

    history_sleep = resolve_series(raw_sleep, prev_trends, "sleep_7d")
    latest_sleep = latest_positive(
        history_sleep, prev_metrics.get("neural_sync", DEFAULT_METRICS["neural_sync"])
    )

    # 4. Fetch HRV for the last 7 days (Daily buckets)
    hrv_payload = {
        "aggregateBy": [{"dataTypeName": "com.google.heart_rate.variability"}],
        "bucketByTime": {"durationMillis": 86400000},
        "startTimeMillis": ts_7d,
        "endTimeMillis": ts_now,
    }
    hrv_res = requests.post(FIT_API_URL, headers=headers, json=hrv_payload, timeout=20)
    hrv_json = hrv_res.json()

    raw_hrv = []
    if "bucket" in hrv_json:
        for bucket in hrv_json["bucket"]:
            val = 0
            if bucket.get("dataset") and bucket["dataset"][0].get("point"):
                val_data = bucket["dataset"][0]["point"][0]["value"][0]
                val = int(val_data.get("fpVal", val_data.get("intVal", 0)))
            raw_hrv.append(val)

    history_hrv = resolve_series(raw_hrv, prev_trends, "hrv_7d")
    latest_hrv = latest_positive(
        history_hrv, prev_metrics.get("system_recovery", DEFAULT_METRICS["system_recovery"])
    )

    return {
        "metrics": {
            "system_recovery": latest_hrv,
            "neural_sync": latest_sleep,
            "metabolic_output": latest_cal,
            "current_heart_rate": current_hr,
        },
        "trends": {
            "calories_7d": history_cal,
            "heart_rate_24h": hr_history,
            "hrv_7d": history_hrv,
            "sleep_7d": history_sleep,
        },
        "last_updated": now.isoformat().replace("+00:00", "Z"),
    }


def main():
    try:
        previous = load_previous_biometrics()
        token = get_access_token()
        data = fetch_data(token, previous_data=previous)

        os.makedirs("data", exist_ok=True)
        with open(BIOMETRICS_PATH, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        print(f"Successfully updated biometrics.json at {data['last_updated']}")

    except Exception as e:
        print(f"Error fetching data: {e}")
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
