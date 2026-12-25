import { component$, isDev } from "@builder.io/qwik";
import { QwikCityProvider, RouterOutlet } from "@builder.io/qwik-city";
import { RouterHead } from "./components/router-head/router-head";

import "./global.css";
import "./sh-theme.css";
import { DevNotes } from "./components/dev-notes/dev-notes";

export default component$(() => {
  /**
   * The root of a QwikCity site always start with the <QwikCityProvider> component,
   * immediately followed by the document's <head> and <body>.
   *
   * Don't remove the `<head>` and `<body>` elements.
   */

  // viewTransition={false}: Qwik City otherwise wraps every SPA navigation in
  // document.startViewTransition(), which cross-fades a snapshot of the old page
  // into the new one. Navigating from a scrolled catalog, that fades the old
  // scrolled viewport into the new page at the top — the header and the tab /
  // breadcrumb strip visibly flash even though they are identical on both routes.
  // From an unscrolled page the two snapshots match, so nothing shows. Without
  // it, Qwik commits the DOM and sets the scroll in one synchronous block, so the
  // swap paints once.
  return (
    <QwikCityProvider viewTransition={false}>
      <head>
        <meta charset="utf-8" />
        <meta name="theme-color" content="#1a2433" />
        <meta name="google" content="notranslate" />
        {/* The Safety House mark. Explicit tags — without them the browser silently falls
            back to /favicon.ico, which used to be the inherited pinwheel. */}
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Black+Ops+One&display=swap" rel="stylesheet" />

        {!isDev && (
          <link
            rel="manifest"
            href={`${import.meta.env.BASE_URL}manifest.json`}
          />
        )}
        <RouterHead />
        <style dangerouslySetInnerHTML={`
          html{overflow-y:scroll}
          body.loading{opacity:0}
          body.ready{opacity:1;transition:opacity 0.1s ease}
        `} />
        {/* Theme before first paint (no light flash for dark-mode visitors). */}
        <script dangerouslySetInnerHTML={`(function(){try{var t=localStorage.getItem('sh-theme');document.documentElement.dataset.theme=t==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}})()`} />
        {/* Wide screens: the page keeps the proportions it has at 1536px and
            grows with the window, instead of stopping at a fixed column with
            margins either side. Set before first paint so nothing jumps.
            It is not used to shrink the page: parts of the layout are sized in
            viewport units, which zoom does not scale, so they come apart. */}
        <script dangerouslySetInnerHTML={`(function(){var B=1536,d=document.documentElement;function f(){var w=window.innerWidth;d.style.zoom=w>B?(w/B).toFixed(4):''}f();addEventListener('resize',f)})()`} />
      </head>
      <body lang="en" translate="no" class="notranslate loading">
        <RouterOutlet />
        {/* Dev server only: the note button for leaving notes on the page. */}
        {import.meta.env.DEV && <DevNotes />}
        <script dangerouslySetInnerHTML="(function(){function r(){document.body.classList.remove('loading');document.body.classList.add('ready')}if(document.readyState!=='loading'){r()}else{document.addEventListener('DOMContentLoaded',r)}})()" />
      </body>
    </QwikCityProvider>
  );
});
