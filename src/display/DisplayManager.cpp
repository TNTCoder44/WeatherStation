#include "DisplayManager.h"
#include "Config.h"
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <XPT2046_Touchscreen.h>

namespace {
Adafruit_ILI9341 tft(Config::TFT_CS, Config::TFT_DC, Config::TFT_RST);
XPT2046_Touchscreen touch(Config::TOUCH_CS, Config::TOUCH_IRQ);

enum Page { DASHBOARD, STATISTICS, WEATHER, SETTINGS };
Page page = DASHBOARD;
int requestedPage = -1;
uint32_t lastTouch = 0;
uint32_t lastDraw = 0;
constexpr uint32_t TOUCH_COOLDOWN = 250;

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
  const char* labels[] = {"Dash", "Stats", "Wetter", "Setup"};
  tft.fillRect(0, 278, 240, 42, ILI9341_DARKGREY);
  for (int i = 0; i < 4; ++i) {
    tft.fillRect(i * 60 + 1, 280, 58, 38,
                 static_cast<int>(page) == i ? ILI9341_BLUE : ILI9341_DARKGREY);
    tft.setTextSize(1);
    tft.setTextColor(ILI9341_WHITE);
    tft.setCursor(i * 60 + 7, 295);
    tft.print(labels[i]);
  }
}
void sensorTile(int y, const char* name, int state) {
  uint16_t color = state < 0 ? ILI9341_DARKGREY :
                   state ? ILI9341_GREEN : ILI9341_RED;
  const char* label = state < 0 ? "UNKNOWN / OFFLINE" :
                      state ? "MAGNET DETECTED" : "NO MAGNET";
  tft.fillRoundRect(10, y, 220, 72, 8, color);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(20, y + 10);
  tft.print(name);
  tft.setTextSize(1);
  tft.setCursor(20, y + 43);
  tft.print(label);
}
void draw(const SensorSnapshot& s, const WeatherData& w,
          bool wifi, uint8_t channel) {
  tft.fillScreen(ILI9341_BLACK);
  switch (page) {
    case DASHBOARD:
      header("MAGNET SENSOR", s.online);
      tft.setTextColor(ILI9341_CYAN);
      tft.setTextSize(1);
      tft.setCursor(12, 49);
      tft.print("WIRELESS MONITOR");
      sensorTile(65, "Sensor 1", s.online ? ((s.value & 1) ? 1 : 0) : -1);
      sensorTile(148, "Sensor 2", s.online ? ((s.value & 2) ? 1 : 0) : -1);
      tft.setTextColor(ILI9341_YELLOW);
      tft.setTextSize(2);
      tft.setCursor(15, 238);
      tft.print("Multiplex: ");
      tft.print(s.online ? String(s.value) : "-");
      break;
    case STATISTICS:
      header("STATISTICS", s.online);
      tft.setTextColor(ILI9341_WHITE);
      tft.setTextSize(2);
      tft.setCursor(15, 65); tft.print("Sensor 1 events");
      tft.setTextColor(ILI9341_GREEN);
      tft.setTextSize(3);
      tft.setCursor(15, 95); tft.print(s.sensor1Count);
      tft.setTextColor(ILI9341_WHITE);
      tft.setTextSize(2);
      tft.setCursor(15, 145); tft.print("Sensor 2 events");
      tft.setTextColor(ILI9341_GREEN);
      tft.setTextSize(3);
      tft.setCursor(15, 175); tft.print(s.sensor2Count);
      tft.setTextColor(ILI9341_CYAN);
      tft.setTextSize(2);
      tft.setCursor(15, 225); tft.print("State: ");
      tft.print(s.online ? "ONLINE" : "OFFLINE");
      break;
    case WEATHER:
      header("WEATHER", wifi);
      tft.setTextColor(ILI9341_CYAN);
      tft.setTextSize(1);
      tft.setCursor(12, 49); tft.print("Glarus, Schweiz");
      if (!w.valid) {
        tft.setTextColor(ILI9341_YELLOW);
        tft.setTextSize(2);
        tft.setCursor(15, 120); tft.print("Wetterdaten");
        tft.setCursor(15, 150); tft.print("nicht verfuegbar");
      } else {
        tft.setTextColor(ILI9341_YELLOW);
        tft.setTextSize(4);
        tft.setCursor(15, 75); tft.print(w.temperature, 1); tft.print(" C");
        tft.setTextColor(ILI9341_CYAN);
        tft.setTextSize(2);
        tft.setCursor(15, 125); tft.print(w.description);
        tft.setTextColor(ILI9341_WHITE);
        tft.setCursor(15, 165); tft.print("Feuchte: ");
        tft.print(w.humidity, 0); tft.print("%");
        tft.setCursor(15, 200); tft.print("Wind: ");
        tft.print(w.windSpeed, 1); tft.print(" km/h");
      }
      tft.setTextColor(ILI9341_DARKGREY);
      tft.setTextSize(1);
      tft.setCursor(12, 260); tft.print("Update alle 15 Minuten");
      break;
    case SETTINGS:
      header("SETTINGS", wifi);
      tft.setTextColor(ILI9341_WHITE);
      tft.setTextSize(2);
      tft.setCursor(12, 55); tft.print("ESP-NOW");
      tft.setTextSize(1);
      tft.setTextColor(ILI9341_CYAN);
      tft.setCursor(12, 80); tft.print("Sender MAC:");
      tft.setCursor(12, 95); tft.print("44:BD:8D:46:47:50");
      tft.setCursor(12, 120); tft.print("WLAN-Kanal: "); tft.print(channel);
      tft.setCursor(12, 145); tft.print("Timeout: 6500 ms");
      tft.setCursor(12, 175); tft.print("WLAN:");
      tft.setCursor(12, 190); tft.print(wifi ? "CONNECTED" : "DISCONNECTED");
      tft.setCursor(12, 215); tft.print("Glarus + Open-Meteo");
      break;
  }
  navigation();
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
            bool wifiConnected, uint8_t wifiChannel) {
  if (touch.touched() && millis() - lastTouch >= TOUCH_COOLDOWN) {
    TS_Point p = touch.getPoint();
    int x = constrain(map(p.x, Config::RAW_X_MIN, Config::RAW_X_MAX, 0, 240), 0, 239);
    int y = constrain(map(p.y, Config::RAW_Y_MIN, Config::RAW_Y_MAX, 0, 320), 0, 319);
    if (y >= 278) {
      requestedPage = x < 60 ? DASHBOARD : x < 120 ? STATISTICS :
                      x < 180 ? WEATHER : SETTINGS;
      page = static_cast<Page>(requestedPage);
      lastTouch = millis();
      lastDraw = 0;
    }
  }

  // Redraw only when data/page changes are requested by the main loop,
  // or periodically to refresh online status and weather.
  if (millis() - lastDraw >= 1000UL) {
    draw(s, w, wifiConnected, wifiChannel);
    lastDraw = millis();
  }
}
bool consumePageChange(int& outPage) {
  if (requestedPage < 0) return false;
  outPage = requestedPage;
  requestedPage = -1;
  return true;
}
}
