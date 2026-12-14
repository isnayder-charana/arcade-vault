"use client";

import {
  startTransition,
  useActionState,
  useState,
  type SubmitEvent,
} from "react";
import { sendContact } from "@/app/about/actions";
import { CONTACT_LIMITS, type ContactState } from "@/lib/contact";

const EMPTY = { name: "", email: "", message: "" };
const IDLE: ContactState = { status: "idle" };

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [shake, setShake] = useState(false);
  // The terminal result the user already closed ("ENVIAR OTRO" / "REINTENTAR").
  const [dismissed, setDismissed] = useState<ContactState | null>(null);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const [state, formAction, pending] = useActionState(
    async (prev: ContactState, formData: FormData) => {
      const next = await sendContact(prev, formData);
      if (next.status === "invalid") triggerShake();
      return next;
    },
    IDLE,
  );

  // Submitting by hand (not <form action>) keeps React from resetting the
  // form after the action, so the controlled fields keep what was typed.
  const onSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      triggerShake();
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  };

  const showResult =
    state !== dismissed &&
    (state.status === "sent" || state.status === "error");

  return (
    <form
      className={"contact-form" + (shake ? " shake" : "")}
      onSubmit={onSubmit}
    >
      {!showResult ? (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="px_kai"
              maxLength={CONTACT_LIMITS.name}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="jugador@vault.gg"
              maxLength={CONTACT_LIMITS.email}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="contact-message">MENSAJE</label>
            <textarea
              id="contact-message"
              name="message"
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Cuéntanos qué tienes en mente…"
              maxLength={CONTACT_LIMITS.message}
              disabled={pending}
            ></textarea>
          </div>

          {/* Honeypot: hidden from people, filled only by bots. */}
          <div
            className="absolute left-[10000px] h-px w-px overflow-hidden"
            aria-hidden="true"
          >
            <label htmlFor="contact-website">WEBSITE</label>
            <input
              id="contact-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </div>

          <button
            className="btn xl press w-full"
            type="submit"
            disabled={pending}
          >
            {pending ? "▶  ENVIANDO…" : "▶  ENVIAR MENSAJE"}
          </button>
          {state.status === "invalid" && (
            <div className="form-error" role="alert">
              ✕ {state.error}
            </div>
          )}
        </>
      ) : state.status === "sent" ? (
        <div className="terminal-success">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message
              --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success" role="status">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS,{" "}
              {state.name.toUpperCase()}.<span className="caret">_</span>
            </div>
            <div className="mt-4.5">
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setDismissed(state);
                  setForm(EMPTY);
                }}
              >
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="terminal-success terminal-error">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message
              --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line err">[ERR] Transmisión interrumpida.</div>
            <div className="line fail" role="alert">
              &gt; NO PUDIMOS ENVIAR TU MENSAJE. INTÉNTALO DE NUEVO EN UNOS
              MINUTOS.
              <span className="caret">_</span>
            </div>
            <div className="mt-4.5">
              <button
                className="btn ghost"
                type="button"
                onClick={() => setDismissed(state)}
              >
                REINTENTAR
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
