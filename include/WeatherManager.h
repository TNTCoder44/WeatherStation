#pragma once
#include "Types.h"

namespace WeatherManager {
  void begin();
  void update();
  const WeatherData& data();
}
