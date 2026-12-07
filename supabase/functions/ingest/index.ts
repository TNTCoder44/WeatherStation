// Supabase Edge Function: ingest
// Set secrets in Supabase:
//   DEVICE_TOKEN = same random token as in ESP32 Secrets.h
//   SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase runtime.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const expectedToken = Deno.env.get("DEVICE_TOKEN");
  const suppliedToken = req.headers.get("x-device-token");

  if (!expectedToken || !suppliedToken || suppliedToken !== expectedToken) {
    return new Response("Unauthorized", { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const boolFields = ["sensor1_detected", "sensor2_detected", "sensor_online", "weather_valid"];
  for (const key of boolFields) {
    if (typeof body[key] !== "boolean") {
      return new Response(`Invalid field: ${key}`, { status: 400 });
    }
  }

  const numberFields = ["sensor1_count", "sensor2_count"];
  for (const key of numberFields) {
    if (!Number.isInteger(body[key]) || Number(body[key]) < 0) {
      return new Response(`Invalid field: ${key}`, { status: 400 });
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
