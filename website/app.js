(() => {
  const cfg = window.APP_CONFIG;
  const errorEl = document.getElementById("error");

  if (!cfg || !cfg.supabaseUrl || !cfg.supabaseAnonKey ||
      cfg.supabaseUrl.includes("DEIN-PROJEKT")) {
    errorEl.textContent = "Bitte website/config.js mit deinen Supabase-Projektdaten konfigurieren.";
    return;
  }

  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  const setText = (id, value) => {
    document.getElementById(id).textContent = value;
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
    setText("sensor1", data.sensor1_detected ? "Magnet erkannt" : "Kein Magnet");
    setText("sensor2", data.sensor2_detected ? "Magnet erkannt" : "Kein Magnet");
    setText("sensor3", data.sensor3_detected ? "Magnet erkannt" : "Kein Magnet");
    setText("sensor4", data.sensor4_detected ? "Magnet erkannt" : "Kein Magnet");
    setText("count1", data.sensor1_count ?? 0);
    setText("count2", data.sensor2_count ?? 0);
    setText("count3", data.sensor3_count ?? 0);
    setText("count4", data.sensor4_count ?? 0);
    setText("sender1-online", data.sender1_online ? "Online" : "Offline");
    setText("sender2-online", data.sender2_online ? "Online" : "Offline");
    setText("updated", new Date(data.created_at).toLocaleString("de-CH"));

    if (data.weather_valid) {
      setText("temperature", `${Number(data.temperature).toFixed(1)} °C`);
      setText("description", data.weather_description ?? "Wetterdaten");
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
    setText("ventilation", data.ventilation_recommendation ?? "--");
    errorEl.textContent = "";
  }

  refresh();
  setInterval(refresh, 10000);
})();
