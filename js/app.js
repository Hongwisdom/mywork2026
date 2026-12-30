import { config } from "./config.js";
import { loadDefaultData } from "./excel-loader.js";

const elements = {
  dataStatus: document.querySelector("#data-status"),
  mapStatus: document.querySelector("#map-status"),
  mapPlaceholder: document.querySelector("#map-placeholder"),
  map: document.querySelector("#map"),
  form: document.querySelector("#search-form"),
  id: document.querySelector("#search-id"),
  district: document.querySelector("#filter-district"),
  village: document.querySelector("#filter-village"),
  group: document.querySelector("#filter-group"),
  message: document.querySelector("#search-message"),
  results: document.querySelector("#results-list"),
  resultCount: document.querySelector("#result-count"),
  clearSearch: document.querySelector("#clear-search"),
  filterToggle: document.querySelector("#filter-toggle"),
  filterPanel: document.querySelector("#filter-panel"),
  zoomIn: document.querySelector("#zoom-in"),
  zoomOut: document.querySelector("#zoom-out"),
  fitAll: document.querySelector("#fit-all"),
  street: document.querySelector("#street-view"),
  streetStatus: document.querySelector("#street-status")
};

const markerColors = [
  "#2864df", "#e05d50", "#159a76", "#8a58d1", "#d18b12",
  "#1388a8", "#ce4a8b", "#597d32", "#7754a5", "#bf6236",
  "#3279a9", "#a44040", "#6a7fce", "#b27a18", "#33836c",
  "#9c4e7a", "#5470a0", "#b25128", "#568241", "#7d5bb5"
];
const markerSymbols = ["●", "◆", "▲", "■", "✚", "★", "⬟", "✦"];
const districtColors = ["#3567c8", "#b64040", "#15765e", "#6f4aab", "#9c5700", "#126b83"];
let records = [];
let searchMatches = [];
let associationStyles = new Map();
let map;
let infoWindow;
let markers = [];
let selectedId = "";
let mapsReady = false;
let streetView;
let streetViewService;
const selectedFilters = {
  district: new Set(),
  village: new Set(),
  group: new Set()
};

function setDataStatus(message, isError = false) {
  elements.dataStatus.textContent = message;
  elements.dataStatus.style.color = isError ? "#c64545" : "";
}

function styleForAssociation(name) {
  return associationStyles.get(name) ?? { color: "#718096", symbol: "●" };
}

function colorForDistrict(name) {
  const districts = [...new Set(records.map((record) => record.district).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-Hant"));
  const index = districts.indexOf(name);
  return districtColors[(index < 0 ? 0 : index) % districtColors.length];
}

function buildAssociationStyles(data) {
  const names = [...new Set(data.map((record) => record.associationName).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "zh-Hant"));
  associationStyles = new Map(names.map((name, index) => [
    name,
    {
      color: markerColors[index % markerColors.length],
      symbol: markerSymbols[index % markerSymbols.length]
    }
  ]));
}

function filteredRecords() {
  return searchMatches;
}

function updateMapMarkers(data) {
  if (!mapsReady) return;
  const visibleIds = new Set(data.map((record) => record.id));
  for (const entry of markers) {
    entry.marker.map = visibleIds.has(entry.record.id) ? map : null;
  }
  elements.mapStatus.textContent = `${data.filter((record) => record.latitude !== null && record.longitude !== null).length} 個地點`;
  if (data.length) fitRecords(data);
}

function createInfoContent(record) {
  const container = document.createElement("div");
  container.className = "info-window";
  const heading = document.createElement("h3");
  heading.textContent = record.associationName || "地點資訊";
  container.append(heading);
  const rows = [
    ["自編號", record.id],
    ["協會編號", record.associationId],
    ["協會名稱", record.associationName],
    ["地址", record.address]
  ];
  for (const [label, value] of rows) {
    const row = document.createElement("div");
    row.className = "info-row";
    const labelElement = document.createElement("span");
    labelElement.className = "info-label";
    labelElement.textContent = label;
    const valueElement = document.createElement("span");
    valueElement.className = "info-value";
    valueElement.textContent = value || "未提供";
    row.append(labelElement, valueElement);
    container.append(row);
  }
  const navigation = document.createElement("a");
  navigation.className = "nav-link";
  navigation.href = `https://www.google.com/maps/dir/?api=1&destination=${record.latitude},${record.longitude}`;
  navigation.target = "_blank";
  navigation.rel = "noopener noreferrer";
  navigation.textContent = "使用 Google Maps 導航 ↗";
  container.append(navigation);
  return container;
}

function openRecord(record) {
  selectedId = record.id;
  renderResults();
  if (!mapsReady || record.latitude === null || record.longitude === null) return;
  map.panTo({ lat: record.latitude, lng: record.longitude });
  map.setZoom(17);
  const marker = markers.find((entry) => entry.record === record)?.marker;
  if (marker) {
    infoWindow.setContent(createInfoContent(record));
    infoWindow.open({ map, anchor: marker });
  }
  showStreetView(record);
}

function fitRecords(data) {
  if (!mapsReady) return;
  const withCoordinates = data.filter((record) =>
    record.latitude !== null && record.longitude !== null
  );
  if (!withCoordinates.length) return;
  if (withCoordinates.length === 1) {
    map.setCenter({ lat: withCoordinates[0].latitude, lng: withCoordinates[0].longitude });
    map.setZoom(15);
    return;
  }
  const bounds = new google.maps.LatLngBounds();
  for (const record of withCoordinates) {
    bounds.extend({ lat: record.latitude, lng: record.longitude });
  }
  map.fitBounds(bounds, 48);
}

function showStreetView(record) {
  if (!mapsReady || !record || record.latitude === null || record.longitude === null) {
    elements.streetStatus.textContent = "沒有可顯示的座標";
    return;
  }
  if (!streetView) {
    streetView = new google.maps.StreetViewPanorama(elements.street, {
      position: { lat: record.latitude, lng: record.longitude },
      pov: { heading: 0, pitch: 0 },
      zoom: 1,
      addressControl: false,
      fullscreenControl: true
    });
  }
  elements.streetStatus.textContent = "正在尋找街景…";
  streetViewService.getPanorama({
    location: { lat: record.latitude, lng: record.longitude },
    radius: 100
  }, (data, status) => {
    if (status === google.maps.StreetViewStatus.OK && data?.location?.latLng) {
      streetView.setPosition(data.location.latLng);
      streetView.setVisible(true);
      elements.streetStatus.textContent = "街景已載入";
    } else {
      streetView.setVisible(false);
      elements.streetStatus.textContent = "此位置附近沒有街景";
    }
  });
}

function markerElement(record) {
  const style = styleForAssociation(record.associationName);
  const pin = document.createElement("div");
  pin.className = "custom-marker";
  pin.textContent = style.symbol;
  pin.title = record.associationName;
  pin.style.cssText = `width:28px;height:28px;display:grid;place-items:center;border:2px solid #fff;border-radius:10px 10px 10px 3px;transform:rotate(-45deg);background:${style.color};color:#fff;font-size:13px;font-weight:700;box-shadow:0 2px 6px #1c2d453d;`;
  pin.style.lineHeight = "1";
  const glyph = document.createElement("span");
  glyph.textContent = style.symbol;
  glyph.style.transform = "rotate(45deg)";
  pin.replaceChildren(glyph);
  return pin;
}

function createMarkers() {
  if (!mapsReady) return;
  for (const entry of markers) entry.marker.map = null;
  markers = [];
  for (const record of records) {
    if (record.latitude === null || record.longitude === null) continue;
    const marker = new google.maps.marker.AdvancedMarkerElement({
      map,
      position: { lat: record.latitude, lng: record.longitude },
      title: `${record.id} · ${record.associationName}`,
      content: markerElement(record),
      gmpClickable: true
    });
    marker.addEventListener("gmp-click", () => {
      infoWindow.setContent(createInfoContent(record));
      infoWindow.open({ map, anchor: marker });
      selectedId = record.id;
      renderResults();
      showStreetView(record);
    });
    markers.push({ marker, record });
  }
  updateMapMarkers(filteredRecords());
}

function renderResults() {
  const data = filteredRecords();
  elements.results.replaceChildren();
  elements.resultCount.textContent = data.length.toLocaleString();
  if (!data.length) {
    const empty = document.createElement("div");
    empty.className = "no-results";
    empty.textContent = records.length ? "沒有符合條件的資料，請調整搜尋條件。" : "尚無可顯示的資料。";
    elements.results.append(empty);
  } else {
    for (const record of data) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = `result-item${record.id === selectedId ? " selected" : ""}`;
      const top = document.createElement("div");
      top.className = "result-topline";
      const number = document.createElement("span");
      number.className = "result-number";
      number.textContent = `編號 ${record.id || "未提供"}`;
      const orgId = document.createElement("span");
      orgId.className = "result-org-id";
      orgId.textContent = `新編號 ${record.associationId || "未提供"}`;
      top.append(number, orgId);
      const name = document.createElement("div");
      name.className = "result-name";
      name.textContent = record.associationName || "未提供團體";
      const details = document.createElement("p");
      details.className = "result-details";
      details.textContent = [
        record.district ? `行政區：${record.district}` : "",
        record.village ? `里別：${record.village}` : ""
      ].filter(Boolean).join("　");
      const address = document.createElement("p");
      address.className = "result-address";
      address.textContent = record.address || "未提供地址";
      const note = document.createElement("p");
      note.className = "result-address";
      note.textContent = record.addressNote ? `位置備註：${record.addressNote}` : "";
      item.append(top, name, details, address);
      if (record.addressNote) item.append(note);
      item.addEventListener("click", () => openRecord(record));
      elements.results.append(item);
    }
  }
  updateMapMarkers(data);
}

function applySearch() {
  const query = elements.id.value.trim().toLocaleLowerCase();
  const isNumeric = /^\d+$/.test(query);
  searchMatches = records.filter((record) =>
    (!query ||
      (isNumeric
        ? record.id.toLocaleLowerCase().includes(query) || record.associationId.toLocaleLowerCase().includes(query)
        : record.address.toLocaleLowerCase().includes(query))) &&
    (!selectedFilters.district.size || selectedFilters.district.has(record.district)) &&
    (!selectedFilters.village.size || selectedFilters.village.has(record.village)) &&
    (!selectedFilters.group.size || selectedFilters.group.has(record.associationName))
  );
  selectedId = "";
  const count = searchMatches.length;
  elements.message.classList.toggle("error", count === 0);
  elements.message.textContent = count
    ? `找到 ${count} 筆符合資料${searchMatches.some((record) => record.latitude === null || record.longitude === null) ? "（包含無有效座標資料）" : ""}。`
    : "沒有符合搜尋條件的資料，請確認輸入內容或清除部分條件。";
  renderResults();
}

function populateFilters() {
  const definitions = [
    ["district", elements.district, "district"],
    ["village", elements.village, "village"],
    ["group", elements.group, "associationName"]
  ];
  for (const [key, container, field] of definitions) {
    const available = records.filter((record) =>
      (!selectedFilters.district.size || key === "district" || selectedFilters.district.has(record.district)) &&
      (!selectedFilters.village.size || key === "village" || selectedFilters.village.has(record.village)) &&
      (!selectedFilters.group.size || key === "group" || selectedFilters.group.has(record.associationName))
    );
    const values = [...new Set(available.map((record) => record[field]).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "zh-Hant"));
    container.replaceChildren();
    for (const value of values) {
      const count = available.filter((record) => record[field] === value).length;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `filter-button${selectedFilters[key].has(value) ? " active" : ""}`;
      button.setAttribute("aria-pressed", String(selectedFilters[key].has(value)));
      if (key === "group") {
        const style = styleForAssociation(value);
        button.classList.add("filter-group-button");
        button.style.setProperty("--group-color", style.color);
        const symbol = document.createElement("span");
        symbol.className = "filter-group-symbol";
        symbol.setAttribute("aria-hidden", "true");
        symbol.textContent = style.symbol;
        const label = document.createElement("span");
        label.className = "filter-group-label";
        label.textContent = `${value} (${count})`;
        button.append(symbol, label);
      } else {
        const district = key === "district"
          ? value
          : records.find((record) => record.village === value &&
              (!selectedFilters.district.size || selectedFilters.district.has(record.district)))?.district;
        button.classList.add("filter-location-button");
        button.style.setProperty("--location-color", colorForDistrict(district));
        button.textContent = `${value} (${count})`;
      }
      button.addEventListener("click", () => {
        if (selectedFilters[key].has(value)) selectedFilters[key].delete(value);
        else selectedFilters[key].add(value);
        populateFilters();
        applySearch();
      });
      container.append(button);
    }
  }
}

async function loadMaps() {
  if (!config.googleMapsApiKey.trim()) {
    elements.mapStatus.textContent = "未設定 API 金鑰";
    return;
  }
  try {
    const script = document.createElement("script");
    script.async = true;
    await new Promise((resolve, reject) => {
      const callbackName = "__associationMapsReady";
      const timeout = window.setTimeout(() => {
        delete window[callbackName];
        reject(new Error("Google Maps API 未完成初始化，請確認 API 金鑰、Maps JavaScript API 啟用狀態及網域限制。"));
      }, 20000);
      window[callbackName] = () => {
        window.clearTimeout(timeout);
        delete window[callbackName];
        resolve();
      };
      script.onerror = () => {
        window.clearTimeout(timeout);
        delete window[callbackName];
        reject(new Error("Google Maps JavaScript API 載入失敗，請檢查網路連線及 API 金鑰設定。"));
      };
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(config.googleMapsApiKey)}&v=weekly&libraries=marker&loading=async&callback=${callbackName}`;
      document.head.append(script);
    });
    const [{ Map, InfoWindow }, markerLibrary] = await Promise.all([
      google.maps.importLibrary("maps"),
      google.maps.importLibrary("marker")
    ]);
    if (!markerLibrary.AdvancedMarkerElement) throw new Error("目前 Google Maps API 不支援 AdvancedMarkerElement。");
    const allWithCoordinates = records.filter((record) => record.latitude !== null && record.longitude !== null);
    const first = allWithCoordinates[0];
    map = new Map(elements.map, {
      center: first ? { lat: first.latitude, lng: first.longitude } : { lat: 25.04, lng: 121.56 },
      zoom: 12,
      mapId: config.googleMapsMapId || "DEMO_MAP_ID",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });
    infoWindow = new InfoWindow();
    streetViewService = new google.maps.StreetViewService();
    mapsReady = true;
    elements.mapPlaceholder.hidden = true;
    elements.mapStatus.textContent = "地圖已載入";
    elements.zoomIn.disabled = false;
    elements.zoomOut.disabled = false;
    elements.fitAll.disabled = false;
    createMarkers();
    fitRecords(allWithCoordinates);
    const firstVisible = filteredRecords().find((record) =>
      record.latitude !== null && record.longitude !== null
    );
    if (firstVisible) showStreetView(firstVisible);
  } catch (error) {
    elements.mapStatus.textContent = "地圖載入失敗";
    elements.mapPlaceholder.hidden = false;
    elements.mapPlaceholder.querySelector("h2").textContent = "Google 地圖載入失敗";
    elements.mapPlaceholder.querySelector("p").textContent = error.message;
    console.error(error);
  }
}

function hydrateLocationFields() {
  const districtRoads = {
    "松山區": ["松山路", "東新街", "南京東", "八德路", "民生東", "民權東", "延壽街", "健康路"],
    "信義區": ["永吉路", "基隆路", "松仁路", "松壽路", "松德路", "松高路", "莊敬路"],
    "中山區": ["中山北", "長安東", "南京東", "民權東", "民生東"],
    "大安區": ["大安", "敦化南", "敦化北", "復興南", "復興北", "和平東", "信義路"],
    "內湖區": ["內湖", "成功路", "瑞光路", "港墘", "金湖路"],
    "南港區": ["南港", "研究院路", "經貿", "三重路", "忠孝東"]
  };
  for (const record of records) {
    if (!record.district) {
      const districtMatch = record.address.match(/([^市]{1,3}區)/);
      if (districtMatch) record.district = districtMatch[1];
      if (!record.district) {
        for (const [district, roads] of Object.entries(districtRoads)) {
          if (roads.some((road) => record.address.includes(road))) {
            record.district = district;
            break;
          }
        }
      }
    }
  }
}

async function initialize() {
  elements.zoomIn.disabled = true;
  elements.zoomOut.disabled = true;
  elements.fitAll.disabled = true;
  try {
    records = await loadDefaultData();
    hydrateLocationFields();
    buildAssociationStyles(records);
    populateFilters();
    searchMatches = records;
    renderResults();
    setDataStatus(`已載入 ${records.length} 筆資料`);
    await loadMaps();
  } catch (error) {
    setDataStatus(error.message, true);
    elements.message.textContent = error.message;
    elements.message.classList.add("error");
    console.error(error);
  }
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  applySearch();
});
elements.clearSearch.addEventListener("click", () => {
  elements.form.reset();
  selectedFilters.district.clear();
  selectedFilters.village.clear();
  selectedFilters.group.clear();
  selectedId = "";
  searchMatches = records;
  populateFilters();
  elements.message.textContent = "";
  elements.message.classList.remove("error");
  renderResults();
});
elements.filterToggle.addEventListener("click", () => {
  const expanded = elements.filterToggle.getAttribute("aria-expanded") === "true";
  elements.filterToggle.setAttribute("aria-expanded", String(!expanded));
  elements.filterPanel.hidden = expanded;
});
elements.zoomIn.addEventListener("click", () => {
  if (mapsReady) map.setZoom((map.getZoom() ?? 12) + 1);
});
elements.zoomOut.addEventListener("click", () => {
  if (mapsReady) map.setZoom((map.getZoom() ?? 12) - 1);
});
elements.fitAll.addEventListener("click", () => fitRecords(filteredRecords()));

initialize();
