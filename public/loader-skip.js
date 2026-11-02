// Hide the static intro loader for visitors who already saw it this session,
// and for anyone asking the OS for reduced motion.
(function () {
  try {
    if (
      sessionStorage.getItem("pq:loaderSeen") === "1" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document.getElementById("pq-static-loader").style.display = "none";
    }
  } catch (e) {}
})();
