import { z } from "zod";

/** The contact form's rules, shared by the website, the app and the API (db: contact_message). */

export const CONTACT_TOPICS = ["Help", "Feedback", "Bug", "Privacy", "Other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const TOPIC_LABELS: Record<ContactTopic, string> = {
  Help: "I need help",
  Feedback: "Feedback or an idea",
  Bug: "Something's broken",
  Privacy: "My data and privacy",
  Other: "Something else",
};

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(100),
  email: z.email("Enter an email we can reply to").max(254),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(5, "Write a little more").max(4000, "Keep it under 4,000 characters"),
  source: z.enum(["website", "app"]),
  /** A field people never see. Bots fill it in; anything sent with it is quietly dropped. */
  company: z.string().max(200).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
