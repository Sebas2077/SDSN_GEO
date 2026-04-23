// ═══════════════════════════════════════════════════
//  GEOPORTAL BOLIVIA — script.js
//  Capas: areas_p_bolivia_2025 | limites_muni_bolivia_2025
//  Fuente: Supabase REST API (PostgREST + GeoJSON)
// ═══════════════════════════════════════════════════

// ── SUPABASE CONFIG ────────────────────────────────
const SUPABASE_URL = 'https://rylzphuqizubhsnassjg.supabase.co/rest/v1';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5bHpwaHVxaXp1YmhzbmFzc2pnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5MDQ4ODcsImV4cCI6MjA5MjQ4MDg4N30.W0LgViqwGDytG3HGoCd5hG-qA0edSnQLuFGXonXpXmE';

const HEADERS = {
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`,
    'Accept': 'application/geo+json'   // PostgREST GeoJSON mode
};

// ── LAYER DEFINITIONS ──────────────────────────────
const LAYER_CONFIG = [
    {
        id: 'limites',
        label: 'Límites Municipales',
        sublabel: 'Bolivia 2025',
        table: 'limites_muni_bolivia_2025',
        color: '#0f3460',
        fillColor: '#0f3460',
        fillOpacity: 0.08,
        weight: 1.5,
        defaultOn: true,
        popupFields: [
            { key: 'municipio',  label: 'Municipio' },
            { key: 'provincia',  label: 'Provincia' },
            { key: 'depart',     label: 'Departamento' },
            { key: 'capital',    label: 'Capital' },
            { key: 'pob_2024',   label: 'Población 2024', format: 'number' },
            { key: 'pob_2012',   label: 'Población 2012', format: 'number' },
            { key: 'dens_2024',  label: 'Densidad 2024 (hab/km²)', format: 'decimal' },
            { key: 'sup_km2',    label: 'Superficie (km²)', format: 'decimal' },
        ]
    },
    {
        id: 'areas',
        label: 'Áreas Protegidas',
        sublabel: 'Bolivia 2025',
        table: 'areas_p_bolivia_2025',
        color: '#e94560',
        fillColor: '#e94560',
        fillOpacity: 0.18,
        weight: 1.5,
        defaultOn: true,
        popupFields: [
            { key: 'nombre',     label: 'Nombre' },
            { key: 'categoria',  label: 'Categoría' },
            { key: 'nivel',      label: 'Nivel' },
            { key: 'base_legal', label: 'Base Legal' },
            { key: 'creacion',   label: 'Año Creación' },
            { key: 'sup_ha',     label: 'Superficie (ha)', format: 'decimal' },
            { key: 'cod_sdsn',   label: 'Código SDSN' },
        ]
    }
];

// ── BASEMAP DEFINITIONS ────────────────────────────
const BASEMAPS = [
    {
        id: 'osm',
        label: 'OpenStreetMap',
        icon: 'fa-map',
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
        maxZoom: 19
    },
    {
        id: 'satellite',
        label: 'Satélite',
        icon: 'fa-satellite',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: '© Esri',
        maxZoom: 19
    },
    {
        id: 'topo',
        label: 'Topográfico',
        icon: 'fa-mountain',
        url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        attribution: '© OpenTopoMap',
        maxZoom: 17
    },
    {
        id: 'dark',
        label: 'Oscuro',
        icon: 'fa-moon',
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        attribution: '© CartoDB',
        maxZoom: 19
    }
];

// ── STATE ──────────────────────────────────────────
let map;
let currentBasemap = null;
let leafletLayers = {};   // id → L.geoJSON layer
let layerData = {};       // id → raw GeoJSON

// ── INIT MAP ───────────────────────────────────────
function initMap() {
    map = L.map('map', {
        center: [-16.5, -64.5],
        zoom: 6,
        zoomControl: true
    });

    map.zoomControl.setPosition('topright');

    // Click on map background closes info panel
    map.on('click', () => closeInfoPanel());
}

// ── BASEMAPS UI ────────────────────────────────────
function initBasemaps() {
    const container = document.getElementById('basemaps');
    BASEMAPS.forEach(bm => {
        const btn = document.createElement('button');
        btn.className = 'basemap-btn' + (bm.id === 'osm' ? ' active' : '');
        btn.innerHTML = `<i class="fas ${bm.icon}"></i><span>${bm.label}</span>`;
        btn.addEventListener('click', () => switchBasemap(bm, btn));
        container.appendChild(btn);
    });

    // Load default
    switchBasemap(BASEMAPS[0], container.querySelector('.basemap-btn'));
}

function switchBasemap(bm, btn) {
    if (currentBasemap) map.removeLayer(currentBasemap);

    currentBasemap = L.tileLayer(bm.url, {
        attribution: bm.attribution,
        maxZoom: bm.maxZoom
    }).addTo(map);

    document.querySelectorAll('.basemap-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// ── LAYERS UI ──────────────────────────────────────
function initLayers() {
    const container = document.getElementById('layers');

    LAYER_CONFIG.forEach(cfg => {
        const item = document.createElement('div');
        item.className = 'layer-item';

        item.innerHTML = `
            <div class="layer-left">
                <div class="layer-dot" style="background:${cfg.fillColor}; border: 2px solid ${cfg.color};"></div>
                <div class="layer-info">
                    <span class="layer-label">${cfg.label}</span>
                    <span class="layer-sublabel">${cfg.sublabel}</span>
                </div>
            </div>
            <label class="layer-switch">
                <input type="checkbox" id="toggle-${cfg.id}" ${cfg.defaultOn ? 'checked' : ''}>
                <span class="layer-slider"></span>
            </label>
        `;

        container.appendChild(item);

        const checkbox = item.querySelector(`#toggle-${cfg.id}`);
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                showLayer(cfg);
            } else {
                hideLayer(cfg.id);
            }
        });

        // Load if default on
        if (cfg.defaultOn) showLayer(cfg);
    });

    buildLegend();
}

// ── FETCH & RENDER LAYER ───────────────────────────
async function showLayer(cfg) {
    // If already loaded, just re-add to map
    if (leafletLayers[cfg.id]) {
        leafletLayers[cfg.id].addTo(map);
        return;
    }

    setLayerStatus(`Cargando ${cfg.label}...`, 'loading');

    try {
        // PostgREST returns GeoJSON when Accept: application/geo+json
        const res = await fetch(`${SUPABASE_URL}/${cfg.table}?select=*`, {
            headers: HEADERS
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const geojson = await res.json();

        if (!geojson || (!geojson.features && !Array.isArray(geojson))) {
            throw new Error('Respuesta no es GeoJSON válido');
        }

        layerData[cfg.id] = geojson;

        const layer = L.geoJSON(geojson, {
            style: () => ({
                color: cfg.color,
                fillColor: cfg.fillColor,
                fillOpacity: cfg.fillOpacity,
                weight: cfg.weight,
                opacity: 0.85
            }),
            onEachFeature: (feature, leafletLayer) => {
                leafletLayer.on('click', (e) => {
                    L.DomEvent.stopPropagation(e);
                    showInfoPanel(feature.properties, cfg);
                });
                leafletLayer.on('mouseover', function () {
                    this.setStyle({ fillOpacity: cfg.fillOpacity + 0.15, weight: cfg.weight + 1 });
                });
                leafletLayer.on('mouseout', function () {
                    layer.resetStyle(this);
                });
            }
        }).addTo(map);

        leafletLayers[cfg.id] = layer;

        const count = geojson.features ? geojson.features.length : (Array.isArray(geojson) ? geojson.length : '?');
        setLayerStatus(`✓ ${cfg.label}: ${count} registros`, 'success');

        // Clear status after 3s
        setTimeout(() => setLayerStatus('', ''), 3000);

    } catch (err) {
        console.error(`Error cargando ${cfg.table}:`, err);
        setLayerStatus(`Error al cargar ${cfg.label}: ${err.message}`, 'error');
    }
}

function hideLayer(id) {
    if (leafletLayers[id]) {
        map.removeLayer(leafletLayers[id]);
    }
}

function setLayerStatus(msg, type) {
    const el = document.getElementById('layer-status');
    el.textContent = msg;
    el.className = 'layer-status' + (type ? ' ' + type : '');
}

// ── LEGEND ─────────────────────────────────────────
function buildLegend() {
    const panel = document.getElementById('legend-panel');
    const content = document.getElementById('legend-content');
    panel.style.display = '';

    content.innerHTML = LAYER_CONFIG.map(cfg => `
        <div class="legend-item">
            <div class="legend-swatch" style="background:${cfg.fillColor}; border-color:${cfg.color}; opacity:0.75;"></div>
            <span>${cfg.label}</span>
        </div>
    `).join('');
}

// ── INFO PANEL ─────────────────────────────────────
function showInfoPanel(props, cfg) {
    document.getElementById('info-title').textContent = cfg.label;

    const body = document.getElementById('info-body');
    body.innerHTML = '';

    cfg.popupFields.forEach(field => {
        const val = props[field.key];
        if (val === null || val === undefined || val === '') return;

        let displayVal = val;
        if (field.format === 'number') {
            displayVal = Number(val).toLocaleString('es-BO');
        } else if (field.format === 'decimal') {
            displayVal = Number(val).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        const row = document.createElement('div');
        row.className = 'info-row';
        row.innerHTML = `<span class="info-key">${field.label}</span><span class="info-val">${displayVal}</span>`;
        body.appendChild(row);
    });

    document.getElementById('info-panel').classList.remove('hidden');
}

function closeInfoPanel() {
    document.getElementById('info-panel').classList.add('hidden');
}

document.getElementById('info-close').addEventListener('click', closeInfoPanel);

// ── BOOT ───────────────────────────────────────────
initMap();
initBasemaps();
initLayers();
