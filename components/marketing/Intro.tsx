// Opening sequence for the home page: a heartbeat trace draws, a calibration count runs to 100,
// then the sheet lifts. Pure CSS (see .intro in globals.css) so it can never get stuck;
// the inline script hides it on repeat visits within the same browser session.
const seenScript = `try{if(sessionStorage.getItem("pp-intro"))document.documentElement.dataset.introSeen="1";else sessionStorage.setItem("pp-intro","1")}catch(e){document.documentElement.dataset.introSeen="1"}`;

export default function Intro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: seenScript }} />
      <div className="intro" aria-hidden="true">
        <div className="intro-inner">
          <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="intro-trace">
            <path
              d="M0 60 H300 L318 60 L330 40 L342 60 L380 60 L392 70 L404 8 L418 108 L430 52 L446 60 L520 60 L536 50 L552 60 L1000 60"
              pathLength={1}
            />
          </svg>
          <div className="intro-meta">
            <span>PosePilot</span>
            <span className="intro-count" />
          </div>
        </div>
      </div>
    </>
  );
}
