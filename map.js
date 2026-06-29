// map.js — Leaflet map integration with satellite tiles and heatmap
const CH = window.CH || {};
window.CH = CH;

CH.MAP = (() => {
  let map = null;
  let markersLayer = null;
  let heatLayer = null;
  let currentTile = 'street';
  let reportPickMode = false;
  let reportPickCallback = null;
  let reportMarker = null;
  const tileLayers = {};

  const TILE_URLS = {
    satellite: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, USGS, AeroGRID, IGN',
      maxZoom: 19
    },
    street: {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }
  };

  function createMarkerIcon(category, status) {
    const cat = CH.DATA.CATEGORIES.find(c => c.id === category) || CH.DATA.CATEGORIES[CH.DATA.CATEGORIES.length - 1];
    const color = status === 'resolved' ? '#10b981' : cat.mapColor;
    const pulse = status === 'open' || status === 'verified' ? 'pulse-marker' : '';
    return L.divIcon({
      html: `<div class="map-pin ${pulse}" style="background:${color};border:3px solid rgba(255,255,255,0.8);width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 20px ${color}88;">
               <span style="transform:rotate(45deg);font-size:14px;">${cat.icon}</span>
             </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -34],
      className: ''
    });
  }

  function initMap(containerId, lat, lng) {
    if (map) { map.remove(); map = null; }

    map = L.map(containerId, {
      center: [lat || 12.9716, lng || 77.5946],
      zoom: 13,
      zoomControl: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Add tile layers
    tileLayers.street = L.tileLayer(TILE_URLS.street.url, {
      attribution: TILE_URLS.street.attribution,
      maxZoom: TILE_URLS.street.maxZoom
    });
    tileLayers.satellite = L.tileLayer(TILE_URLS.satellite.url, {
      attribution: TILE_URLS.satellite.attribution,
      maxZoom: TILE_URLS.satellite.maxZoom
    });

    tileLayers[currentTile].addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    return map;
  }

  function toggleTile() {
    if (!map) return;
    const next = currentTile === 'street' ? 'satellite' : 'street';
    tileLayers[currentTile].remove();
    tileLayers[next].addTo(map);
    currentTile = next;
    return currentTile;
  }

  function toggleHeatmap() {
    if (!map) return;
    if (heatLayer) {
      heatLayer.remove();
      heatLayer = null;
      return false;
    }
    const issues = CH.DATA.getIssues();
    const points = issues.map(i => {
      const sev = CH.DATA.SEVERITIES.find(s => s.id === i.severity) || { score: 2 };
      return [i.location.lat, i.location.lng, sev.score / 4];
    });
    if (typeof L.heatLayer === 'function') {
      heatLayer = L.heatLayer(points, {
        radius: 35, blur: 25, maxZoom: 15,
        gradient: { 0.2: '#06b6d4', 0.5: '#a78bfa', 0.8: '#f59e0b', 1: '#ef4444' }
      }).addTo(map);
    }
    return true;
  }

  function renderMarkers(filters) {
    if (!map || !markersLayer) return;
    markersLayer.clearLayers();
    let issues = CH.DATA.getIssues();

    if (filters) {
      if (filters.category && filters.category !== 'all') issues = issues.filter(i => i.category === filters.category);
      if (filters.status   && filters.status   !== 'all') issues = issues.filter(i => i.status   === filters.status);
      if (filters.severity && filters.severity !== 'all') issues = issues.filter(i => i.severity === filters.severity);
    }

    issues.forEach(issue => {
      const marker = L.marker([issue.location.lat, issue.location.lng], {
        icon: createMarkerIcon(issue.category, issue.status)
      });

      const cat    = CH.DATA.CATEGORIES.find(c => c.id === issue.category);
      const status = CH.DATA.STATUSES.find(s => s.id === issue.status);
      const sev    = CH.DATA.SEVERITIES.find(s => s.id === issue.severity);
      const satBadge = issue.satelliteStatus === 'resolved_confirmed'
        ? '<span class="popup-sat-badge resolved">🛰️ Satellite Resolved</span>'
        : issue.satelliteStatus === 'confirmed'
        ? `<span class="popup-sat-badge verified">🛰️ Satellite Verified ${issue.satelliteConfidence}%</span>`
        : issue.satelliteStatus === 'scanning'
        ? '<span class="popup-sat-badge scanning">🛰️ Scanning...</span>'
        : '';

      marker.bindPopup(`
        <div class="map-popup">
          <div class="popup-header">
            <span class="popup-cat-icon">${cat?.icon || '📌'}</span>
            <div>
              <div class="popup-title">${issue.title}</div>
              <div class="popup-address">📍 ${issue.location.address}</div>
            </div>
          </div>
          <div class="popup-badges">
            <span class="popup-badge" style="background:${sev?.color}22;color:${sev?.color};border:1px solid ${sev?.color}44">${sev?.label || 'Medium'}</span>
            <span class="popup-badge" style="background:${status?.color}22;color:${status?.color};border:1px solid ${status?.color}44">${status?.label || 'Open'}</span>
          </div>
          ${satBadge}
          <div class="popup-meta">👍 ${issue.votes} votes &nbsp;·&nbsp; 💬 ${(issue.comments||[]).length} comments</div>
          <button class="popup-btn" onclick="CH.APP.openIssue('${issue.id}')">View Details →</button>
        </div>
      `, { maxWidth: 280, className: 'custom-popup' });

      markersLayer.addLayer(marker);
    });
  }

  function enableReportPick(callback) {
    if (!map) return;
    reportPickMode = true;
    reportPickCallback = callback;
    map.getContainer().style.cursor = 'crosshair';
    CH.UI.showToast('📍 Click on the map to drop a pin at the issue location', 'info');

    map.once('click', async (e) => {
      if (!reportPickMode) return;
      const { lat, lng } = e.latlng;
      if (reportMarker) { map.removeLayer(reportMarker); }
      reportMarker = L.marker([lat, lng], {
        icon: L.divIcon({
          html: '<div class="report-drop-pin">📍</div>',
          iconSize: [40, 40], iconAnchor: [20, 40], className: ''
        })
      }).addTo(map);

      // Reverse geocode using Nominatim
      let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
        const data = await res.json();
        address = data.display_name?.split(',').slice(0, 3).join(', ') || address;
      } catch (_) {}

      reportPickMode = false;
      map.getContainer().style.cursor = '';
      if (reportPickCallback) reportPickCallback({ lat, lng, address });
    });
  }

  function cancelReportPick() {
    reportPickMode = false;
    map.getContainer().style.cursor = '';
    if (reportMarker) { map.removeLayer(reportMarker); reportMarker = null; }
  }

  function flyTo(lat, lng, zoom) {
    if (map) map.flyTo([lat, lng], zoom || 15, { duration: 1.2 });
  }

  function getMap() { return map; }

  return { initMap, toggleTile, toggleHeatmap, renderMarkers, enableReportPick, cancelReportPick, flyTo, getMap };
})();
