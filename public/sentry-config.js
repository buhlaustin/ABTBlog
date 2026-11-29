/**
 * Silent stub when a tag expects window.Sentry without loading @sentry/browser.
 * Avoids console noise from legacy GTM/custom HTML init scripts.
 */
(function () {
  if (typeof window === "undefined" || window.Sentry) return;
  const noop = function () {};
  window.Sentry = {
    init: noop,
    captureException: noop,
    captureMessage: noop,
    setUser: noop,
    setTag: noop,
    setContext: noop,
    addBreadcrumb: noop,
    withScope: function (cb) {
      cb({ setTag: noop, setContext: noop, setLevel: noop });
    },
  };
})();