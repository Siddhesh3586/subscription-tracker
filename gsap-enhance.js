/* UNIQUE ANIMATION: Calendar Bills Wall — pages torn off the pad and
   pinned to the wall: each sheet drops in from above with a slight
   alternating tilt, then settles with a small overshoot, like a
   calendar page landing under its pin.
   Safe: no-op without GSAP / reduced-motion, never hides content in CSS,
   transform/opacity only, idempotent. */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  if (window.__uniqueAnimDone) return;
  window.__uniqueAnimDone = true;

  var gsap = window.gsap;
  if (!gsap) return; // CDN failed: page stays exactly as it was.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var hasST = typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(window.ScrollTrigger);

  /* Page-tear personality: drop from -26 with alternating ±1.2deg tilt,
     back.out(1.4) settle under the pin. */
  var CFG = { y: -26, tilt: 1.2, dur: 0.65, stagger: 0.09, ease: "back.out(1.4)" };

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function tilt(i) { return i % 2 ? -CFG.tilt : CFG.tilt; }
  function dropIn(els, delay) {
    gsap.from(els, {
      y: CFG.y, autoAlpha: 0,
      rotation: function (i) { return tilt(i); },
      duration: CFG.dur, stagger: CFG.stagger,
      ease: CFG.ease, delay: delay || 0,
      clearProps: "transform,opacity,visibility"
    });
  }

  function run() {
    /* Red month-header strip drops onto the wall first. */
    var header = document.querySelector(".topbar");
    if (header && visible(header)) dropIn([header], 0);

    /* This month's sheet: heading lines, then the date tiles pin up
       one by one, then the budget strip. */
    var heroBits = [].slice.call(
      document.querySelectorAll(".hero .eyebrow, .hero h1, .hero .sub")
    ).filter(visible);
    if (heroBits.length) dropIn(heroBits, 0.1);

    var tiles = [].slice.call(document.querySelectorAll(".stat")).filter(visible);
    if (tiles.length) dropIn(tiles, 0.28);

    var budget = document.querySelector(".budget");
    if (budget && visible(budget)) dropIn([budget], 0.55);

    /* Remaining sheets pin up as they enter view. */
    var sheets = [].slice.call(document.querySelectorAll(".panel, footer"))
      .filter(function (el) {
        return visible(el) && !el.closest("[hidden], .modal, dialog");
      });
    if (hasST && sheets.length) {
      sheets.forEach(function (el, i) {
        gsap.set(el, { y: CFG.y, autoAlpha: 0, rotation: tilt(i) });
      });
      window.ScrollTrigger.batch(sheets, {
        start: "top 94%",
        once: true,
        onEnter: function (batch) {
          gsap.to(batch, {
            y: 0, autoAlpha: 1, rotation: 0, duration: CFG.dur,
            stagger: CFG.stagger, ease: CFG.ease, overwrite: true,
            clearProps: "transform,opacity,visibility"
          });
        }
      });
      /* Safety net: nothing may stay invisible. */
      setTimeout(function () {
        sheets.forEach(function (el) {
          if (gsap.getProperty(el, "opacity") === 0) {
            gsap.set(el, { clearProps: "transform,opacity,visibility" });
          }
        });
      }, 3500);
    } else if (sheets.length) {
      dropIn(sheets, 0.7);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
