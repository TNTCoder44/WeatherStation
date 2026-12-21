// Supabase Edge Function: ingest
// Set secrets in Supabase:
//   DEVICE_TOKEN = same random token as in ESP32 Secrets.h
//   SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase runtime.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const booleanFields = [
  "sensor1_detected",
  "sensor2_detected",
  "sensor3_detected",
  "sensor4_detected",
  "window1_closed",
  "window2_closed",
  "window3_closed",
  "window4_closed",
  "sensor_online",
  "sender1_online",
  "sender2_online",
  "room_climate_valid",
  "humidity_comparison_valid",
  "weather_valid",
] as const;

const countFields = [
  "sensor1_count",
  "sensor2_count",
  "sensor3_count",
  "sensor4_count",
] as const;

const ventilationCodes = new Set([
  "evaluating",
  "data_unavailable",
  "close_for_weather",
  "keep_closed_weather",
  "close_for_humidity",
  "keep_closed_humidity",
  "close_for_cold",
  "keep_closed_cold",
  "air_for_humidity",
  "open_for_humidity",
  "air_for_cooling",
  "open_for_cooling",
  "close_for_warmth",
  "keep_closed_warmth",
  "no_change",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const expectedToken = Deno.env.get("DEVICE_TOKEN");
  const suppliedToken = req.headers.get("x-device-token");

  if (!expectedToken || !suppliedToken || suppliedToken !== expectedToken) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (!isRecord(payload)) {
    return new Response("Expected a JSON object", { status: 400 });
  }
  const body = payload;

  for (const key of booleanFields) {
    if (typeof body[key] !== "boolean") {
      return new Response(`Invalid field: ${key}`, { status: 400 });
    }
  }

  for (const key of countFields) {
    if (!Number.isSafeInteger(body[key]) || Number(body[key]) < 0) {
      return new Response(`Invalid field: ${key}`, { status: 400 });
    }
  }

  if (body.sensor_online !== body.sender1_online) {
    return new Response("sensor_online must match sender1_online", { status: 400 });
  }

  if (
    body.window1_closed !== body.sensor1_detected ||
    body.window2_closed !== body.sensor2_detected ||
    body.window3_closed !== body.sensor3_detected ||
    body.window4_closed !== body.sensor4_detected
  ) {
    return new Response("Window states must match the magnet sensor values", {
      status: 400,
    });
  }

  if (
    typeof body.ventilation_code !== "string" ||
    !ventilationCodes.has(body.ventilation_code)
  ) {
    return new Response("Invalid field: ventilation_code", { status: 400 });
  }

  if (typeof body.ventilation_recommendation !== "string") {
    return new Response("Invalid field: ventilation_recommendation", { status: 400 });
  }

  if (body.room_climate_valid) {
    if (!isFiniteNumber(body.room_temperature) || !isFiniteNumber(body.room_humidity)) {
      return new Response("Invalid room climate data", { status: 400 });
    }
  }

  if (body.humidity_comparison_valid) {
    if (
      !body.room_climate_valid ||
      !body.weather_valid ||
      !isFiniteNumber(body.indoor_absolute_humidity) ||
      !isFiniteNumber(body.outdoor_absolute_humidity) ||
      !isFiniteNumber(body.indoor_outdoor_humidity_difference)
    ) {
      return new Response("Invalid indoor/outdoor humidity comparison", {
        status: 400,
      });
    }
  }

  if (body.weather_valid) {
    if (
      !isFiniteNumber(body.temperature) ||
      !isFiniteNumber(body.humidity) ||
      !isFiniteNumber(body.wind_speed) ||
      !Number.isInteger(body.weather_code) ||
      typeof body.weather_description !== "string"
    ) {
      return new Response("Invalid weather data", { status: 400 });
    }
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const row = {
    device_id: "glarus-station",
    sensor1_detected: body.sensor1_detected,
    sensor2_detected: body.sensor2_detected,
    sensor1_count: body.sensor1_count,
    sensor2_count: body.sensor2_count,
    sensor_online: body.sensor_online,
    sensor3_detected: body.sensor3_detected,
    sensor4_detected: body.sensor4_detected,
    sensor3_count: body.sensor3_count,
    sensor4_count: body.sensor4_count,
    window1_closed: body.window1_closed,
    window2_closed: body.window2_closed,
    window3_closed: body.window3_closed,
    window4_closed: body.window4_closed,
    sender1_online: body.sender1_online,
    sender2_online: body.sender2_online,
    room_climate_valid: body.room_climate_valid,
    room_temperature: body.room_climate_valid ? body.room_temperature : null,
    room_humidity: body.room_climate_valid ? body.room_humidity : null,
    humidity_comparison_valid: body.humidity_comparison_valid,
    indoor_absolute_humidity: body.humidity_comparison_valid
      ? body.indoor_absolute_humidity
      : null,
    outdoor_absolute_humidity: body.humidity_comparison_valid
      ? body.outdoor_absolute_humidity
      : null,
    indoor_outdoor_humidity_difference: body.humidity_comparison_valid
      ? body.indoor_outdoor_humidity_difference
      : null,
    ventilation_code: body.ventilation_code,
    ventilation_recommendation: body.ventilation_recommendation,
    weather_valid: body.weather_valid,
    temperature: body.weather_valid ? body.temperature : null,
    humidity: body.weather_valid ? body.humidity : null,
    wind_speed: body.weather_valid ? body.wind_speed : null,
    weather_code: body.weather_valid ? body.weather_code : null,
    weather_description: body.weather_valid ? body.weather_description : null
  };

  const { error } = await supabase.from("station_status").insert(row);
  if (error) {
    console.error(error);
    return new Response("Database insert failed", { status: 500 });
  }

  return Response.json({ ok: true });
});
