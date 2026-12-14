"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/components/session-provider";

type Section = "inicio" | "biblioteca" | "salon" | "about" | "auth" | null;

function sectionFor(pathname: string): Section {
  if (pathname === "/") return "inicio";
  if (pathname === "/games" || pathname.startsWith("/games/")) return "biblioteca";
  if (pathname === "/salon-de-la-fama") return "salon";
  if (pathname === "/about") return "about";
  if (pathname === "/login") return "auth";
  return null;
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const section = sectionFor(pathname);
  const active = (name: Section) => (section === name ? "active" : "");
  const close = () => setOpen(false);

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" className={active("inicio")}>
            Inicio
          </Link>
          <Link href="/games" className={active("biblioteca")}>
            Biblioteca
          </Link>
          <Link href="/salon-de-la-fama" className={active("salon")}>
            Salón de la Fama
          </Link>
          <Link href="/about" className={active("about")}>
            Acerca de
          </Link>
        </div>
        <div className="spacer"></div>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <button type="button" className="btn ghost auth-btn" onClick={signOut}>
            {user.name} ▾
          </button>
        ) : (
          <Link href="/login" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}
        <button
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
          aria-expanded={open}
        >
          ≡
        </button>
      </nav>

      <div className={"av-mobile-backdrop" + (open ? " open" : "")} onClick={close}></div>
      <aside className={"av-mobile-panel" + (open ? " open" : "")}>
        <div className="pixel neon-cyan mb-4 text-[11px]">MENÚ</div>
        <Link href="/" className={active("inicio")} onClick={close}>
          Inicio
        </Link>
        <Link href="/games" className={active("biblioteca")} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/salon-de-la-fama" className={active("salon")} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/about" className={active("about")} onClick={close}>
          Acerca de
        </Link>
        <Link href="/login" className={active("auth")} onClick={close}>
          {user ? "Cuenta" : "Iniciar Sesión"}
        </Link>
        <div className="flex-1"></div>
        <div className="pixel text-[9px] text-ink-faint tracking-[0.16em]!">CRÉDITOS · 03</div>
      </aside>
    </>
  );
}
