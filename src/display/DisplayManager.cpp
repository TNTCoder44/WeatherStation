#include "DisplayManager.h"
#include "Config.h"
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <XPT2046_Touchscreen.h>

namespace {
Adafruit_ILI9341 tft(Config::TFT_CS, Config::TFT_DC, Config::TFT_RST);
XPT2046_Touchscreen touch(Config::TOUCH_CS, Config::TOUCH_IRQ);

enum Page { DASHBOARD, STATISTICS, WEATHER, SETTINGS, ROOM_CLIMATE };
Page page = DASHBOARD;
Page renderedPage = DASHBOARD;
int requestedPage = -1;
bool touchWasPressed = false;
SensorSnapshot lastSensors{};
WeatherData lastWeather{};
RoomClimateData lastRoomClimate{};
bool lastWifi = false;
uint8_t lastChannel = 0;
bool hasRendered = false;

bool allSendersOnline(const SensorSnapshot& s) {
  return s.sender1Online && s.sender2Online;
}

int sensorState(bool online, uint8_t value, uint8_t mask) {
  return online ? ((value & mask) ? 1 : 0) : -1;
}

void header(const char* title, bool online) {
  tft.fillRect(0, 0, 240, 42, ILI9341_BLACK);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(10, 12);
  tft.print(title);
  tft.fillCircle(165, 16, 5, online ? ILI9341_GREEN : ILI9341_RED);
  tft.setTextSize(1);
  tft.setTextColor(online ? ILI9341_GREEN : ILI9341_RED);
  tft.setCursor(175, 13);
  tft.print(online ? "ONLINE" : "OFFLINE");
}
void navigation() {
  const char* labels[] = {"Dash", "Stats", "Wetter", "Setup", "Raum"};
  constexpr int itemWidth = 48;
  tft.fillRect(0, 278, 240, 42, ILI9341_DARKGREY);
  for (int i = 0; i < 5; ++i) {
    tft.fillRect(i * itemWidth + 1, 280, itemWidth - 2, 38,
                 static_cast<int>(page) == i ? ILI9341_BLUE : ILI9341_DARKGREY);
    tft.setTextSize(1);
    tft.setTextColor(ILI9341_WHITE);
    tft.setCursor(i * itemWidth + 5, 295);
    tft.print(labels[i]);
  }
}
void sensorTile(int x, int y, const char* name, int state) {
  uint16_t color = state < 0 ? ILI9341_DARKGREY :
                   state ? ILI9341_GREEN : ILI9341_RED;
  const char* label = state < 0 ? "OFFLINE / ?" :
                      state ? "ZU" : "OFFEN";
  tft.fillRoundRect(x, y, 105, 72, 7, color);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(1.5);
  
  tft.setCursor(x + 8, y + 10);
  tft.print(name);
  tft.setTextSize(1);
  tft.setCursor(x + 8, y + 43);
  tft.print(label);
}
void drawDashboard(const SensorSnapshot& s) {
  header("MAGNET SENSOR", allSendersOnline(s));
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_CYAN);
  tft.setCursor(12, 49);
  tft.print("4-FENSTER WIRELESS MONITOR");
  sensorTile(10, 68, "Fenster 1", sensorState(s.sender1Online, s.sender1Value, 0x01));
  sensorTile(125, 68, "Fenster 2", sensorState(s.sender1Online, s.sender1Value, 0x02));
  sensorTile(10, 151, "Fenster 3", sensorState(s.sender2Online, s.sender2Value, 0x01));
  sensorTile(125, 151, "Fenster 4", sensorState(s.sender2Online, s.sender2Value, 0x02));
  tft.setTextColor(ILI9341_DARKGREY);
  tft.setTextSize(1);
  tft.setCursor(12, 239);
  tft.print("Gruen = Magnet / Fenster zu");
  tft.setCursor(12, 253);
  tft.print("Rot = kein Magnet / Fenster offen");
}

void drawStatistics(const SensorSnapshot& s) {
  header("STATISTICS", allSendersOnline(s));
  const uint32_t counts[] = {
    s.sensor1Count, s.sensor2Count, s.sensor3Count, s.sensor4Count
  };
  for (int i = 0; i < 4; ++i) {
    const int y = 52 + i * 51;
    tft.setTextColor(ILI9341_WHITE);
    tft.setTextSize(1);
    tft.setCursor(15, y);
    tft.printf("Fenster %d schliessungen", i + 1);
    tft.setTextColor(ILI9341_GREEN);
    tft.setTextSize(2);
    tft.setCursor(15, y + 13);
    tft.print(counts[i]);
  }
}

void drawWeatherContent(const WeatherData& w) {
  tft.fillRect(0, 42, 240, 236, ILI9341_BLACK);
  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(1);
  tft.setCursor(12, 49);
  tft.print("Glarus, Schweiz");
  if (!w.valid) {
    tft.setTextColor(ILI9341_YELLOW);
    tft.setTextSize(2);
    tft.setCursor(15, 120);
    tft.print("Wetterdaten");
    tft.setCursor(15, 150);
    tft.print("nicht verfuegbar");
  } else {
    tft.setTextColor(ILI9341_YELLOW);
    tft.setTextSize(4);
    tft.setCursor(15, 75);
    tft.print(w.temperature, 1);
    tft.print(" C");
    tft.setTextColor(ILI9341_CYAN);
    tft.setTextSize(2);
    tft.setCursor(15, 125);
    tft.print(w.description);
    tft.setTextColor(ILI9341_WHITE);
    tft.setCursor(15, 165);
    tft.print("Feuchte: ");
    tft.print(w.humidity, 0);
    tft.print("%");
    tft.setCursor(15, 200);
    tft.print("Wind: ");
    tft.print(w.windSpeed, 1);
    tft.print(" km/h");
  }
  tft.setTextColor(ILI9341_DARKGREY);
  tft.setTextSize(1);
  tft.setCursor(12, 260);
  tft.print("Update alle 15 Minuten");
}

void drawSettings(bool wifi, uint8_t channel) {
  header("SETTINGS", wifi);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(12, 55);
  tft.print("ESP-NOW");
  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(1);
  tft.setCursor(12, 80);
  tft.print("Sender 1: 44:BD:8D:46:47:50");
  tft.setCursor(12, 100);
  tft.print("Sender 2: B8:1F:3F:E4:ED:64");
  tft.setCursor(12, 125);
  tft.print("ESP-NOW Kanal: ");
  tft.print(channel);
  tft.setCursor(12, 145);
  tft.print("Timeout: 6500 ms");
  tft.setCursor(12, 175);
  tft.print("WLAN:");
  tft.setCursor(12, 190);
  tft.print(wifi ? "CONNECTED" : "DISCONNECTED");
  tft.setCursor(12, 215);
  tft.print("DHT11: GPIO1");
  tft.setCursor(12, 235);
  tft.print("Glarus + Open-Meteo");
}

void drawRoomDHTValues(const RoomClimateData& room) {
  tft.fillRect(70, 66, 160, 25, ILI9341_BLACK);
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_YELLOW);
  tft.setCursor(75, 68);
  if (room.valid) {
    tft.print(room.temperature, 1);
    tft.print(" C");
  } else {
    tft.print("--.- C");
  }

  tft.fillRect(92, 94, 138, 25, ILI9341_BLACK);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(97, 96);
  if (room.valid) {
    tft.print(room.humidity, 0);
    tft.print(" %");
  } else {
    tft.print("-- %");
  }
}

void drawRoomOutdoorTemperature(const WeatherData& weather) {
  tft.fillRect(105, 149, 125, 17, ILI9341_BLACK);
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(108, 151);
  if (weather.valid) {
    tft.print(weather.temperature, 1);
    tft.print(" C");
  } else {
    tft.print("keine Daten");
  }
}

void drawRoomWindowStatus(const SensorSnapshot& s) {
  tft.fillRect(75, 178, 155, 32, ILI9341_BLACK);
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_WHITE);
  for (int i = 0; i < 4; ++i) {
    const bool sender1 = i < 2;
    const uint8_t value = sender1 ? s.sender1Value : s.sender2Value;
    const bool online = sender1 ? s.sender1Online : s.sender2Online;
    const bool closed = (value & (1U << (i % 2))) != 0;
    tft.setCursor(78, 178 + i * 8);
    tft.printf("Fenster %d: ", i + 1);
    if (!online) tft.print("unbekannt");
    else tft.print(closed ? "geschlossen" : "offen");
  }
}

void drawRoomHumidityComparison(const RoomClimateData& room) {
  tft.fillRect(10, 164, 220, 13, ILI9341_BLACK);
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(10, 166);
  if (!room.humidityComparisonValid) {
    tft.print("Feuchtevergleich: nicht verfuegbar");
    return;
  }
  tft.print("Abs. Feuchte I/A: ");
  tft.print(room.indoorAbsoluteHumidity, 1);
  tft.print("/");
  tft.print(room.outdoorAbsoluteHumidity, 1);
  tft.print(" g/m3");
}

void drawRoomRecommendation(const RoomClimateData& room) {
  tft.fillRoundRect(8, 210, 224, 59, 6, ILI9341_DARKGREY);
  const bool needsCaution =
    room.recommendationCode.startsWith("close") ||
    room.recommendationCode.startsWith("keep_closed");
  const bool needsAttention =
    room.recommendationCode == "data_unavailable" ||
    room.recommendationCode == "evaluating";
  tft.setTextColor(needsAttention ? ILI9341_YELLOW :
                   needsCaution ? ILI9341_ORANGE : ILI9341_GREEN);
  tft.setTextSize(1);
  tft.setCursor(15, 215);
  tft.print("EMPFEHLUNG");
  tft.fillRect(14, 229, 212, 34, ILI9341_DARKGREY);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(15, 232);
  if (room.recommendation.length() > 31) {
    tft.println(room.recommendation.substring(0, 31));
    tft.setCursor(15, 245);
    tft.print(room.recommendation.substring(31, 62));
  } else {
    tft.print(room.recommendation);
  }
}

void drawRoomClimate(const SensorSnapshot& s, const WeatherData& weather,
                     const RoomClimateData& room) {
  header("RAUMKLIMA", allSendersOnline(s));
  tft.setTextSize(1);
  tft.setTextColor(ILI9341_CYAN);
  tft.setCursor(10, 48);
  tft.print("Innenraum (DHT11 / GPIO1)");
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_YELLOW);
  tft.setCursor(12, 68);
  tft.print("Temp:");
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(12, 96);
  tft.print("Feuchte:");
  tft.drawFastHLine(10, 126, 220, ILI9341_DARKGREY);
  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(1);
  tft.setCursor(10, 135);
  tft.print("Aussen in Glarus (Open-Meteo)");
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(10, 151);
  tft.print("Temperatur:");
  drawRoomDHTValues(room);
  drawRoomOutdoorTemperature(weather);
  drawRoomHumidityComparison(room);
  drawRoomWindowStatus(s);
  drawRoomRecommendation(room);
}

void draw(const SensorSnapshot& s, const WeatherData& w,
          const RoomClimateData& room, bool wifi, uint8_t channel) {
  tft.fillScreen(ILI9341_BLACK);
  switch (page) {
    case DASHBOARD:
      drawDashboard(s);
      break;
    case STATISTICS:
      drawStatistics(s);
      break;
    case WEATHER:
      header("WEATHER", wifi);
      drawWeatherContent(w);
      break;
    case SETTINGS:
      drawSettings(wifi, channel);
      break;
    case ROOM_CLIMATE:
      drawRoomClimate(s, w, room);
      break;
  }
  navigation();
}

void drawDashboardUpdates(const SensorSnapshot& s) {
  const int oldStates[] = {
    sensorState(lastSensors.sender1Online, lastSensors.sender1Value, 0x01),
    sensorState(lastSensors.sender1Online, lastSensors.sender1Value, 0x02),
    sensorState(lastSensors.sender2Online, lastSensors.sender2Value, 0x01),
    sensorState(lastSensors.sender2Online, lastSensors.sender2Value, 0x02)
  };
  const int newStates[] = {
    sensorState(s.sender1Online, s.sender1Value, 0x01),
    sensorState(s.sender1Online, s.sender1Value, 0x02),
    sensorState(s.sender2Online, s.sender2Value, 0x01),
    sensorState(s.sender2Online, s.sender2Value, 0x02)
  };
  const int xs[] = {10, 125, 10, 125};
  const int ys[] = {68, 68, 151, 151};
  for (int i = 0; i < 4; ++i) {
    if (oldStates[i] != newStates[i]) {
      char name[] = "Sensor 1";
      name[7] = static_cast<char>('1' + i);
      sensorTile(xs[i], ys[i], name, newStates[i]);
    }
  }
}

void drawStatisticsUpdates(const SensorSnapshot& s) {
  const uint32_t previous[] = {
    lastSensors.sensor1Count, lastSensors.sensor2Count,
    lastSensors.sensor3Count, lastSensors.sensor4Count
  };
  const uint32_t current[] = {
    s.sensor1Count, s.sensor2Count, s.sensor3Count, s.sensor4Count
  };
  for (int i = 0; i < 4; ++i) {
    if (previous[i] == current[i]) continue;
    const int y = 52 + i * 51;
    tft.fillRect(10, y, 220, 48, ILI9341_BLACK);
    tft.setTextColor(ILI9341_WHITE);
    tft.setTextSize(1);
    tft.setCursor(15, y);
    tft.printf("Fenster %d schliessungen", i + 1);
    tft.setTextColor(ILI9341_GREEN);
    tft.setTextSize(2);
    tft.setCursor(15, y + 13);
    tft.print(current[i]);
  }
}

void drawWeatherUpdates(const WeatherData& w) {
  drawWeatherContent(w);
}

void drawSettingsUpdates(bool wifi, uint8_t channel) {
  if (lastChannel != channel) {
    tft.fillRect(10, 120, 220, 20, ILI9341_BLACK);
    tft.setTextColor(ILI9341_CYAN);
    tft.setTextSize(1);
    tft.setCursor(12, 125);
    tft.print("ESP-NOW Kanal: ");
    tft.print(channel);
  }
  if (lastWifi != wifi) header("SETTINGS", wifi);
}

bool weatherChanged(const WeatherData& a, const WeatherData& b) {
  return a.valid != b.valid ||
         a.temperature != b.temperature ||
         a.humidity != b.humidity ||
         a.windSpeed != b.windSpeed ||
         a.weatherCode != b.weatherCode ||
         a.description != b.description;
}

void drawChanged(const SensorSnapshot& s, const WeatherData& w,
                 const RoomClimateData& room, bool wifi, uint8_t channel) {
  if (!hasRendered) return;

  switch (page) {
    case DASHBOARD:
      if (allSendersOnline(lastSensors) != allSendersOnline(s)) {
        header("MAGNET SENSOR", allSendersOnline(s));
      }
      drawDashboardUpdates(s);
      break;
    case STATISTICS:
      if (allSendersOnline(lastSensors) != allSendersOnline(s)) {
        header("STATISTICS", allSendersOnline(s));
      }
      drawStatisticsUpdates(s);
      break;
    case WEATHER:
      if (lastWifi != wifi) header("WEATHER", wifi);
      if (weatherChanged(lastWeather, w)) drawWeatherUpdates(w);
      break;
    case SETTINGS:
      drawSettingsUpdates(wifi, channel);
      break;
    case ROOM_CLIMATE:
      if (allSendersOnline(lastSensors) != allSendersOnline(s)) {
        header("RAUMKLIMA", allSendersOnline(s));
      }
      if (lastRoomClimate.valid != room.valid ||
          lastRoomClimate.temperature != room.temperature ||
          lastRoomClimate.humidity != room.humidity) {
        drawRoomDHTValues(room);
      }
      if (weatherChanged(lastWeather, w)) drawRoomOutdoorTemperature(w);
      if (lastRoomClimate.humidityComparisonValid !=
            room.humidityComparisonValid ||
          lastRoomClimate.indoorAbsoluteHumidity !=
            room.indoorAbsoluteHumidity ||
          lastRoomClimate.outdoorAbsoluteHumidity !=
            room.outdoorAbsoluteHumidity) {
        drawRoomHumidityComparison(room);
      }
      if (lastSensors.sender1Online != s.sender1Online ||
          lastSensors.sender2Online != s.sender2Online ||
          lastSensors.sender1Value != s.sender1Value ||
          lastSensors.sender2Value != s.sender2Value) {
        drawRoomWindowStatus(s);
      }
      if (lastRoomClimate.recommendationCode != room.recommendationCode ||
          lastRoomClimate.recommendation != room.recommendation) {
        drawRoomRecommendation(room);
      }
      break;
  }
}
}

namespace DisplayManager {
void begin() {
  SPI.begin(Config::SPI_SCK, Config::SPI_MISO, Config::SPI_MOSI, Config::TFT_CS);
  tft.begin();
  tft.setRotation(0);
  touch.begin();
  touch.setRotation(0);
  tft.fillScreen(ILI9341_BLACK);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(15, 100);
  tft.print("Starting...");
}
void update(const SensorSnapshot& s, const WeatherData& w,
            const RoomClimateData& room, bool wifiConnected,
            uint8_t wifiChannel) {
  const bool touchPressed = touch.touched();
  const bool newTouch = touchPressed && !touchWasPressed;
  if (!touchPressed) {
    touchWasPressed = false;
  } else {
    touchWasPressed = true;
  }

  if (newTouch) {
    TS_Point p = touch.getPoint();
    int x = constrain(map(p.x, Config::RAW_X_MIN, Config::RAW_X_MAX, 0, 240), 0, 239);
    int y = constrain(map(p.y, Config::RAW_Y_MIN, Config::RAW_Y_MAX, 0, 320), 0, 319);
    Serial.printf("[TOUCH] raw=(%d,%d) pressure=%d screen=(%d,%d)\n",
                  p.x, p.y, p.z, x, y);
    if (y >= 260) {
      requestedPage = x / 48;
      page = static_cast<Page>(requestedPage);
    }
  }

  if (!hasRendered || page != renderedPage) {
    draw(s, w, room, wifiConnected, wifiChannel);
    renderedPage = page;
    hasRendered = true;
  } else {
    drawChanged(s, w, room, wifiConnected, wifiChannel);
  }

  lastSensors = s;
  lastWeather = w;
  lastRoomClimate = room;
  lastWifi = wifiConnected;
  lastChannel = wifiChannel;
}
bool consumePageChange(int& outPage) {
  if (requestedPage < 0) return false;
  outPage = requestedPage;
  requestedPage = -1;
  return true;
}
}
