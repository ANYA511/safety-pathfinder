// ===== SAFEPATH APP =====

const App = {
  map: null,
  userLocation: null,
  routeLayer: null,
  startMarker: null,
  endMarker: null,
  dangerCircles: [],
  mode: 'safe',
  sosCountdown: null,
  currentPanel: 'map',

  // ===== INIT =====
  init() {
    this.initMap();
    this.initNav();
    this.initRoute();
    this.initSOS();
    this.loadEmergencyContacts();
    this.loadDangerZones();
    this.getUserLocation();
  },

  // ===== MAP =====
  initMap() {
    this.map = L.map('map', {
      center: [28.6139, 77.2090],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    this.map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      document.getElementById('coordDisplay').textContent =
        `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      if (this.currentPanel === 'safety') {
        this.checkSafetyAt(lat, lng);
      } else {
        if (!this.startMarker) {
          this.setStartMarker(lat, lng);
          document.getElementById('startInput').value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        } else if (!this.endMarker) {
          this.setEndMarker(lat, lng);
          document.getElementById('endInput').value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        } else {
          this.clearMarkers();
          this.setStartMarker(lat, lng);
          document.getElementById('startInput').value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          document.getElementById('endInput').value = '';
        }
      }
    });
  },

  createCustomIcon(color, label) {
    return L.divIcon({
      html: `
        <div style="
          width:32px;height:32px;
          background:${color};
          border:3px solid #fff;
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          box-shadow:0 4px 12px rgba(0,0,0,0.4);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);font-size:12px;font-weight:bold;color:#000">${label}</span>
        </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      className: ''
    });
  },

  setStartMarker(lat, lng) {
    if (this.startMarker) this.map.removeLayer(this.startMarker);
    this.startMarker = L.marker([lat, lng], {
      icon: this.createCustomIcon('#00ff88', 'A')
    }).addTo(this.map).bindPopup('📍 Start Point');
  },

  setEndMarker(lat, lng) {
    if (this.endMarker) this.map.removeLayer(this.endMarker);
    this.endMarker = L.marker([lat, lng], {
      icon: this.createCustomIcon('#ff3355', 'B')
    }).addTo(this.map).bindPopup('🏁 Destination');
  },

  clearMarkers() {
    if (this.startMarker) { this.map.removeLayer(this.startMarker); this.startMarker = null; }
    if (this.endMarker) { this.map.removeLayer(this.endMarker); this.endMarker = null; }
    if (this.routeLayer) { this.map.removeLayer(this.routeLayer); this.routeLayer = null; }
    document.getElementById('routeResult').classList.add('hidden');
  },

  drawRoute(waypoints, mode) {
    if (this.routeLayer) this.map.removeLayer(this.routeLayer);

    const latLngs = waypoints.map(p => [p.lat, p.lng]);
    const color = mode === 'safe' ? '#00ff88' : '#00c4ff';

    this.routeLayer = L.polyline(latLngs, {
      color: color,
      weight: 4,
      opacity: 0.85,
      dashArray: mode === 'shortest' ? '12,6' : null,
    }).addTo(this.map);

    this.map.fitBounds(this.routeLayer.getBounds(), { padding: [40, 40] });

    // Animated dashed overlay
    if (mode === 'safe') {
      L.polyline(latLngs, {
        color: '#fff',
        weight: 1,
        opacity: 0.3,
        dashArray: '4,12',
      }).addTo(this.map);
    }
  },

  // ===== DANGER ZONES =====
  async loadDangerZones() {
    try {
      const res = await fetch('/api/danger-zones');
      const data = await res.json();
      data.zones.forEach(zone => {
        const color = zone.level === 'high' ? '#ff3355' : '#ffaa00';
        const circle = L.circle([zone.lat, zone.lng], {
          radius: zone.radius,
          color: color,
          fillColor: color,
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(this.map)
          .bindPopup(`⚠️ ${zone.reason}<br><small>${zone.level.toUpperCase()} RISK</small>`);
        this.dangerCircles.push(circle);
      });
    } catch (e) { console.error(e); }
  },

  // ===== NAVIGATION =====
  initNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const panel = btn.dataset.panel;
        this.currentPanel = panel;
        document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
        const targetPanel = document.getElementById(`panel-${panel}`);
        if (targetPanel) targetPanel.classList.add('active');
      });
    });
  },

  // ===== ROUTE =====
  initRoute() {
    // Mode buttons
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.mode = btn.dataset.mode;
      });
    });

    // GPS button
    document.getElementById('useMyLocation').addEventListener('click', () => {
      this.getUserLocation(true);
    });

    // Find route
    document.getElementById('findRoute').addEventListener('click', () => {
      this.findRoute();
    });

    // Check my area button
    document.getElementById('checkMyArea').addEventListener('click', () => {
      if (this.userLocation) {
        this.checkSafetyAt(this.userLocation.lat, this.userLocation.lng);
      } else {
        this.getUserLocation(false, () => {
          if (this.userLocation) this.checkSafetyAt(this.userLocation.lat, this.userLocation.lng);
        });
      }
    });
  },

  getUserLocation(fillInput = false, callback = null) {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      this.userLocation = { lat, lng };

      if (fillInput) {
        document.getElementById('startInput').value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        this.setStartMarker(lat, lng);
        this.map.setView([lat, lng], 15);
      }

      // Update SOS location
      document.getElementById('sosLocationText').textContent =
        `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      if (callback) callback();
    }, err => {
      console.warn('Geolocation error:', err);
      // Default to Delhi for demo
      this.userLocation = { lat: 28.6139, lng: 77.2090 };
      if (callback) callback();
    });
  },

  parseLocation(input) {
    const parts = input.split(',').map(s => parseFloat(s.trim()));
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      return { lat: parts[0], lng: parts[1] };
    }
    return null;
  },

  async findRoute() {
    const startInput = document.getElementById('startInput').value.trim();
    const endInput = document.getElementById('endInput').value.trim();

    if (!startInput || !endInput) {
      this.showToast('⚠️ Please enter start and end locations');
      return;
    }

    let start = this.parseLocation(startInput);
    let end = this.parseLocation(endInput);

    if (!start) start = { lat: 28.6139, lng: 77.2090 }; // fallback demo
    if (!end) end = { lat: 28.6300, lng: 77.2300 };

    // Show loader
    const btn = document.getElementById('findRoute');
    btn.querySelector('.btn-text').classList.add('hidden');
    btn.querySelector('.btn-loader').classList.remove('hidden');

    try {
      const res = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start, end, mode: this.mode })
      });
      const data = await res.json();

      if (data.success) {
        this.displayRouteResult(data);
        this.setStartMarker(start.lat, start.lng);
        this.setEndMarker(end.lat, end.lng);
        this.drawRoute(data.route, data.mode);
      }
    } catch (e) {
      this.showToast('❌ Error calculating route');
    } finally {
      btn.querySelector('.btn-text').classList.remove('hidden');
      btn.querySelector('.btn-loader').classList.add('hidden');
    }
  },

  displayRouteResult(data) {
    const resultEl = document.getElementById('routeResult');
    resultEl.classList.remove('hidden');

    // Stats
    const dist = data.distance;
    const distStr = dist > 1000 ? `${(dist/1000).toFixed(1)}km` : `${dist}m`;
    document.getElementById('distValue').textContent = distStr;
    document.getElementById('timeValue').textContent = `${data.duration}min`;

    const score = data.safety_score;
    document.getElementById('safetyValue').textContent = `${score}/100`;

    // Safety bar
    const fill = document.getElementById('safetyFill');
    const fillColor = score > 70 ? '#00ff88' : (score > 40 ? '#ffaa00' : '#ff3355');
    fill.style.background = fillColor;
    setTimeout(() => { fill.style.width = `${score}%`; }, 100);

    // Hazards
    const hazardList = document.getElementById('hazardList');
    hazardList.innerHTML = '';
    if (data.hazards.length === 0) {
      hazardList.innerHTML = '<div style="font-size:12px;color:#00ff88;padding:6px 0">✓ No major hazards on this route</div>';
    } else {
      data.hazards.forEach(h => {
        const item = document.createElement('div');
        item.className = `hazard-item ${h.level}`;
        const dotColor = h.level === 'high' ? '#ff3355' : '#ffaa00';
        item.innerHTML = `
          <div class="hazard-dot" style="background:${dotColor};box-shadow:0 0 6px ${dotColor}"></div>
          <div class="hazard-info">
            <div class="hazard-name">${h.reason}</div>
            <div class="hazard-dist">${h.distance}m away · ${h.level.toUpperCase()} risk</div>
          </div>`;
        hazardList.appendChild(item);
      });
    }
  },

  // ===== SAFETY CHECK =====
  async checkSafetyAt(lat, lng) {
    try {
      const res = await fetch('/api/safety-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng })
      });
      const data = await res.json();
      this.displaySafetyResult(data);

      // Add click marker
      if (this._safetyMarker) this.map.removeLayer(this._safetyMarker);
      const color = data.score > 70 ? '#00ff88' : (data.score > 40 ? '#ffaa00' : '#ff3355');
      this._safetyMarker = L.circleMarker([lat, lng], {
        radius: 12,
        color: color,
        fillColor: color,
        fillOpacity: 0.4,
        weight: 2,
      }).addTo(this.map).bindPopup(`Safety Score: ${data.score}/100`).openPopup();

    } catch (e) { console.error(e); }
  },

  displaySafetyResult(data) {
    document.getElementById('safetyResult').classList.remove('hidden');
    const score = data.score;
    const color = score > 70 ? '#00ff88' : (score > 40 ? '#ffaa00' : '#ff3355');

    // Animate dial
    const circumference = 2 * Math.PI * 50; // r=50
    const offset = circumference - (score / 100) * circumference;
    const dial = document.getElementById('safetyDial');
    dial.style.stroke = color;
    dial.style.strokeDashoffset = offset;

    document.getElementById('dialScore').textContent = score;
    document.getElementById('dialScore').style.color = color;

    const labels = { safe: 'SAFE', moderate: 'MODERATE', danger: 'DANGER' };
    document.getElementById('dialLabel').textContent = labels[data.level] || data.level.toUpperCase();

    // Hazards
    const list = document.getElementById('safetyHazards');
    list.innerHTML = '';
    if (data.nearby_hazards.length === 0) {
      list.innerHTML = '<div style="font-size:12px;color:#00ff88;text-align:center;padding:8px">✓ Area appears safe</div>';
    } else {
      data.nearby_hazards.forEach(h => {
        const item = document.createElement('div');
        item.className = `hazard-item ${h.level}`;
        const dotColor = h.level === 'high' ? '#ff3355' : '#ffaa00';
        item.innerHTML = `
          <div class="hazard-dot" style="background:${dotColor}"></div>
          <div class="hazard-info">
            <div class="hazard-name">${h.reason}</div>
            <div class="hazard-dist">${h.distance}m away</div>
          </div>`;
        list.appendChild(item);
      });
    }
  },

  // ===== EMERGENCY CONTACTS =====
  async loadEmergencyContacts() {
    try {
      const res = await fetch('/api/emergency-contacts');
      const data = await res.json();
      const grid = document.getElementById('contactsGrid');
      const icons = { shield: '🛡️', heart: '🚑', flame: '🔥', user: '👩', alert: '🆘', star: '⭐' };

      data.contacts.forEach(c => {
        const card = document.createElement('a');
        card.href = `tel:${c.number}`;
        card.className = 'contact-card';
        card.innerHTML = `
          <div class="contact-icon">${icons[c.icon] || '📞'}</div>
          <div class="contact-name">${c.name}</div>
          <div class="contact-num">${c.number}</div>`;
        grid.appendChild(card);
      });

      // Also populate SOS preview
      const preview = document.getElementById('sosContactsPreview');
      preview.textContent = `Notifying: ${data.contacts.slice(0, 3).map(c => c.name).join(', ')}`;

    } catch (e) { console.error(e); }
  },

  // ===== SOS =====
  initSOS() {
    document.getElementById('sosTrigger').addEventListener('click', () => {
      this.openSOS();
    });

    document.getElementById('sosCancel').addEventListener('click', () => {
      this.closeSOS();
    });

    document.getElementById('sosSend').addEventListener('click', () => {
      this.sendSOS();
    });

    document.querySelector('.sos-backdrop').addEventListener('click', () => {
      this.closeSOS();
    });
  },

  openSOS() {
    const modal = document.getElementById('sosModal');
    modal.classList.remove('hidden');
    document.getElementById('sosSent').classList.add('hidden');

    // Get location
    if (this.userLocation) {
      document.getElementById('sosLocationText').textContent =
        `${this.userLocation.lat.toFixed(5)}, ${this.userLocation.lng.toFixed(5)}`;
    } else {
      this.getUserLocation(false);
    }

    // Countdown
    let count = 5;
    const countEl = document.getElementById('sosCount');
    countEl.textContent = count;

    this.sosCountdown = setInterval(() => {
      count--;
      countEl.textContent = count;
      if (count <= 0) {
        clearInterval(this.sosCountdown);
        this.sendSOS();
      }
    }, 1000);
  },

  closeSOS() {
    document.getElementById('sosModal').classList.add('hidden');
    if (this.sosCountdown) {
      clearInterval(this.sosCountdown);
      this.sosCountdown = null;
    }
    document.getElementById('sosCount').textContent = '5';
  },

  async sendSOS() {
    if (this.sosCountdown) { clearInterval(this.sosCountdown); this.sosCountdown = null; }
    const sendBtn = document.getElementById('sosSend');
    sendBtn.disabled = true;

    const loc = this.userLocation || { lat: 28.6139, lng: 77.2090 };
    const message = document.getElementById('sosMessage').value || 'Emergency! Need help!';

    try {
      const res = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: loc.lat, lng: loc.lng, message })
      });
      const data = await res.json();

      if (data.success) {
        document.getElementById('sosSent').classList.remove('hidden');
        document.getElementById('sosSentId').textContent = `Alert ID: ${data.alert_id}`;

        // Add SOS marker on map
        L.circleMarker([loc.lat, loc.lng], {
          radius: 20,
          color: '#ff3355',
          fillColor: '#ff3355',
          fillOpacity: 0.3,
          weight: 3,
        }).addTo(this.map).bindPopup('🆘 SOS Sent from here!');

        setTimeout(() => this.closeSOS(), 4000);
      }
    } catch (e) {
      this.showToast('❌ SOS failed. Call 100 directly.');
    }

    sendBtn.disabled = false;
  },

  // ===== TOAST =====
  showToast(msg, duration = 3000) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), duration);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
