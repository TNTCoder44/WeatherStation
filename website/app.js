(() => {
  const cfg = window.APP_CONFIG;
  const errorEl = document.getElementById("error");

  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const themeLabel = document.getElementById("theme-label");
  const themeStorageKey = "weatherstation-theme";
  const applyTheme = (theme) => {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    themeToggle.setAttribute("aria-checked", String(isDark));
    themeIcon.textContent = isDark ? "☀" : "☾";
    themeLabel.textContent = isDark ? "Hellmodus" : "Dunkelmodus";
    document.querySelector('meta[name="theme-color"]').content = isDark ? "#111a19" : "#e9efe7";
  };
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(themeStorageKey);
  } catch (error) {
    console.error("Die gespeicherte Designauswahl konnte nicht gelesen werden.", error);
  }
  applyTheme(savedTheme === "dark" ? "dark" : "light");
  themeToggle.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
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
    } catch (error) {
      forecastText.textContent = "Wettervorhersage derzeit nicht verfügbar.";
      console.error("Wettervorhersage konnte nicht geladen werden.", error);
    }
  };
  refreshForecast();
  setInterval(refreshForecast, 15 * 60 * 1000);

  if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey ||
      cfg.supabaseUrl.includes("DEIN-PROJEKT")) {
    errorEl.textContent = "Bitte website/config.js mit deinen Supabase-Projektdaten konfigurieren.";
    return;
  }

  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const historyStatus = document.getElementById("history-status");
  const historyChart = document.getElementById("temperature-chart");
  const historyButtons = Array.from(document.querySelectorAll("[data-history-period]"));
  const historyTitle = document.getElementById("temperature-chart-title");
  const historyDescription = document.getElementById("temperature-chart-description");
  const svgNamespace = "http://www.w3.org/2000/svg";
  let historyRequestId = 0;
  let loadedHistoryPeriod = null;
  let selectedHistoryPeriod = "day";
  let renderedHistory = null;

  const svgElement = (name, attributes, text) => {
    const element = document.createElementNS(svgNamespace, name);
    Object.entries(attributes).forEach(([key, value]) => {
      element.setAttribute(key, String(value));
    });
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const renderTemperatureChart = (points, period) => {
    const values = points.flatMap((point) => [point.weather, point.room])
      .filter((value) => value !== null);
    const width = Math.max(300, Math.round(historyChart.getBoundingClientRect().width));
    const height = 320;
    const plot = { left: 52, right: width - 18, top: 24, bottom: height - 42 };
    const minValue = Math.floor(Math.min(...values) - 1);
    const maxValue = Math.ceil(Math.max(...values) + 1);
    const x = (index) => plot.left +
      (index / Math.max(points.length - 1, 1)) * (plot.right - plot.left);
    const y = (value) => plot.top +
      ((maxValue - value) / (maxValue - minValue)) * (plot.bottom - plot.top);

    historyChart.setAttribute("viewBox", `0 0 ${width} ${height}`);
    historyChart.replaceChildren(historyTitle, historyDescription);
    historyTitle.textContent = period === "day"
      ? "Temperaturverlauf der letzten 24 Stunden"
      : "Temperaturverlauf der letzten 7 Tage";
    historyDescription.textContent =
      "Stündliche beziehungsweise tägliche Temperaturmesspunkte von Wetterstation und Raumsensor.";
    historyChart.append(svgElement("text", {
      x: plot.left, y: 14, class: "chart-axis-text"
    }, "°C"));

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
        }, value.toFixed(1)),
      );
    }

    const labelIndexes = period === "day"
      ? [0, 4, 8, 12, 16, 20, points.length - 1]
      : points.map((_, index) => index);
    labelIndexes.forEach((index) => {
      if (index < 0 || index >= points.length) return;
      historyChart.append(svgElement("text", {
        x: x(index), y: height - 12, "text-anchor": "middle",
        class: "chart-axis-text"
      }, points[index].label));
    });

    const series = [
      { key: "weather", name: "Wetterstation", className: "weather" },
      { key: "room", name: "Raumsensor", className: "room" },
    ];
    series.forEach(({ key, name, className }) => {
      let path = "";
      let segmentStarted = false;
      points.forEach((point, index) => {
        const value = point[key];
        if (value === null) {
          segmentStarted = false;
          return;
        }
        path += `${segmentStarted ? "L" : "M"}${x(index)},${y(value)} `;
        segmentStarted = true;
      });
      if (path) {
        historyChart.append(svgElement("path", {
          d: path.trim(), class: `chart-series chart-series-${className}`
        }));
      }
      points.forEach((point, index) => {
        if (point[key] === null) return;
        historyChart.append(svgElement("circle", {
          cx: x(index), cy: y(point[key]), r: 3.5,
          class: `chart-point chart-point-${className}`,
          "aria-label": `${name}: ${point[key].toFixed(1)} °C`
        }));
      });
    });
  };

  const loadTemperatureHistory = async (period) => {
    const requestId = ++historyRequestId;
    selectedHistoryPeriod = period;
    historyButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.historyPeriod === period));
    });
    historyChart.setAttribute("hidden", "");
    historyStatus.hidden = false;
    historyStatus.textContent = "Temperaturverlauf wird geladen…";

    const now = Date.now();
    const bucketSize = period === "day" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const bucketCount = period === "day" ? 24 : 7;
    const firstBucket = now - bucketSize * bucketCount;
    const labelFormatter = period === "day"
      ? new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit" })
      : new Intl.DateTimeFormat("de-CH", { weekday: "short", day: "2-digit" });

    try {
      const points = await Promise.all(Array.from({ length: bucketCount }, async (_, index) => {
        const start = firstBucket + bucketSize * index;
        const end = Math.min(start + bucketSize, now);
        const { data, error } = await db
          .from("station_status")
          .select("temperature, weather_valid, room_temperature, room_climate_valid")
          .eq("device_id", "glarus-station")
          .gte("created_at", new Date(start).toISOString())
          .lt("created_at", new Date(end).toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) throw error;
        return {
          label: labelFormatter.format(new Date(start)),
          weather: data && data.weather_valid &&
            Number.isFinite(data.temperature) ? data.temperature : null,
          room: data && data.room_climate_valid &&
            Number.isFinite(data.room_temperature) ? data.room_temperature : null,
        };
      }));

      if (requestId !== historyRequestId) return;
      const measuredBuckets = points.filter((point) =>
        point.weather !== null || point.room !== null).length;
      if (measuredBuckets === 0) {
        historyStatus.textContent = "Für diesen Zeitraum sind noch keine Temperaturdaten gespeichert.";
        loadedHistoryPeriod = null;
        return;
      }

      renderedHistory = points;
      historyChart.removeAttribute("hidden");
      renderTemperatureChart(points, period);
      historyStatus.hidden = measuredBuckets >= Math.ceil(bucketCount / 2);
      if (!historyStatus.hidden) {
        historyStatus.textContent =
          "Für diesen Zeitraum sind nur wenige Messpunkte gespeichert. Mit weiteren Messungen wird der Verlauf aussagekräftiger.";
      }
      loadedHistoryPeriod = period;
    } catch (error) {
      if (requestId !== historyRequestId) return;
      historyStatus.textContent =
        "Temperaturverlauf konnte nicht geladen werden. Bitte Verbindung und Datenbankzugriff prüfen.";
      loadedHistoryPeriod = null;
      console.error("Temperaturverlauf konnte nicht geladen werden.", error);
    }
  };

  historyButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const period = button.dataset.historyPeriod;
      if (period !== loadedHistoryPeriod) loadTemperatureHistory(period);
    });
  });
  document.querySelector('[data-view="vergleich"]').addEventListener("click", () => {
    if (loadedHistoryPeriod !== selectedHistoryPeriod) {
      loadTemperatureHistory(selectedHistoryPeriod);
    }
  });
  window.addEventListener("resize", () => {
    if (renderedHistory && !historyChart.hasAttribute("hidden")) {
      renderTemperatureChart(renderedHistory, selectedHistoryPeriod);
    }
  });

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
    document.querySelectorAll(`[data-bind="${id}"]`).forEach((element) => {
      element.textContent = value;
    });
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
    windows.forEach(({ id, closed, online }) => {
      const state = document.getElementById(`window${id}-state`);
      const visual = document.getElementById(`window${id}-visual`);
      const isOpen = online && !closed;
      const isClosed = online && closed;
      state.textContent = !online ? "Offline" : isClosed ? "Geschlossen" : "Offen";
      state.classList.toggle("is-open", isOpen);
      state.classList.toggle("is-closed", isClosed);
      state.classList.toggle("is-offline", !online);
      visual.classList.toggle("is-open", isOpen);
      visual.classList.toggle("is-closed", isClosed);
      visual.classList.toggle("is-offline", !online);
      visual.classList.remove("is-unknown");
    });
    setText("count1", data.sensor1_count ?? 0);
    setText("count2", data.sensor2_count ?? 0);
    setText("count3", data.sensor3_count ?? 0);
    setText("count4", data.sensor4_count ?? 0);
    setText("sender1-online", data.sender1_online ? "Online" : "Offline");
    setText("sender2-online", data.sender2_online ? "Online" : "Offline");
    setText("updated", new Date(data.created_at).toLocaleString("de-CH"));

    if (data.weather_valid) {
      setText("temperature", `${Number(data.temperature).toFixed(1)} °C`);
      setText("description", formatGermanText(data.weather_description ?? "Wetterdaten"));
      setText("humidity", `${Number(data.humidity).toFixed(0)} %`);
      setText("wind", `${Number(data.wind_speed).toFixed(1)} km/h`);
    }
    if (data.room_climate_valid) {
      setText("room-temperature", `${Number(data.room_temperature).toFixed(1)} °C`);
      setText("room-humidity", `${Number(data.room_humidity).toFixed(0)} %`);
    } else {
      setText("room-temperature", "-- °C");
      setText("room-humidity", "-- %");
    }
    setText("ventilation", formatGermanText(data.ventilation_recommendation ?? "--"));
    errorEl.textContent = "";
  }

  refresh();
  setInterval(refresh, 10000);
})();
