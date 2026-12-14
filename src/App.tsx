import { useEffect, lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import "./styles/portfolio.css";
import Landing from "./pages/Landing";
import Work from "./pages/Work";
import WorkSlug from "./pages/WorkSlug";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

// The 3D explorer pulls in Three.js (~600 KB), so it is only downloaded when someone opens /explore.
const Explore = lazy(() => import("./explore/Explore"));

export default function App() {
  useEffect(() => {
    // Reloading should start fresh at the top, not wherever the browser last scrolled to.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
  }, []);
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/explore" element={<Suspense fallback={null}><Explore /></Suspense>} />
      <Route path="/work" element={<Work />} />
      <Route path="/work/:slug" element={<WorkSlug />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
