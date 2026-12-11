#include "RoomClimateManager.h"
#include "Config.h"
#include <DHT.h>

namespace {
DHT dht(Config::DHT_PIN, DHT11);
RoomClimateData roomClimate;
uint32_t lastDhtRead = 0;
uint32_t lastRecommendationUpdate = 0;
constexpr uint32_t DHT_READ_INTERVAL_MS = 23000UL;
constexpr uint32_t RECOMMENDATION_INTERVAL_MS = 20000UL;

String ventilationRecommendation(const SensorSnapshot& sensors,
                                 const WeatherData& weather) {
  if (!roomClimate.valid) return "DHT11: Messwerte fehlen";
  if (!weather.valid) return "Wetterdaten fehlen";
  if (!sensors.sender1Online || !sensors.sender2Online) {
    return "Fensterstatus nicht verfuegbar";
  }

  const bool window1Closed = (sensors.sender1Value & 0x01) != 0;
  const bool window2Closed = (sensors.sender1Value & 0x02) != 0;
  const bool window3Closed = (sensors.sender2Value & 0x01) != 0;
  const bool window4Closed = (sensors.sender2Value & 0x02) != 0;
  const bool anyWindowClosed = window1Closed || window2Closed ||
                               window3Closed || window4Closed;
  const bool anyWindowOpen = !window1Closed || !window2Closed ||
                             !window3Closed || !window4Closed;

  if (roomClimate.temperature > 24.0f) {
    if (weather.temperature < roomClimate.temperature - 1.0f) {
      return anyWindowClosed ? "Oeffnen: draussen ist es kuehler."
                             : "Gut: Fenster sind bereits offen.";
    }
    if (anyWindowOpen) return "Fenster eher schliessen: draussen waermer.";
    return "Geschlossen lassen: draussen nicht kuehler.";
  }

  if (weather.temperature < roomClimate.temperature - 2.0f) {
    return anyWindowClosed ? "Lueften moeglich: draussen kuehler."
                           : "Fenster offen: kuehlere Luft stroemt ein.";
  }

  if (weather.temperature > roomClimate.temperature + 1.0f) {
    return anyWindowOpen ? "Eher schliessen: draussen waermer."
                         : "Geschlossen lassen: draussen waermer.";
  }

  return "Temperatur aehnlich: kein Lueftungsbedarf.";
}
}

namespace RoomClimateManager {
void begin() {
  dht.begin();
  Serial.println("[DHT11] Sensor an GPIO1 initialisiert.");
}

void update(const SensorSnapshot& sensors, const WeatherData& weather) {
  if (lastDhtRead == 0 ||
      millis() - lastDhtRead >= DHT_READ_INTERVAL_MS) {
    lastDhtRead = millis();
    const float humidity = dht.readHumidity();
    const float temperature = dht.readTemperature();

    if (isnan(humidity) || isnan(temperature)) {
      roomClimate.valid = false;
      Serial.println("[DHT11] Lesefehler: Messwerte ungueltig.");
    } else {
      roomClimate.temperature = temperature;
      roomClimate.humidity = humidity;
      roomClimate.valid = true;
      Serial.printf("[DHT11] Raumtemperatur: %.1f C, Luftfeuchtigkeit: %.0f %%\n",
                    temperature, humidity);
    }
  }

  if (lastRecommendationUpdate == 0 ||
      millis() - lastRecommendationUpdate >= RECOMMENDATION_INTERVAL_MS) {
    lastRecommendationUpdate = millis();
    roomClimate.recommendation = ventilationRecommendation(sensors, weather);
    Serial.printf("[LUEFTUNG] %s\n", roomClimate.recommendation.c_str());
  }
}

const RoomClimateData& data() {
  return roomClimate;
}
}
