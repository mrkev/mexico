import { NavLink, Outlet } from "react-router-dom";
import { Button, buttonVariants } from "./components/ui/button";
import { setLang, useLang } from "./i18n";
import { cn } from "./lib/utils";

const PAGES = [
  { to: "/guadalajara", key: "guadalajara" },
  { to: "/censo", key: "censo" },
  { to: "/historia", key: "historia" },
] as const;

/** App shell: a top nav bar above the current route. */
export function Layout() {
  const { lang, t } = useLang();
  const other = lang === "es" ? "en" : "es";
  return (
    <div className="flex flex-col w-full h-full">
      <nav className="flex items-center gap-1 px-2 py-1 border-b shrink-0">
        {PAGES.map((page) => (
          <NavLink
            key={page.to}
            to={page.to}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-foreground aria-[current=page]:bg-muted"
            )}
          >
            {t.nav[page.key]}
          </NavLink>
        ))}
        {/* Names the language it switches to, in that language. */}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto cursor-pointer"
          lang={other}
          onClick={() => setLang(other)}
        >
          {other === "es" ? "Español" : "English"}
        </Button>
      </nav>
      <main className="flex flex-row grow min-h-0">
        <Outlet />
      </main>
    </div>
  );
}
