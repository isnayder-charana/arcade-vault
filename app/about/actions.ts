"use server";

import { Resend } from "resend";
import { contactSchema, type ContactState } from "@/lib/contact";
import { buildContactEmail } from "@/lib/contact-email";

const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Sends the About page contact form to the team through Resend.
// Order: honeypot → validation → env check → send.
export async function sendContact(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const raw = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    message: field(formData, "message"),
    website: field(formData, "website"),
  };

  // Bots that fill the hidden field get a fake success and no email.
  if (raw.website !== "") {
    return { status: "sent", name: raw.name.trim() };
  }

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "invalid", error: parsed.error.issues[0].message };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM;
  if (!apiKey || !to) {
    console.error(
      "[contact] Missing env:",
      [!apiKey && "RESEND_API_KEY", !to && "CONTACT_TO_EMAIL"].filter(Boolean).join(", "),
    );
    return { status: "error" };
  }

  const { subject, html, text } = buildContactEmail(parsed.data);

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to,
      replyTo: parsed.data.email,
      subject,
      html,
      text,
    });
    if (error) {
      console.error("[contact] Resend error:", error.name, error.message);
      return { status: "error" };
    }
  } catch (err) {
    console.error("[contact] Resend request failed:", err);
    return { status: "error" };
  }

  return { status: "sent", name: parsed.data.name };
}
