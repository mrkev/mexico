import { NavLink, Outlet } from "react-router-dom";
import { buttonVariants } from "./components/ui/button";
import { cn } from "./lib/utils";

const PAGES = [
  { to: "/guadalajara", label: "Guadalajara" },
  { to: "/censo", label: "Censo" },
  { to: "/historia", label: "Historia" },
];

/** App shell: a top nav bar above the current route. */
export function Layout() {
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
            {page.label}
          </NavLink>
        ))}
      </nav>
      <main className="flex flex-row grow min-h-0">
        <Outlet />
      </main>
    </div>
  );
}
