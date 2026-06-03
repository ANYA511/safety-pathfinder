from flask import Flask, render_template, request, jsonify
import math
import json
import random
import datetime

app = Flask(__name__)

# --- Simulated Safety Data ---
DANGER_ZONES = [
    {"lat": 28.6139, "lng": 77.2090, "radius": 300, "level": "high", "reason": "High crime area"},
    {"lat": 28.6200, "lng": 77.2200, "radius": 200, "level": "medium", "reason": "Poor lighting"},
    {"lat": 28.6050, "lng": 77.2150, "radius": 400, "level": "high", "reason": "Accident-prone zone"},
    {"lat": 28.6300, "lng": 77.2050, "radius": 250, "level": "medium", "reason": "Flooding risk"},
]

SOS_CONTACTS = [
    {"name": "Police", "number": "100", "icon": "shield"},
    {"name": "Ambulance", "number": "102", "icon": "heart"},
    {"name": "Fire Brigade", "number": "101", "icon": "flame"},
    {"name": "Women Helpline", "number": "1091", "icon": "user"},
    {"name": "Disaster Mgmt", "number": "108", "icon": "alert"},
    {"name": "Child Helpline", "number": "1098", "icon": "star"},
]

def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def calculate_safety_score(lat, lng):
    score = 100
    for zone in DANGER_ZONES:
        dist = haversine(lat, lng, zone["lat"], zone["lng"])
        if dist < zone["radius"]:
            penalty = 40 if zone["level"] == "high" else 20
            score -= penalty * (1 - dist / zone["radius"])
    return max(0, round(score))

def generate_waypoints(start_lat, start_lng, end_lat, end_lng, avoid_danger=True):
    """Generate route waypoints with slight variation for safety routing"""
    points = []
    steps = 8
    for i in range(steps + 1):
        t = i / steps
        lat = start_lat + (end_lat - start_lat) * t
        lng = start_lng + (end_lng - start_lng) * t
        # Add slight offset for safe route to avoid danger zones
        if avoid_danger:
            offset = math.sin(t * math.pi) * 0.002
            lat += offset * random.choice([-1, 1]) * 0.5
            lng += offset * random.choice([-1, 1]) * 0.5
        points.append({"lat": round(lat, 6), "lng": round(lng, 6)})
    return points

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/route", methods=["POST"])
def get_route():
    data = request.json
    start = data.get("start", {})
    end = data.get("end", {})
    mode = data.get("mode", "safe")  # safe or shortest

    slat, slng = float(start["lat"]), float(start["lng"])
    elat, elng = float(end["lat"]), float(end["lng"])

    avoid = (mode == "safe")
    waypoints = generate_waypoints(slat, slng, elat, elng, avoid_danger=avoid)

    # Calculate total distance
    total_dist = 0
    for i in range(len(waypoints) - 1):
        total_dist += haversine(
            waypoints[i]["lat"], waypoints[i]["lng"],
            waypoints[i+1]["lat"], waypoints[i+1]["lng"]
        )

    # Safety scores along route
    scores = [calculate_safety_score(p["lat"], p["lng"]) for p in waypoints]
    avg_safety = round(sum(scores) / len(scores))

    # Nearby hazards
    hazards = []
    for zone in DANGER_ZONES:
        for wp in waypoints:
            dist = haversine(wp["lat"], wp["lng"], zone["lat"], zone["lng"])
            if dist < zone["radius"] * 2:
                hazards.append({
                    "lat": zone["lat"],
                    "lng": zone["lng"],
                    "level": zone["level"],
                    "reason": zone["reason"],
                    "distance": round(dist)
                })
                break

    travel_time = round(total_dist / 80)  # ~80m/min walking
    
    return jsonify({
        "success": True,
        "route": waypoints,
        "distance": round(total_dist),
        "duration": travel_time,
        "safety_score": avg_safety,
        "hazards": hazards,
        "mode": mode
    })

@app.route("/api/safety-score", methods=["POST"])
def safety_score():
    data = request.json
    lat = float(data.get("lat", 0))
    lng = float(data.get("lng", 0))
    score = calculate_safety_score(lat, lng)
    
    nearby = []
    for zone in DANGER_ZONES:
        dist = haversine(lat, lng, zone["lat"], zone["lng"])
        if dist < 1000:
            nearby.append({**zone, "distance": round(dist)})
    
    return jsonify({
        "score": score,
        "level": "safe" if score > 70 else ("moderate" if score > 40 else "danger"),
        "nearby_hazards": nearby
    })

@app.route("/api/sos", methods=["POST"])
def sos():
    data = request.json
    lat = data.get("lat")
    lng = data.get("lng")
    message = data.get("message", "SOS Alert!")
    timestamp = datetime.datetime.now().isoformat()
    
    # In real app: send SMS/email/notify emergency services
    return jsonify({
        "success": True,
        "alert_id": f"SOS-{random.randint(10000,99999)}",
        "timestamp": timestamp,
        "location": {"lat": lat, "lng": lng},
        "message": message,
        "contacts_notified": SOS_CONTACTS[:3],
        "status": "Alert dispatched to emergency services"
    })

@app.route("/api/emergency-contacts")
def emergency_contacts():
    return jsonify({"contacts": SOS_CONTACTS})

@app.route("/api/danger-zones")
def danger_zones():
    return jsonify({"zones": DANGER_ZONES})

if __name__ == "__main__":
    app.run(debug=True, port=5000)
