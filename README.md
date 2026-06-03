# SafePath — Safety Pathfinder Web App

A full-featured safety navigation web application with shortest/safest route planning, danger zone visualization, area safety scoring, and SOS emergency alerts.

---

## Features

- **Interactive Map** — OpenStreetMap powered with dark tactical theme
- **Dual Route Modes** — SAFEST route (avoids danger zones) or SHORTEST route
- **Real-time Safety Scoring** — Score any location 0–100 with risk breakdown
- **Danger Zone Overlay** — Visual hazard circles on map with risk levels
- **SOS Emergency Button** — Countdown alert with GPS location dispatch
- **Emergency Contacts** — One-tap call to Police, Ambulance, Fire, etc.
- **Hazard Analysis** — Shows nearby risks along your planned route

---

## Project Structure

```
safety_pathfinder/
├── app.py                  # Flask backend (routes, safety logic, SOS API)
├── requirements.txt        # Python dependencies
├── templates/
│   └── index.html          # Main HTML (Leaflet map, UI panels, SOS modal)
└── static/
    ├── css/
    │   └── style.css       # Full dark tactical UI theme
    └── js/
        └── app.js          # Map logic, routing, SOS, safety scoring
```

---

## Setup & Run

### 1. Install Python dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the app
```bash
python app.py
```

### 3. Open in browser
```
http://localhost:5000
```

---

## Usage Guide

### Finding a Route
1. Click **ROUTE** tab in top nav
2. Enter start location (lat,lng) or click **GPS icon** to use current location
3. Enter destination (lat,lng) or click on map
4. Choose **SAFEST** or **SHORTEST** mode
5. Click **CALCULATE ROUTE**

### Checking Area Safety
1. Click **SAFETY** tab
2. Click **CHECK MY AREA** for your GPS location, or click anywhere on map
3. Safety score (0–100) displayed with nearby hazard list

### SOS Emergency
1. Press the **SOS** button (top right, red)
2. Your GPS location is auto-detected
3. Optionally type emergency message
4. Alert auto-sends after **5-second countdown**, or click SEND SOS immediately
5. Click **CANCEL** to abort

### Emergency Contacts
- Click **MAP** tab to see all emergency numbers
- Tap any contact card to call directly

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Main app UI |
| POST | `/api/route` | Calculate route with safety analysis |
| POST | `/api/safety-score` | Get safety score for a coordinate |
| POST | `/api/sos` | Dispatch SOS alert |
| GET | `/api/emergency-contacts` | List emergency numbers |
| GET | `/api/danger-zones` | Danger zone polygons for map |

### POST /api/route
```json
{
  "start": {"lat": 28.6139, "lng": 77.2090},
  "end":   {"lat": 28.6300, "lng": 77.2300},
  "mode":  "safe"
}
```

### POST /api/sos
```json
{
  "lat": 28.6139,
  "lng": 77.2090,
  "message": "Accident on highway!"
}
```

---

## Extending the App

- **Real routing**: Integrate OSRM or Google Maps Directions API
- **Live hazard data**: Connect to city crime APIs or government datasets
- **SMS alerts**: Add Twilio for real SOS SMS to contacts
- **User accounts**: Add Flask-Login for saving routes and trusted contacts
- **Database**: Replace in-memory data with PostgreSQL + PostGIS for spatial queries

---

## Tech Stack
- **Backend**: Python / Flask
- **Frontend**: Vanilla JS, CSS3, HTML5
- **Map**: Leaflet.js + OpenStreetMap
- **Fonts**: Rajdhani, Space Mono, Inter
