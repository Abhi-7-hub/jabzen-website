import { z } from "zod";

// Recognition only. The client must validate arguments and obtain device permission.
export const DeviceAction = z.enum([
  "OPEN_CAMERA",
  "SET_TIMER",
  "MAPS_NAVIGATE",
  "YOUTUBE_SEARCH",
]);

export const ReportedAction = DeviceAction.or(
  z.enum([
    "LAUNCH_APP",
    "PHONE_DIAL",
    "PHONE_CALL",
    "WHATSAPP_MESSAGE",
    "GMAIL_COMPOSE",
    "CALENDAR_INSERT",
    "ALARM_SET",
    "BACKGROUND_REMINDER",
    "SOCIAL_SHARE",
  ]),
);

// Only explicit, single-purpose user commands can produce a proposal.
export function proposeAction(text: string) {
  const command = text.trim();
  const proposal = (
    type: z.infer<typeof DeviceAction>,
    title: string,
    target: string,
  ) => ({
    type,
    title,
    target,
    summary: target ? title + " — " + target : title,
  });
  if (/^(open camera|camera (kholo|open karo)|कैमरा खोलो)$/iu.test(command))
    return proposal("OPEN_CAMERA", "Open camera", "");
  const timer =
    /^(?:set (?:a )?timer for |timer )?(\d{1,5})\s*(seconds?|minutes?|hours?|sec|min|मिनट|सेकंड)(?: ka timer lagao| timer| का टाइमर लगाओ)?$/iu.exec(
      command,
    );
  if (timer && /timer|टाइमर/i.test(command)) {
    const seconds =
      Number(timer[1]) *
      (/^h/i.test(timer[2]) ? 3600 : /^(m|मि)/i.test(timer[2]) ? 60 : 1);
    if (seconds > 0 && seconds <= 86400)
      return proposal("SET_TIMER", "Set timer (seconds)", String(seconds));
  }
  const maps =
    /^(?:navigate to|maps mein dikhao|दिशा दिखाओ) (.{1,160})$/iu.exec(command);
  if (maps) return proposal("MAPS_NAVIGATE", "Open Maps", maps[1]);
  const video =
    /^(?:search youtube for|youtube (?:par |pe )?search(?: karo)?|यूट्यूब पर खोजो) (.{1,160})$/iu.exec(
      command,
    );
  return video ? proposal("YOUTUBE_SEARCH", "Search YouTube", video[1]) : null;
}
