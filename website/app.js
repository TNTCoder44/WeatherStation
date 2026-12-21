(() => {
  const cfg = window.APP_CONFIG;
  const errorEl = document.getElementById("error");

  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const themeLabel = document.getElementById("theme-label");
  const themeStorageKey = "weatherstation-theme";
  const moonElement = document.getElementById("forecast-moon");
  const moonIcon = document.getElementById("forecast-moon-icon");
  const moonText = document.getElementById("forecast-moon-text");
  let themeTransitionTimeout;
  const updateMoonPhase = () => {
    const synodicMonth = 29.53058867;
    const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
    const age = ((Date.now() - knownNewMoon) / 86400000 +
      synodicMonth) % synodicMonth;
    const fraction = age / synodicMonth;
    const illumination = Math.round(
      (1 - Math.cos(2 * Math.PI * fraction)) * 50
    );

    let name;
    let icon;
    if (age < 1.84566) {
      name = "Neumond";
      icon = "🌑";
    } else if (age < 5.53699) {
      name = "Zunehmende Sichel";
      icon = "🌒";
    } else if (age < 9.22831) {
      name = "Erstes Viertel";
      icon = "🌓";
    } else if (age < 12.91963) {
      name = "Zunehmender Mond";
      icon = "🌔";
    } else if (age < 16.61096) {
      name = "Vollmond";
      icon = "🌕";
    } else if (age < 20.30228) {
      name = "Abnehmender Mond";
      icon = "🌖";
    } else if (age < 23.99361) {
      name = "Letztes Viertel";
      icon = "🌗";
    } else if (age < 27.68493) {
      name = "Abnehmende Sichel";
      icon = "🌘";
    } else {
      name = "Neumond";
      icon = "🌑";
    }

    moonIcon.textContent = icon;
    moonText.textContent = `Heute Nacht: ${name} · ca. ${illumination} % beleuchtet`;
  };
  const applyTheme = (theme) => {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    themeToggle.setAttribute("aria-checked", String(isDark));
    themeToggle.setAttribute("aria-label", isDark ? "Nachtmodus" : "Tagmodus");
    themeIcon.textContent = isDark ? "🌙" : "☀";
    themeLabel.textContent = isDark ? "Nacht" : "Tag";
    moonElement.hidden = !isDark;
    if (isDark) updateMoonPhase();
    document.querySelector('meta[name="theme-color"]').content = isDark ? "#111a19" : "#e9efe7";
  };
  const transitionTheme = (theme) => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyTheme(theme);
      return;
    }
    root.classList.add("theme-transitioning");
    applyTheme(theme);
    window.clearTimeout(themeTransitionTimeout);
    themeTransitionTimeout = window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 1050);
  };
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(themeStorageKey);
  } catch (error) {
    console.error("Die gespeicherte Designauswahl konnte nicht gelesen werden.", error);
  }
  applyTheme(savedTheme === "dark" ? "dark" : "light");
  setInterval(() => {
    if (document.documentElement.dataset.theme === "dark") updateMoonPhase();
  }, 30 * 60 * 1000);
  themeToggle.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    transitionTheme(theme);
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch (error) {
      console.error("Die Designauswahl konnte nicht gespeichert werden.", error);
    }
  });

  const viewButtons = Array.from(document.querySelectorAll("[data-view]"));
  const viewPanels = Array.from(document.querySelectorAll("[data-panel]"));
  const showView = (view) => {
    const activePanel = viewPanels.find((panel) => panel.dataset.panel === view);
    if (!activePanel) return;

    viewButtons.forEach((button) => {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("active", selected);
    });
    viewPanels.forEach((panel) => {
      if (panel !== activePanel) {
        panel.hidden = true;
        panel.classList.remove("is-entering");
      }
    });
    activePanel.hidden = false;
    activePanel.classList.remove("is-entering");
    void activePanel.offsetWidth;
    activePanel.classList.add("is-entering");
  };
  viewButtons.forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });
  showView("start");

  const forecastText = document.getElementById("forecast-comment");
  const forecastIcon = document.querySelector(".forecast-icon");
  const weatherVisualForCode = (code) => {
    if (code === 0) return { condition: "sunny", icon: "☀️" };
    if (code === 1 || code === 2) return { condition: "partly-cloudy", icon: "⛅" };
    if (code === 3) return { condition: "cloudy", icon: "☁️" };
    if (code === 45 || code === 48) return { condition: "fog", icon: "🌫️" };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
      return { condition: "rain", icon: "🌧️" };
    }
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
      return { condition: "snow", icon: "❄️" };
    }
    if (code >= 95) return { condition: "storm", icon: "⛈️" };
    return { condition: "cloudy", icon: "☁️" };
  };
  const forecastVisualForCodes = (codes) => {
    const relevantCodes = codes.slice(0, 6);
    if (relevantCodes.some((code) => code >= 95)) {
      return weatherVisualForCode(95);
    }
    if (relevantCodes.some((code) =>
      (code >= 71 && code <= 77) || (code >= 85 && code <= 86))) {
      return weatherVisualForCode(71);
    }
    if (relevantCodes.some((code) =>
      (code >= 51 && code <= 67) || (code >= 80 && code <= 82))) {
      return weatherVisualForCode(61);
    }
    if (relevantCodes.some((code) => code === 45 || code === 48)) {
      return weatherVisualForCode(45);
    }
    return weatherVisualForCode(relevantCodes[relevantCodes.length - 1] ?? 3);
  };
  const isRainCode = (code) => (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82);
  const describeForecast = (codes, probabilities) => {
    const currentCode = codes[0];
    const futureCodes = codes.slice(1, 6);
    const futureProbabilities = probabilities.slice(1, 6)
      .map((probability) => probability ?? 0);
    const rainExpected = futureCodes.some(isRainCode);
    const snowExpected = futureCodes.some((code) =>
      (code >= 71 && code <= 77) || (code >= 85 && code <= 86));
    const thunderExpected = futureCodes.some((code) => code >= 95);
    const highestPrecipitationProbability = Math.max(...futureProbabilities);
    const finalCode = futureCodes[futureCodes.length - 1];

    if (thunderExpected) return "In den nächsten Stunden sind Gewitter möglich.";
    if (snowExpected) return "In den nächsten Stunden sind Schneeschauer möglich.";
    if (isRainCode(currentCode) && !rainExpected) {
      return "Der Regen lässt in den nächsten Stunden nach.";
    }
    if (rainExpected) return "In den nächsten Stunden sind Regenschauer möglich.";
    if (highestPrecipitationProbability >= 50) {
      return "Ein Regenschauer ist in den nächsten Stunden möglich.";
    }
    if ((currentCode === 45 || currentCode === 48) && finalCode < 45) {
      return "Der Nebel löst sich in den nächsten Stunden auf.";
    }
    if (currentCode >= 2 && finalCode <= 1) {
      return "Die Wolken lockern in den nächsten Stunden auf.";
    }
    if (currentCode <= 1 && finalCode >= 2) {
      return "In den nächsten Stunden ziehen mehr Wolken auf.";
    }
    if (finalCode >= 3) {
      return "Es bleibt in den nächsten Stunden überwiegend bewölkt.";
    }
    if (finalCode === 2) return "Es ziehen zeitweise Wolken durch.";
    return "Es bleibt freundlich und überwiegend trocken.";
  };
  const refreshForecast = async () => {
    forecastText.textContent = "Wetterausblick wird geladen…";
    try {
      const response = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=47.04060&longitude=9.06800&hourly=weather_code,precipitation_probability&forecast_hours=6&timezone=Europe%2FZurich"
      );
      if (!response.ok) {
        throw new Error(`Open-Meteo antwortete mit HTTP ${response.status}`);
      }

      const forecast = await response.json();
      const codes = forecast.hourly && forecast.hourly.weather_code;
      const probabilities = forecast.hourly &&
        forecast.hourly.precipitation_probability;
      if (!Array.isArray(codes) || !Array.isArray(probabilities) ||
          codes.length < 2 || probabilities.length < 2 ||
          !codes.every((code) => Number.isInteger(code) && code >= 0 && code <= 99) ||
          !probabilities.every((value) => value === null ||
            (Number.isFinite(value) && value >= 0 && value <= 100))) {
        throw new Error("Die Wetter-API lieferte keine gültige Stundenprognose.");
      }

      forecastText.textContent = describeForecast(codes, probabilities);
      forecastIcon.textContent = forecastVisualForCodes(codes).icon;
    } catch (error) {
      forecastText.textContent = "Wettervorhersage derzeit nicht verfügbar.";
      console.error("Wettervorhersage konnte nicht geladen werden.", error);
    }
  };
  refreshForecast();
  setInterval(refreshForecast, 15 * 60 * 1000);

  const radarStatus = document.getElementById("radar-status");
  const radarTimeline = document.getElementById("radar-timeline");
  const radarTimeLabel = document.getElementById("radar-time-label");
  const radarPlayButton = document.getElementById("radar-play");
  const radarLayerToggle = document.getElementById("radar-layer-toggle");
  let radarMap = null;
  let radarLayer = null;
  let radarHost = "";
  let radarFrames = [];
  let radarLoaded = false;
  let radarLoading = false;
  let radarVisible = true;
  let radarPlaybackTimer = null;

  const stopRadarPlayback = () => {
    if (radarPlaybackTimer === null) return;
    clearInterval(radarPlaybackTimer);
    radarPlaybackTimer = null;
    radarPlayButton.textContent = "▶ Abspielen";
    radarPlayButton.setAttribute("aria-pressed", "false");
  };
  const setRadarFrame = (index) => {
    const frame = radarFrames[index];
    if (!frame || !radarMap) return;
    radarTimeline.value = String(index);
    radarTimeLabel.textContent = new Date(frame.time * 1000)
      .toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
    const tileUrl = `${radarHost}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
    if (radarLayer) {
      radarLayer.setUrl(tileUrl);
    } else {
      radarLayer = window.L.tileLayer(tileUrl, {
        maxNativeZoom: 7,
        maxZoom: 7,
        opacity: 0.68,
        attribution: 'Radar: <a href="https://www.rainviewer.com/">RainViewer</a>'
      }).addTo(radarMap);
    }
  };
  const initializeRadar = async () => {
    if (!window.L) {
      const error = new Error("Die Leaflet-Kartenbibliothek konnte nicht geladen werden.");
      radarStatus.dataset.state = "error";
      radarStatus.textContent = "Die Wetterkarte konnte nicht geladen werden.";
      console.error("Wetterradar konnte nicht initialisiert werden.", error);
      return;
    }
    if (!radarMap) {
      radarMap = window.L.map("radar-map", {
        center: [47.0406, 9.0680],
        zoom: 6,
        minZoom: 5,
        maxZoom: 7,
        scrollWheelZoom: false
      });
      window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        minZoom: 5,
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>'
      }).addTo(radarMap);
      window.L.circleMarker([47.0406, 9.0680], {
        radius: 6,
        color: "#ffffff",
        weight: 2,
        fillColor: "#3d7048",
        fillOpacity: 1
      }).addTo(radarMap).bindTooltip("Glarus");
    } else {
      window.setTimeout(() => radarMap.invalidateSize({ pan: false }), 100);
    }

    if (radarLoaded || radarLoading) return;
    radarLoading = true;
    radarStatus.dataset.state = "loading";
    radarStatus.textContent = "Radardaten werden geladen…";
    try {
      const response = await fetch("https://api.rainviewer.com/public/weather-maps.json");
      if (!response.ok) {
        throw new Error(`RainViewer antwortete mit HTTP ${response.status}`);
      }

      const data = await response.json();
      const host = new URL(data.host);
      if (host.protocol !== "https:" || host.hostname !== "tilecache.rainviewer.com") {
        throw new Error("RainViewer lieferte einen ungültigen Kartenserver.");
      }
      const frames = data.radar && Array.isArray(data.radar.past)
        ? data.radar.past.filter((frame) =>
          Number.isInteger(frame.time) &&
          typeof frame.path === "string" &&
          /^\/v\d+\/radar\/[A-Za-z0-9_-]+$/.test(frame.path))
          .sort((first, second) => first.time - second.time)
        : [];
      if (!frames.length) {
        throw new Error("RainViewer lieferte keine verfügbaren Radaraufnahmen.");
      }

      radarHost = host.origin;
      radarFrames = frames;
      radarTimeline.max = String(frames.length - 1);
      radarTimeline.disabled = frames.length < 2;
      radarLayerToggle.disabled = false;
      radarPlayButton.disabled = frames.length < 2;
      radarLoaded = true;
      setRadarFrame(frames.length - 1);
      radarStatus.dataset.state = "loaded";
      radarStatus.textContent =
        `Radar geladen · ${frames.length} Aufnahmen aus den vergangenen zwei Stunden.`;
    } catch (error) {
      radarStatus.dataset.state = "error";
      radarStatus.textContent = "Wetterradar derzeit nicht verfügbar.";
      console.error("Wetterradar konnte nicht geladen werden.", error);
    } finally {
      radarLoading = false;
    }
  };

  radarTimeline.addEventListener("input", () => {
    setRadarFrame(Number(radarTimeline.value));
  });
  radarLayerToggle.addEventListener("click", () => {
    if (!radarMap || !radarLayer) return;
    radarVisible = !radarVisible;
    if (radarVisible) {
      radarLayer.addTo(radarMap);
      radarLayerToggle.textContent = "Radar ausblenden";
    } else {
      radarMap.removeLayer(radarLayer);
      radarLayerToggle.textContent = "Radar einblenden";
    }
    radarLayerToggle.setAttribute("aria-pressed", String(radarVisible));
  });
  radarPlayButton.addEventListener("click", () => {
    if (radarPlaybackTimer !== null) {
      stopRadarPlayback();
      return;
    }
    if (radarFrames.length < 2) return;
    radarPlayButton.textContent = "⏸ Pause";
    radarPlayButton.setAttribute("aria-pressed", "true");
    radarPlaybackTimer = window.setInterval(() => {
      const nextIndex = (Number(radarTimeline.value) + 1) % radarFrames.length;
      setRadarFrame(nextIndex);
    }, 800);
  });
  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.view === "radar") {
        initializeRadar();
      } else {
        stopRadarPlayback();
      }
    });
  });

  if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey ||
      cfg.supabaseUrl.includes("DEIN-PROJEKT")) {
    errorEl.textContent = "Bitte website/config.js mit deinen Supabase-Projektdaten konfigurieren.";
    return;
  }

  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const historyStatus = document.getElementById("history-status");
  const historyChart = document.getElementById("temperature-chart");
  const historyButtons = Array.from(document.querySelectorAll("[data-history-period]"));
  const historyMetricButtons = Array.from(document.querySelectorAll("[data-history-metric]"));
  const historyTitle = document.getElementById("temperature-chart-title");
  const historyDescription = document.getElementById("temperature-chart-description");
  const historyChartLabel = document.getElementById("history-chart-label");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const maxRoomGapMs = 4 * 30 * 1000;
  let openMeteoHourlyCache = null;
  let openMeteoHourlyCacheTime = 0;
  let openMeteoHourlyPromise = null;
  let openMeteoWeatherLoaded = false;
  let historyRequestId = 0;
  let loadedHistoryPeriod = null;
  let loadedHistoryMetric = null;
  let selectedHistoryPeriod = "day";
  let selectedHistoryMetric = "temperature";
  let renderedHistory = null;

  const svgElement = (name, attributes, text) => {
    const element = document.createElementNS(svgNamespace, name);
    Object.entries(attributes).forEach(([key, value]) => {
      element.setAttribute(key, String(value));
    });
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const renderClimateChart = (
    weatherPoints, roomPoints, metric, period, periodStart, periodEnd
  ) => {
    const isHumidity = metric === "humidity";
    const unit = isHumidity ? "%" : "°C";
    const values = [...weatherPoints, ...roomPoints]
      .map((point) => point.value)
      .filter((value) => value !== null);
    const width = Math.max(300, Math.round(historyChart.getBoundingClientRect().width));
    const height = 320;
    const plot = { left: 52, right: width - 18, top: 24, bottom: height - 42 };
    const axisFormatter = period === "day"
      ? new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit" })
      : new Intl.DateTimeFormat("de-CH", { weekday: "short", day: "2-digit" });
    const pointTimeFormatter = new Intl.DateTimeFormat("de-CH", {
      dateStyle: "short", timeStyle: "short"
    });
    const minValue = isHumidity ? 0 : Math.floor(Math.min(...values) - 1);
    const maxValue = isHumidity ? 100 : Math.ceil(Math.max(...values) + 1);
    const x = (timestamp) => plot.left +
      ((timestamp - periodStart) / (periodEnd - periodStart)) * (plot.right - plot.left);
    const y = (value) => plot.top +
      ((maxValue - value) / (maxValue - minValue)) * (plot.bottom - plot.top);

    historyChart.setAttribute("viewBox", `0 0 ${width} ${height}`);
    historyChart.replaceChildren(historyTitle, historyDescription);
    const chartName = isHumidity ? "Luftfeuchtigkeitsverlauf" : "Temperaturverlauf";
    const measurementName = isHumidity
      ? "Luftfeuchtigkeitsmessungen" : "Temperaturmessungen";
    historyTitle.textContent =
      `${chartName} der letzten ${period === "day" ? "24 Stunden" : "7 Tage"}`;
    historyChartLabel.textContent = chartName.toLocaleUpperCase("de-CH");
    historyDescription.textContent =
      `Stündliche Open-Meteo-Werte und gespeicherte ${measurementName} des Raumsensors.`;
    historyChart.append(svgElement("text", {
      x: plot.left, y: 14, class: "chart-axis-text"
    }, unit));

    for (let tick = 0; tick <= 4; tick += 1) {
      const value = maxValue - ((maxValue - minValue) * tick) / 4;
      const tickY = y(value);
      historyChart.append(
        svgElement("line", {
          x1: plot.left, y1: tickY, x2: plot.right, y2: tickY,
          class: "chart-grid-line"
        }),
        svgElement("text", {
          x: plot.left - 10, y: tickY + 4, "text-anchor": "end",
          class: "chart-axis-text"
        }, isHumidity ? value.toFixed(0) : value.toFixed(1)),
      );
    }

    const tickCount = period === "day" ? 6 : 7;
    for (let tick = 0; tick <= tickCount; tick += 1) {
      const timestamp = periodStart + ((periodEnd - periodStart) * tick) / tickCount;
      historyChart.append(svgElement("text", {
        x: x(timestamp), y: height - 12, "text-anchor": "middle",
        class: "chart-axis-text"
      }, axisFormatter.format(new Date(timestamp))));
    }

    const series = [
      { points: weatherPoints, name: "Open-Meteo", className: "weather" },
      { points: roomPoints, name: "Raumsensor", className: "room" },
    ];
    series.forEach(({ points: seriesPoints, name, className }) => {
      let path = "";
      let segmentStarted = false;
      let previousTimestamp = null;
      seriesPoints.forEach((point) => {
        const value = point.value;
        if (value === null || point.timestamp === null) {
          segmentStarted = false;
          previousTimestamp = null;
          return;
        }
        if (className === "room" && previousTimestamp !== null &&
            point.timestamp - previousTimestamp > maxRoomGapMs) {
          segmentStarted = false;
        }
        path += `${segmentStarted ? "L" : "M"}${x(point.timestamp)},${y(value)} `;
        segmentStarted = true;
        previousTimestamp = point.timestamp;
      });
      if (path) {
        historyChart.append(svgElement("path", {
          d: path.trim(), class: `chart-series chart-series-${className}`
        }));
      }
      const markerStride = className === "weather" && period === "week"
        ? seriesPoints.length
        : Math.max(1, Math.ceil(seriesPoints.length / 120));
      let latestPointIndex = -1;
      seriesPoints.forEach((point, index) => {
        if (point.value !== null && point.timestamp !== null) latestPointIndex = index;
      });
      let lastMarkerX = Number.NEGATIVE_INFINITY;
      seriesPoints.forEach((point, index) => {
        const isLatestPoint = index === latestPointIndex;
        if (index % markerStride !== 0 && !isLatestPoint) return;
        if (point.value === null || point.timestamp === null) return;
        const pointX = x(point.timestamp);
        if (pointX - lastMarkerX < 12 && !isLatestPoint) return;
        historyChart.append(svgElement("circle", {
          cx: pointX, cy: y(point.value), r: 3.5,
          class: `chart-point chart-point-${className}`,
          "aria-label": `${name}, ${pointTimeFormatter.format(new Date(point.timestamp))}: ${point.value.toFixed(1)} ${unit}`
        }));
        lastMarkerX = pointX;
      });
    });
  };

  const loadOpenMeteoHourlyHistory = async () => {
    if (openMeteoHourlyCache &&
        Date.now() - openMeteoHourlyCacheTime < 10 * 60 * 1000) {
      return openMeteoHourlyCache;
    }
    if (!openMeteoHourlyPromise) {
      const params = new URLSearchParams({
        latitude: "47.0406",
        longitude: "9.0680",
        current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
        hourly: "temperature_2m,relative_humidity_2m",
        past_days: "7",
        forecast_days: "1",
        timezone: "Europe/Zurich",
        timeformat: "unixtime"
      });
      openMeteoHourlyPromise = (async () => {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
        if (!response.ok) {
          throw new Error(`Open-Meteo antwortete mit HTTP ${response.status}`);
        }

        const data = await response.json();
        const times = data.hourly && data.hourly.time;
        const temperatures = data.hourly && data.hourly.temperature_2m;
        const humidities = data.hourly && data.hourly.relative_humidity_2m;
        const current = data.current;
        if (!Array.isArray(times) || !Array.isArray(temperatures) ||
            !Array.isArray(humidities) || times.length !== temperatures.length ||
            times.length !== humidities.length ||
            !times.every((time, index) => Number.isInteger(time) &&
              (index === 0 || time - times[index - 1] === 3600)) ||
            !temperatures.every((value) => value === null || Number.isFinite(value)) ||
            !humidities.every((value) => value === null ||
              (Number.isFinite(value) && value >= 0 && value <= 100)) ||
            !current || !Number.isFinite(current.temperature_2m) ||
            !Number.isFinite(current.relative_humidity_2m) ||
            !Number.isFinite(current.weather_code) ||
            !Number.isFinite(current.wind_speed_10m)) {
          throw new Error("Open-Meteo lieferte keine gültige Stundenreihe.");
        }
        return {
          temperaturePoints: times.map((time, index) => ({
            timestamp: time * 1000,
            value: temperatures[index]
          })),
          humidityPoints: times.map((time, index) => ({
            timestamp: time * 1000,
            value: humidities[index]
          })),
          current
        };
      })().then((points) => {
        openMeteoHourlyCache = points;
        openMeteoHourlyCacheTime = Date.now();
        return points;
      }).finally(() => {
        openMeteoHourlyPromise = null;
      });
    }
    return openMeteoHourlyPromise;
  };

  const fetchOpenMeteoHistory = async (periodStart, periodEnd, metric) => {
    const hourly = await loadOpenMeteoHourlyHistory();
    const hourlyPoints = metric === "humidity"
      ? hourly.humidityPoints : hourly.temperaturePoints;
    const points = hourlyPoints.filter((point) =>
      point.timestamp >= periodStart && point.timestamp <= periodEnd);
    if (points.length < 2) {
      throw new Error(`Open-Meteo lieferte nicht genügend ${metric === "humidity" ? "Luftfeuchtigkeits" : "Temperatur"}messpunkte für den Zeitraum.`);
    }
    return points;
  };

  const fetchRoomClimateHistory = async (periodStart, periodEnd) => {
    const pageSize = 1000;
    const buildQuery = (withCount) => {
      const table = db.from("station_status");
      const selection = withCount
        ? table.select("id, created_at, room_temperature, room_humidity, room_climate_valid", { count: "exact" })
        : table.select("id, created_at, room_temperature, room_humidity, room_climate_valid");
      return selection
        .eq("device_id", "glarus-station")
        .gte("created_at", new Date(periodStart).toISOString())
        .lte("created_at", new Date(periodEnd).toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });
    };

    const { data: firstPage, error, count } = await buildQuery(true)
      .range(0, pageSize - 1);
    if (error) throw error;
    if (!Array.isArray(firstPage) || !Number.isInteger(count)) {
      throw new Error("Die Datenbank lieferte eine ungültige Raumklima-Historie.");
    }

    const rows = [...firstPage];
    const pageOffsets = [];
    for (let offset = pageSize; offset < count; offset += pageSize) {
      pageOffsets.push(offset);
    }
    const pagesPerBatch = 4;
    for (let index = 0; index < pageOffsets.length; index += pagesPerBatch) {
      const pages = await Promise.all(pageOffsets.slice(index, index + pagesPerBatch)
        .map(async (offset) => {
          const result = await buildQuery(false).range(offset, offset + pageSize - 1);
          if (result.error) throw result.error;
          if (!Array.isArray(result.data)) {
            throw new Error("Die Datenbank lieferte eine ungültige Raumklima-Seite.");
          }
          return result.data;
        }));
      pages.forEach((page) => rows.push(...page));
    }

    const parsedRows = rows.map((row) => {
      const timestamp = Date.parse(row.created_at);
      if (!Number.isFinite(timestamp) ||
          (row.room_climate_valid &&
            !Number.isFinite(row.room_temperature)) ||
          (row.room_climate_valid && row.room_humidity !== null &&
            row.room_humidity !== undefined &&
            (!Number.isFinite(row.room_humidity) ||
             row.room_humidity < 0 || row.room_humidity > 100))) {
        throw new Error("Die Datenbank lieferte einen ungültigen Raumsensor-Messwert.");
      }
      return {
        timestamp,
        temperature: row.room_climate_valid ? row.room_temperature : null,
        humidity: row.room_climate_valid && Number.isFinite(row.room_humidity)
          ? row.room_humidity : null
      };
    });
    const toPoints = (metric) => parsedRows.map((row) => ({
      timestamp: row.timestamp,
      value: row[metric]
    }));
    return {
      temperaturePoints: toPoints("temperature"),
      humidityPoints: toPoints("humidity")
    };
  };

  const loadClimateHistory = async (period, metric) => {
    const requestId = ++historyRequestId;
    selectedHistoryPeriod = period;
    selectedHistoryMetric = metric;
    historyButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.historyPeriod === period));
    });
    historyMetricButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.historyMetric === metric));
    });
    historyChart.setAttribute("hidden", "");
    historyStatus.hidden = false;
    const metricName = metric === "humidity" ? "Luftfeuchtigkeit" : "Temperatur";
    historyStatus.textContent = `${metricName} wird geladen…`;

    const now = Date.now();
    const periodSpan = (period === "day" ? 24 : 7 * 24) * 60 * 60 * 1000;
    const periodStart = now - periodSpan;
    const openMeteoPromise = fetchOpenMeteoHistory(periodStart, now, metric).then(
      (points) => ({ points, error: null }),
      (error) => ({ points: [], error })
    );

    try {
      const [weatherResult, roomHistory] = await Promise.all([
        openMeteoPromise,
        fetchRoomClimateHistory(periodStart, now)
      ]);
      const roomPoints = metric === "humidity"
        ? roomHistory.humidityPoints : roomHistory.temperaturePoints;

      if (requestId !== historyRequestId) return;
      if (weatherResult.error) {
        console.error("Open-Meteo-Verlauf konnte nicht geladen werden.", weatherResult.error);
      }
      const measuredRoomPoints = roomPoints.filter((point) => point.value !== null).length;
      if (weatherResult.points.length === 0 && measuredRoomPoints === 0) {
        if (weatherResult.error) {
          historyStatus.textContent =
            "Open-Meteo konnte nicht geladen werden. Bitte später erneut versuchen.";
          loadedHistoryPeriod = null;
          loadedHistoryMetric = null;
          return;
        }
        const metricDataName = metric === "humidity"
          ? "Luftfeuchtigkeitsdaten" : "Temperaturdaten";
        historyStatus.textContent =
          `Für diesen Zeitraum sind noch keine ${metricDataName} gespeichert.`;
        loadedHistoryPeriod = null;
        loadedHistoryMetric = null;
        return;
      }

      renderedHistory = {
        weatherPoints: weatherResult.points,
        roomPoints,
        metric,
        period,
        start: periodStart,
        end: now
      };
      historyChart.removeAttribute("hidden");
      renderClimateChart(
        weatherResult.points, roomPoints, metric, period, periodStart, now
      );
      if (weatherResult.error) {
        historyStatus.hidden = false;
        historyStatus.textContent =
          "Open-Meteo ist gerade nicht verfügbar; es werden nur gespeicherte Raumsensordaten gezeigt.";
      } else if (measuredRoomPoints < (period === "day" ? 12 : 4)) {
        historyStatus.hidden = false;
        historyStatus.textContent =
          "Die Open-Meteo-Stundenlinie ist durchgängig. Vom Raumsensor liegen nur wenige Messpunkte vor.";
      } else {
        historyStatus.hidden = true;
      }
      loadedHistoryPeriod = period;
      loadedHistoryMetric = metric;
    } catch (error) {
      if (requestId !== historyRequestId) return;
      historyStatus.textContent =
        "Raumklima-Verlauf konnte nicht geladen werden. Bitte Verbindung und Datenbankzugriff prüfen.";
      loadedHistoryPeriod = null;
      loadedHistoryMetric = null;
      console.error("Raumklima-Verlauf konnte nicht geladen werden.", error);
    }
  };

  historyButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const period = button.dataset.historyPeriod;
      if (period !== loadedHistoryPeriod || selectedHistoryMetric !== loadedHistoryMetric) {
        loadClimateHistory(period, selectedHistoryMetric);
      }
    });
  });
  historyMetricButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const metric = button.dataset.historyMetric;
      if (metric !== loadedHistoryMetric) loadClimateHistory(selectedHistoryPeriod, metric);
    });
  });
  document.querySelector('[data-view="vergleich"]').addEventListener("click", () => {
    if (loadedHistoryPeriod !== selectedHistoryPeriod ||
        loadedHistoryMetric !== selectedHistoryMetric) {
      loadClimateHistory(selectedHistoryPeriod, selectedHistoryMetric);
    }
  });
  window.addEventListener("resize", () => {
    if (renderedHistory && !historyChart.hasAttribute("hidden")) {
      renderClimateChart(
        renderedHistory.weatherPoints,
        renderedHistory.roomPoints,
        renderedHistory.metric,
        renderedHistory.period,
        renderedHistory.start,
        renderedHistory.end
      );
    }
  });

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
    document.querySelectorAll(`[data-bind="${id}"]`).forEach((element) => {
      element.textContent = value;
    });
  };

  const windowOpenSince = {};
  const windowTimerStates = {};
  const windowTimerAccuracy = {};
  const windowTimerPending = {};
  const windowTimerVersions = {};
  const windowTimerNote = document.getElementById("window-timer-note");
  const closeWindowAlert = document.getElementById("close-window-alert");
  const closeWindowMessage = document.getElementById("close-window-message");
  const recommendationContext = document.getElementById("ventilation-context");
  const recommendationSymbol = document.getElementById("recommendation-symbol");
  const defaultRecommendationContext = "Basierend auf Temperatur und Luftfeuchtigkeit im Raum.";
  const maximumVentilationMs = 25 * 60 * 1000;
  const minimumRoomTemperature = 18;
  const minimumOpeningTemperatureDifference = 15;
  const minimumDailyVentilationSessions = 2;
  const ventilationSessionsStorageKey = "weatherstation-ventilation-sessions";
  let roomTemperature = null;
  let outsideTemperature = null;
  let outsideWeatherCode = null;
  let currentVentilationRecommendation = "Warte auf Daten";
  let windowTimerRecoveryPending = 0;
  const getLocalDateKey = (timestamp = Date.now()) => {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const getVentilationSessions = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(ventilationSessionsStorageKey));
      return saved && typeof saved === "object" ? saved : {};
    } catch (error) {
      console.error("Lüftungsverlauf konnte nicht gelesen werden.", error);
      return {};
    }
  };
  const getTodaysVentilationSessionCount = () => {
    const sessions = getVentilationSessions();
    const today = getLocalDateKey();
    const todaySessions = sessions[today];
    if (Array.isArray(todaySessions)) return todaySessions.length;
    if (todaySessions && Array.isArray(todaySessions.sessions)) {
      return todaySessions.sessions.length;
    }
    return 0;
  };
  const recordVentilationSession = (timestamp, windowId) => {
    try {
      const sessions = getVentilationSessions();
      const dateKey = getLocalDateKey(timestamp);
      if (!sessions[dateKey] || Array.isArray(sessions[dateKey])) {
        sessions[dateKey] = {
          sessions: Array.isArray(sessions[dateKey]) ? sessions[dateKey] : [],
          activeWindowIds: [],
        };
      }
      const day = sessions[dateKey];
      if (!Array.isArray(day.sessions)) day.sessions = [];
      if (!Array.isArray(day.activeWindowIds)) day.activeWindowIds = [];
      if (!day.activeWindowIds.includes(windowId)) {
        day.activeWindowIds.push(windowId);
        day.sessions.push(timestamp);
      }
      const today = getLocalDateKey();
      Object.keys(sessions).forEach((key) => {
        if (key !== today) delete sessions[key];
      });
      localStorage.setItem(ventilationSessionsStorageKey, JSON.stringify(sessions));
    } catch (error) {
      console.error("Lüftungsverlauf konnte nicht gespeichert werden.", error);
    }
  };
  const clearVentilationActiveWindow = (windowId) => {
    try {
      const sessions = getVentilationSessions();
      const today = getLocalDateKey();
      const day = sessions[today];
      if (!day || Array.isArray(day) || !Array.isArray(day.activeWindowIds)) return;
      day.activeWindowIds = day.activeWindowIds.filter((id) => id !== windowId);
      localStorage.setItem(ventilationSessionsStorageKey, JSON.stringify(sessions));
    } catch (error) {
      console.error("Aktives Lüftungsfenster konnte nicht gespeichert werden.", error);
    }
  };
  const hasExtremeOpeningWeather = () => {
    if (Number.isFinite(outsideTemperature) && outsideTemperature >= 30) return true;
    if (Number.isFinite(outsideTemperature) && outsideTemperature <= 0) return true;
    if (!Number.isFinite(outsideWeatherCode)) return false;
    if (outsideWeatherCode >= 95) return true;
    if (outsideWeatherCode === 65 || outsideWeatherCode === 81 ||
        outsideWeatherCode === 82) return true;
    if (outsideWeatherCode === 96 || outsideWeatherCode === 99) return true;
    return false;
  };
  const updateCloseWindowRecommendation = () => {
    const openWindows = [1, 2, 3, 4].filter((id) =>
      windowTimerStates[id] === "open" && Number.isFinite(windowOpenSince[id]));
    const timeThresholdReached = openWindows.some((id) =>
      Date.now() - windowOpenSince[id] >= maximumVentilationMs);
    const temperatureThresholdReached = Number.isFinite(roomTemperature) &&
      roomTemperature <= minimumRoomTemperature;
    const shouldClose = openWindows.length > 0 &&
      (timeThresholdReached || temperatureThresholdReached);

    if (shouldClose) {
      const reasons = [];
      if (timeThresholdReached) {
        reasons.push("Die maximale Lüftungszeit von 25 Minuten ist erreicht.");
      }
      if (temperatureThresholdReached) {
        reasons.push(
          `Die Raumtemperatur liegt bei ${roomTemperature.toFixed(1)} °C (Grenzwert: 18 °C).`
        );
      }
      const reasonText = reasons.join(" ");
      closeWindowMessage.textContent = reasonText;
      closeWindowAlert.hidden = false;
      recommendationContext.textContent = reasonText;
      recommendationSymbol.textContent = "!";
      recommendationSymbol.classList.add("is-warning");
      setText("ventilation", "Bitte Fenster schliessen");
      return;
    }

    closeWindowAlert.hidden = true;
    recommendationSymbol.classList.remove("is-warning");
    recommendationSymbol.textContent = "✦";

    if (openWindows.length === 0) {
      const temperatureDifference = Number.isFinite(roomTemperature) &&
        Number.isFinite(outsideTemperature)
        ? roomTemperature - outsideTemperature : null;
      const todaysSessions = getTodaysVentilationSessionCount();

      if (hasExtremeOpeningWeather()) {
        recommendationContext.textContent =
          "Wegen extremer Witterung wird das Öffnen der Fenster nicht empfohlen.";
        setText("ventilation", "Fenster vorerst nicht öffnen");
        return;
      }

      if (temperatureDifference !== null &&
          temperatureDifference >= minimumOpeningTemperatureDifference &&
          todaysSessions < minimumDailyVentilationSessions) {
        recommendationContext.textContent =
          `Die Raumtemperatur ist ${temperatureDifference.toFixed(1)} °C höher als draussen ` +
          `(Grenzwert: ${minimumOpeningTemperatureDifference} °C).`;
        recommendationSymbol.textContent = "↗";
        setText("ventilation", "Fenster öffnen");
        return;
      }

      if (todaysSessions >= minimumDailyVentilationSessions) {
        recommendationContext.textContent =
          `Heute wurden bereits mindestens ${minimumDailyVentilationSessions} Lüftungen erfasst.`;
        setText("ventilation", "Lüftungsziel heute erreicht");
        return;
      }
    }

    recommendationContext.textContent = defaultRecommendationContext;
    setText("ventilation", currentVentilationRecommendation);
  };
  const formatStopwatch = (milliseconds) => {
    const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${hours}:${minutes}:${seconds}`;
  };
  const updateWindowTimerNote = () => {
    if (windowTimerRecoveryPending) {
      windowTimerNote.textContent = "Lüftungsdauer wird aus dem Messverlauf ermittelt…";
    } else if ([1, 2, 3, 4].some((id) =>
      windowTimerStates[id] === "open" && windowTimerAccuracy[id] === "fallback")) {
      windowTimerNote.textContent = "Messverlauf nicht verfügbar · Dauer ab letzter Messung.";
    } else if ([1, 2, 3, 4].some((id) =>
      windowTimerStates[id] === "open" && windowTimerAccuracy[id] === "history-limit")) {
      windowTimerNote.textContent = "≥ zeigt die Dauer seit der ältesten verfügbaren Messung.";
    } else {
      windowTimerNote.textContent = "Lüftungsdauer je offenem Fenster · aktualisiert jede Sekunde";
    }
  };
  const updateWindowDurations = () => {
    let openCount = 0;
    [1, 2, 3, 4].forEach((id) => {
      const duration = document.getElementById(`window-timer-display-${id}`);
      const timerCard = document.querySelector(`[data-window-timer-card="${id}"]`);
      const start = windowOpenSince[id];
      if (windowTimerStates[id] !== "open" || !Number.isFinite(start)) {
        timerCard.hidden = true;
        return;
      }

      const prefix = windowTimerAccuracy[id] === "history-limit" ? "≥"
        : windowTimerAccuracy[id] === "fallback" ? "~" : "";
      const elapsed = `${prefix}${formatStopwatch(Date.now() - start)}`;
      duration.textContent = elapsed;
      duration.dateTime = new Date(start).toISOString();
      timerCard.hidden = false;
      openCount += 1;
    });
    const emptyMessage = document.getElementById("window-timer-empty");
    const hasWindowStatus = [1, 2, 3, 4].some((id) => windowTimerStates[id]);
    emptyMessage.textContent = openCount
      ? `${openCount} ${openCount === 1 ? "Fenster lüftet" : "Fenster lüften"} gerade.`
      : hasWindowStatus ? "Aktuell lüftet kein Fenster." : "Warte auf Fensterstatus…";
    updateCloseWindowRecommendation();
  };
  const findWindowOpenTimes = async (windowIds) => {
    const pageSize = 1000;
    const maximumPages = 24;
    const unresolved = new Set(windowIds);
    const startTimes = {};
    let offset = 0;
    let pages = 0;
    while (unresolved.size && pages < maximumPages) {
      const { data, error } = await db
        .from("station_status")
        .select("created_at, sensor1_detected, sensor2_detected, sensor3_detected, sensor4_detected, sender1_online, sender2_online")
        .eq("device_id", "glarus-station")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      if (!Array.isArray(data)) {
        throw new Error("Die Datenbank lieferte keinen gültigen Fensterverlauf.");
      }
      if (!data.length) {
        break;
      }

      data.forEach((row) => {
        const timestamp = Date.parse(row.created_at);
        if (!Number.isFinite(timestamp)) {
          throw new Error("Der Fensterverlauf enthält einen ungültigen Zeitstempel.");
        }
        Array.from(unresolved).forEach((id) => {
          const senderOnline = id <= 2 ? row.sender1_online : row.sender2_online;
          if (senderOnline === true && row[`sensor${id}_detected`] === false) {
            startTimes[id] = timestamp;
          } else {
            unresolved.delete(id);
          }
        });
      });

      offset += data.length;
      pages += 1;
      if (data.length < pageSize) {
        break;
      }
    }

    return {
      startTimes,
      limitedIds: Array.from(unresolved)
    };
  };
  const recoverWindowDurations = async (windowIds, observedAt, versions) => {
    try {
      const history = await findWindowOpenTimes(windowIds);
      windowIds.forEach((id) => {
        if (windowTimerStates[id] !== "open" || windowTimerVersions[id] !== versions[id]) return;
        const start = history.startTimes[id];
        if (Number.isFinite(start)) {
          windowOpenSince[id] = start;
          windowTimerAccuracy[id] = history.limitedIds.includes(id)
            ? "history-limit" : "exact";
        } else {
          windowOpenSince[id] = observedAt;
          windowTimerAccuracy[id] = "fallback";
        }
        windowTimerPending[id] = false;
      });
    } catch (error) {
      console.error("Lüftungsdauer konnte nicht aus dem Messverlauf rekonstruiert werden.", error);
      windowIds.forEach((id) => {
        if (windowTimerStates[id] !== "open" || windowTimerVersions[id] !== versions[id]) return;
        windowOpenSince[id] = observedAt;
        windowTimerAccuracy[id] = "fallback";
        windowTimerPending[id] = false;
      });
    } finally {
      windowTimerRecoveryPending = Math.max(0, windowTimerRecoveryPending - 1);
      updateWindowTimerNote();
      updateWindowDurations();
    }
  };
  window.setInterval(updateWindowDurations, 1000);

  const refreshOverviewWeather = async () => {
    try {
      const { temperaturePoints, humidityPoints, current } =
        await loadOpenMeteoHourlyHistory();
      const now = Date.now();
      const currentPoint = temperaturePoints.reduce((latest, point) =>
        point.value !== null && point.timestamp <= now &&
          (!latest || point.timestamp > latest.timestamp) ? point : latest, null);
      if (!currentPoint) {
        throw new Error("Open-Meteo lieferte keinen aktuellen Stundenwert.");
      }

      setText("temperature", `${currentPoint.value.toFixed(1)} °C`);
      setText("humidity", `${current.relative_humidity_2m.toFixed(0)} %`);
      setText("wind", `${current.wind_speed_10m.toFixed(1)} km/h`);
      outsideTemperature = Number.isFinite(current.temperature_2m)
        ? current.temperature_2m : null;
      outsideWeatherCode = Number.isInteger(current.weather_code)
        ? current.weather_code : null;
      const visual = weatherVisualForCode(current.weather_code);
      weatherIcon.textContent = visual.icon;
      hero.dataset.weather = visual.condition;
      applyWeather(visual.condition);
      setText("description", formatGermanText(describeWeatherCode(current.weather_code)));
      updateCloseWindowRecommendation();
      openMeteoWeatherLoaded = true;
      if (renderedHistory) {
        renderedHistory.end = now;
        const selectedWeatherPoints = renderedHistory.metric === "humidity"
          ? humidityPoints : temperaturePoints;
        renderedHistory.weatherPoints = selectedWeatherPoints.filter((point) =>
          point.timestamp >= renderedHistory.start && point.timestamp <= now);
        if (!historyChart.hasAttribute("hidden")) {
          renderClimateChart(
            renderedHistory.weatherPoints,
            renderedHistory.roomPoints,
            renderedHistory.metric,
            renderedHistory.period,
            renderedHistory.start,
            renderedHistory.end
          );
        }
      }
    } catch (error) {
      console.error("Open-Meteo-Temperatur für die Übersicht konnte nicht geladen werden.", error);
    }
  };

  const formatGermanText = (value) => String(value)
    .replace(/\bBewoelkt\b/g, "Bewölkt")
    .replace(/\bverfuegbar\b/g, "verfügbar")
    .replace(/\bOeffnen\b/g, "Öffnen")
    .replace(/\bdraussen\b/g, "draußen")
    .replace(/\bkuehlere\b/g, "kühlere")
    .replace(/\bkuehler\b/g, "kühler")
    .replace(/\bwaermer\b/g, "wärmer")
    .replace(/\bLueften\b/g, "Lüften")
    .replace(/\bLueftungsbedarf\b/g, "Lüftungsbedarf")
    .replace(/\bstroemt\b/g, "strömt")
    .replace(/\baehnlich\b/g, "ähnlich")
    .replace(/\bmoeglich\b/g, "möglich");

  const weatherIcon = document.getElementById("weather-icon");
  const hero = document.querySelector(".hero");
  const applyWeather = (condition) => {
    document.body.dataset.weather = condition;
    document.documentElement.dataset.weather = condition;
    try {
      localStorage.setItem("weatherstation-weather", condition);
    } catch (error) {
      console.error("Die Wetterdarstellung konnte nicht gespeichert werden.", error);
    }
  };
  const describeWeatherCode = (code) => {
    if (code === 0) return "Sonnig";
    if (code === 1) return "Meist sonnig";
    if (code === 2) return "Teilweise wolkig";
    if (code === 3) return "Bewölkt";
    if (code === 45 || code === 48) return "Nebel";
    if (code >= 51 && code <= 57) return "Nieselregen";
    if (code >= 61 && code <= 67) return "Regen";
    if (code >= 71 && code <= 77) return "Schneefall";
    if (code >= 80 && code <= 82) return "Regenschauer";
    if (code >= 85 && code <= 86) return "Schneeschauer";
    if (code >= 95) return "Gewitter";
    return "Unbekannt";
  };

  async function refresh() {
    const { data, error } = await db
      .from("station_status")
      .select("*")
      .eq("device_id", "glarus-station")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      setText("connection", "Cloud-Fehler");
      document.getElementById("connection").className = "pill bad";
      errorEl.textContent = "Daten konnten nicht geladen werden. Prüfe Datenbank und RLS-Einstellungen.";
      console.error(error);
      return;
    }

    if (!data) {
      setText("connection", "Noch keine Daten");
      document.getElementById("connection").className = "pill pending";
      return;
    }

    setText("connection", "Cloud erreichbar");
    document.getElementById("connection").className = "pill ok";
    const windows = [
      { id: 1, closed: data.sensor1_detected, online: data.sender1_online },
      { id: 2, closed: data.sensor2_detected, online: data.sender1_online },
      { id: 3, closed: data.sensor3_detected, online: data.sender2_online },
      { id: 4, closed: data.sensor4_detected, online: data.sender2_online }
    ];
    const observedAt = Date.parse(data.created_at);
    const timerObservedAt = Number.isFinite(observedAt) ? observedAt : Date.now();
    const recoveryIds = [];
    const recoveryVersions = {};
    let openCount = 0;
    let closedCount = 0;
    let offlineCount = 0;
    windows.forEach(({ id, closed, online }) => {
      const state = document.getElementById(`window${id}-state`);
      const visual = document.getElementById(`window${id}-visual`);
      const isOpen = online && !closed;
      const isClosed = online && closed;
      const nextTimerState = !online ? "offline" : isClosed ? "closed" : "open";
      const previousTimerState = windowTimerStates[id];
      if (nextTimerState !== previousTimerState) {
        windowTimerVersions[id] = (windowTimerVersions[id] ?? 0) + 1;
        windowTimerStates[id] = nextTimerState;
        windowTimerPending[id] = false;
        windowTimerAccuracy[id] = "exact";
        if (isOpen) {
          windowOpenSince[id] = timerObservedAt;
          if (previousTimerState !== "open") {
            recordVentilationSession(timerObservedAt, id);
          }
          if (previousTimerState !== "closed") {
            windowTimerPending[id] = true;
            recoveryIds.push(id);
            recoveryVersions[id] = windowTimerVersions[id];
          }
        } else {
          delete windowOpenSince[id];
          clearVentilationActiveWindow(id);
        }
      }
      const stateText = !online ? "Offline" : isClosed ? "Geschlossen" : "Offen";
      if (isOpen) openCount += 1;
      else if (isClosed) closedCount += 1;
      else offlineCount += 1;

      [state, document.getElementById(`overview-window${id}-state`)]
        .filter(Boolean)
        .forEach((stateLabel) => {
          stateLabel.textContent = stateText;
          stateLabel.classList.toggle("is-open", isOpen);
          stateLabel.classList.toggle("is-closed", isClosed);
          stateLabel.classList.toggle("is-offline", !online);
        });
      [visual, document.querySelector(`[data-window-overview="${id}"]`)]
        .filter(Boolean)
        .forEach((windowVisual) => {
          windowVisual.classList.toggle("is-open", isOpen);
          windowVisual.classList.toggle("is-closed", isClosed);
          windowVisual.classList.toggle("is-offline", !online);
          windowVisual.classList.remove("is-unknown");
        });
    });
    const windowSummary = document.getElementById("overview-window-summary");
    if (windowSummary) {
      windowSummary.textContent = offlineCount
        ? `${openCount} offen · ${closedCount} geschlossen · ${offlineCount} offline`
        : `${openCount} von 4 offen`;
    }
    if (recoveryIds.length) {
      windowTimerRecoveryPending += 1;
      updateWindowTimerNote();
      void recoverWindowDurations(recoveryIds, timerObservedAt, recoveryVersions);
    }
    if (!windows.some(({ id, closed, online }) =>
      online && !closed && windowTimerStates[id] === "open")) {
      [1, 2, 3, 4].forEach((id) => {
        windowTimerAccuracy[id] = "exact";
      });
    }
    updateWindowTimerNote();
    updateWindowDurations();
    setText("count1", data.sensor1_count ?? 0);
    setText("count2", data.sensor2_count ?? 0);
    setText("count3", data.sensor3_count ?? 0);
    setText("count4", data.sensor4_count ?? 0);
    setText("sender1-online", data.sender1_online ? "Online" : "Offline");
    setText("sender2-online", data.sender2_online ? "Online" : "Offline");
    setText("updated", new Date(data.created_at).toLocaleString("de-CH"));

    if (data.weather_valid) {
      if (!openMeteoWeatherLoaded) {
        setText("temperature", `${Number(data.temperature).toFixed(1)} °C`);
        setText("humidity", `${Number(data.humidity).toFixed(0)} %`);
        setText("wind", `${Number(data.wind_speed).toFixed(1)} km/h`);
        outsideTemperature = Number.isFinite(Number(data.temperature))
          ? Number(data.temperature) : null;
        outsideWeatherCode = Number.isInteger(data.weather_code)
          ? data.weather_code : null;
        setText("description", formatGermanText(data.weather_description ?? "Wetterdaten"));
        const visual = weatherVisualForCode(data.weather_code);
        weatherIcon.textContent = visual.icon;
        hero.dataset.weather = visual.condition;
        applyWeather(visual.condition);
      }
    }
    if (data.room_climate_valid) {
      const currentRoomTemperature = Number(data.room_temperature);
      roomTemperature = data.room_temperature !== null &&
        data.room_temperature !== undefined && Number.isFinite(currentRoomTemperature)
        ? currentRoomTemperature : null;
      setText("room-temperature", `${Number(data.room_temperature).toFixed(1)} °C`);
      setText("room-humidity", `${Number(data.room_humidity).toFixed(0)} %`);
    } else {
      roomTemperature = null;
      setText("room-temperature", "-- °C");
      setText("room-humidity", "-- %");
    }
    currentVentilationRecommendation = formatGermanText(
      data.ventilation_recommendation ?? "--"
    );
    updateCloseWindowRecommendation();
    errorEl.textContent = "";
  }

  refresh();
  refreshOverviewWeather();
  setInterval(refresh, 10000);
  setInterval(refreshOverviewWeather, 10 * 60 * 1000);
})();
