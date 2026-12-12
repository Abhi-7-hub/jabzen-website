import { z } from "zod";

// Recognition only. The client must validate arguments and obtain device permission.
export const DeviceAction = z.enum([
  "OPEN_CAMERA",
  "SET_TIMER",
  "MAPS_NAVIGATE",
  "YOUTUBE_SEARCH",
]);
