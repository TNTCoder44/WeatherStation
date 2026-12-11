#pragma once
#include <Arduino.h>

// Hardware: ESP32-C3 SuperMini + ILI9341 + XPT2046
namespace Config {
constexpr uint8_t TFT_CS = 10;
constexpr uint8_t TFT_DC = 9;
constexpr uint8_t TFT_RST = 8;
constexpr uint8_t SPI_MOSI = 6;
constexpr uint8_t SPI_SCK = 7;
constexpr uint8_t SPI_MISO = 5;
constexpr uint8_t TOUCH_CS = 4;
constexpr uint8_t TOUCH_IRQ = 3;
constexpr uint8_t DHT_PIN = 1;

constexpr uint8_t SENDER_MAC[6] = {0x44, 0xBD, 0x8D, 0x46, 0x47, 0x50};
constexpr uint8_t SENDER2_MAC[6] = {0xB8, 0x1F, 0x3F, 0xE4, 0xED, 0x64};
constexpr uint16_t PACKET_MAGIC = 0xCAFE;

constexpr float LATITUDE = 47.0406f;
constexpr float LONGITUDE = 9.0680f;
constexpr char CITY[] = "Glarus";
constexpr char COUNTRY[] = "Schweiz";

constexpr uint32_t SENSOR_TIMEOUT_MS = 6500;
constexpr uint32_t WEATHER_INTERVAL_MS = 15UL * 60UL * 1000UL;
constexpr uint32_t WEATHER_RETRY_MS = 60UL * 1000UL;
constexpr uint32_t CLOUD_INTERVAL_MS = 30UL * 1000UL;

constexpr int RAW_X_MIN = 200;
constexpr int RAW_X_MAX = 3800;
constexpr int RAW_Y_MIN = 200;
constexpr int RAW_Y_MAX = 3800;
}
