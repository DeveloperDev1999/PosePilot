import SiteHeader from "@/components/ui/SiteHeader";
import { NavigationLink } from "@/components/ui/navigation-loader";

export default function NotFoundExperience() {
  return (
    <main className="flex min-h-screen flex-col px-4 py-4 sm:px-8">
      <SiteHeader />
      <div className="flex flex-1 flex-col justify-center py-16">
        <p className="label text-mute">Error 404</p>
        <h1 className="display mt-4 text-[clamp(4rem,16vw,14rem)]">
          Out of
          <br />
          <span className="accent text-signal">range.</span>
        </h1>
        <p className="mt-8 max-w-md text-lg">This page doesn&rsquo;t exist, or it moved.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <NavigationLink href="/" loadingLabel="Opening home" className="btn">
            Home
          </NavigationLink>
          <NavigationLink href="/session" loadingLabel="Opening exercises" className="btn btn-ghost">
            Exercises
          </NavigationLink>
        </div>
      </div>
    </main>
  );
}
