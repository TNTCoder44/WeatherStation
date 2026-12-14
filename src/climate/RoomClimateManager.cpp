#include "RoomClimateManager.h"
#include "Config.h"
#include <DHT.h>
#include <math.h>
#include <string.h>

namespace {
DHT dht(Config::DHT_PIN, DHT11);
RoomClimateData roomClimate;
uint32_t lastDhtRead = 0;
uint32_t lastRecommendationUpdate = 0;
uint32_t candidateSince = 0;
String candidateCode;
String candidateText;
bool hasCandidate = false;

constexpr uint32_t DHT_READ_INTERVAL_MS = 23000UL;
constexpr uint32_t RECOMMENDATION_INTERVAL_MS = 20000UL;
constexpr uint32_t RECOMMENDATION_STABILITY_MS = 60000UL;
constexpr uint32_t WEATHER_MAX_AGE_MS = 30UL * 60UL * 1000UL;
constexpr float HUMIDITY_DIFFERENCE_THRESHOLD = 2.0f;
constexpr float HIGH_INDOOR_HUMIDITY = 60.0f;
constexpr float HOT_ROOM_TEMPERATURE = 25.5f;
constexpr float COLD_ROOM_TEMPERATURE = 16.0f;
constexpr float TEMPERATURE_DIFFERENCE_THRESHOLD = 2.0f;
constexpr float STRONG_WIND_KMH = 35.0f;

float absoluteHumidity(float temperature, float relativeHumidity) {
  const float vaporPressure =
    6.112f * expf((17.67f * temperature) / (temperature + 243.5f));
  return 216.7f * (relativeHumidity / 100.0f * vaporPressure) /
         (273.15f + temperature);
}

bool isWetWeather(int code) {
  return (code >= 51 && code <= 67) ||
         (code >= 80 && code <= 82) || code >= 95;
}

bool anyWindowOpen(const SensorSnapshot& sensors) {
  const bool window1Closed = (sensors.sender1Value & 0x01) != 0;
  const bool window2Closed = (sensors.sender1Value & 0x02) != 0;
  const bool window3Closed = (sensors.sender2Value & 0x01) != 0;
  const bool window4Closed = (sensors.sender2Value & 0x02) != 0;
  return !window1Closed || !window2Closed ||
         !window3Closed || !window4Closed;
}

struct Recommendation {
  const char* code;
  const char* text;
};

Recommendation calculateRecommendation(const SensorSnapshot& sensors,
                                       const WeatherData& weather) {
  if (!roomClimate.valid || !weather.valid || weather.updatedAtMillis == 0 ||
      millis() - weather.updatedAtMillis > WEATHER_MAX_AGE_MS) {
    roomClimate.humidityComparisonValid = false;
    return {"data_unavailable", "Daten fehlen oder sind veraltet"};
  }

  roomClimate.indoorAbsoluteHumidity =
    absoluteHumidity(roomClimate.temperature, roomClimate.humidity);
  roomClimate.outdoorAbsoluteHumidity =
    absoluteHumidity(weather.temperature, weather.humidity);
  roomClimate.indoorOutdoorHumidityDifference =
    roomClimate.indoorAbsoluteHumidity - roomClimate.outdoorAbsoluteHumidity;
  roomClimate.humidityComparisonValid = true;

  const float humidityDifference =
    roomClimate.indoorOutdoorHumidityDifference;
  const bool windowStatusKnown =
    sensors.sender1Online && sensors.sender2Online;
  const bool openWindow = windowStatusKnown && anyWindowOpen(sensors);

  if (isWetWeather(weather.weatherCode) ||
      weather.windSpeed >= STRONG_WIND_KMH) {
    return openWindow
      ? Recommendation{"close_for_weather",
                       "Fenster schliessen: Regen oder starker Wind"}
      : Recommendation{"keep_closed_weather",
                       "Geschlossen lassen: Regen oder starker Wind"};
  }

  /* COMMENTED OUT: Humidity-Sensor is not reliable enough for this recommendation
  if (roomClimate.humidity >= HIGH_INDOOR_HUMIDITY &&
      humidityDifference <= -HUMIDITY_DIFFERENCE_THRESHOLD) {
    return openWindow
      ? Recommendation{"close_for_humidity",
                       "Schliessen: Aussenluft ist deutlich feuchter"}
      : Recommendation{"keep_closed_humidity",
                       "Geschlossen lassen: draussen ist es feuchter"};
  }

  if (roomClimate.humidity >= HIGH_INDOOR_HUMIDITY &&
      humidityDifference >= HUMIDITY_DIFFERENCE_THRESHOLD) {
    return openWindow
      ? Recommendation{"air_for_humidity",
                       "Lueften: draussen ist die Luft trockener"}
      : Recommendation{"open_for_humidity",
                       "Fenster oeffnen: draussen ist die Luft trockener"};
  }
  */

  if (roomClimate.temperature >= HOT_ROOM_TEMPERATURE &&
      weather.temperature <=
        roomClimate.temperature - TEMPERATURE_DIFFERENCE_THRESHOLD) {
    return openWindow
      ? Recommendation{"air_for_cooling",
                       "Offen lassen: draussen ist es deutlich kuehler"}
      : Recommendation{"open_for_cooling",
                       "Fenster oeffnen: draussen ist es deutlich kuehler"};
  }

  if (roomClimate.temperature <= COLD_ROOM_TEMPERATURE && weather.temperature <= 
      roomClimate.temperature - TEMPERATURE_DIFFERENCE_THRESHOLD) {
    return openWindow
      ? Recommendation{"close_for_cold",
                       "Schliessen: draussen ist es deutlich kuehler"}
      : Recommendation{"keep_closed_cold",
                       "Geschlossen lassen: draussen ist es kuehler"};
  }

  if (weather.temperature >=
      roomClimate.temperature + TEMPERATURE_DIFFERENCE_THRESHOLD) {
    return openWindow
      ? Recommendation{"close_for_warmth",
                       "Schliessen: draussen ist es deutlich waermer"}
      : Recommendation{"keep_closed_warmth",
                       "Geschlossen lassen: draussen ist es waermer"};
  }

  return {"no_change", "Kein besonderer Lueftungsbedarf"};
}

void updateRecommendation(const SensorSnapshot& sensors,
                          const WeatherData& weather) {
  const Recommendation current = calculateRecommendation(sensors, weather);
  const uint32_t now = millis();

  if (!hasCandidate || candidateCode != current.code) {
    candidateCode = current.code;
    candidateText = current.text;
    candidateSince = now;
    hasCandidate = true;
    if (strcmp(current.code, "data_unavailable") == 0) {
      roomClimate.recommendationCode = candidateCode;
      roomClimate.recommendation = candidateText;
    } else if (roomClimate.recommendationCode == candidateCode) {
      roomClimate.recommendation = candidateText;
    } else {
      roomClimate.recommendationCode = "evaluating";
      roomClimate.recommendation = "Neue Bedingungen werden geprueft";
    }
    return;
  }

  candidateText = current.text;
  if (roomClimate.recommendationCode != candidateCode &&
      now - candidateSince >= RECOMMENDATION_STABILITY_MS) {
    roomClimate.recommendationCode = candidateCode;
    roomClimate.recommendation = candidateText;
    Serial.printf("[LUEFTUNG] %s: %s\n",
                  roomClimate.recommendationCode.c_str(),
                  roomClimate.recommendation.c_str());
  } else if (roomClimate.recommendationCode == candidateCode &&
             roomClimate.recommendation != candidateText) {
    roomClimate.recommendation = candidateText;
  }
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

    if (isnan(humidity) || isnan(temperature) ||
        humidity < 0.0f || humidity > 100.0f ||
        temperature < -20.0f || temperature > 60.0f) {
      roomClimate.valid = false;
      roomClimate.humidityComparisonValid = false;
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
    updateRecommendation(sensors, weather);
  }
}

const RoomClimateData& data() {
  return roomClimate;
}
}
