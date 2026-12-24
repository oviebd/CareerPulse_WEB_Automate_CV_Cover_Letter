/* eslint-disable no-undef */
/**
 * Turns a CV or cover letter preview into separate pages, split where the PDF
 * splits. Added by src/services/previewPages.ts; never part of the PDF itself.
 *
 * The content is laid out in columns the size of a page. Chromium breaks
 * columns with the same rules as printed pages (break-inside, cloned padding,
 * …), so each column is exactly one PDF page. Every page element holds the
 * full column layout, shifted to show its own column.
 */
(function () {
  var opts = window.__PAGES__;
  // Whole pixels, as Chromium rounds them for print; 793.7px would wrap differently.
  var PAGE = opts.pageSize === 'Letter' ? { w: 816, h: 1056 } : { w: 794, h: 1123 };
  var PAGE_GAP = 16;
  /** Keeps anything that overflows a column out of its neighbour's page. */
  var COLUMN_GAP = 200;
  var MAX_PAGES = 30;
  /** Less content than this on the last page (one or two short sections, in px) is worth pulling back. */
  var SHORT_LAST_PAGE = 170;

  /** The PDF is rendered with print styles; the preview must be too. */
  function applyPrintStyles() {
    Array.from(document.styleSheets).forEach(function (sheet) {
      Array.from(sheet.cssRules).forEach(function (rule) {
        if (!(rule instanceof CSSMediaRule)) return;
        if (rule.media.mediaText === 'print') rule.media.mediaText = 'all';
        else if (rule.media.mediaText === 'screen') rule.media.mediaText = 'not all';
      });
    });
  }

  function addStyles() {
    var style = document.createElement('style');
    style.textContent =
      'html, body { background: #cbd5e1 !important; }' +
      'body { margin: 0 !important; padding: 0 !important; width: ' + PAGE.w + 'px !important;' +
      '  max-width: none !important; min-height: 0 !important; }' +
      // The transform makes the page the reference box for position:fixed
      // (sidebar panel, watermark), as the sheet of paper is in print.
      '.doc-page { position: relative; transform: translate(0); overflow: hidden; background: #fff;' +
      '  width: ' + PAGE.w + 'px; height: ' + PAGE.h + 'px; margin: 0 0 ' + PAGE_GAP + 'px;' +
      '  text-rendering: geometricPrecision; }' +
      '.doc-page:last-of-type { margin-bottom: 0; }' +
      '.doc-columns { position: absolute; top: 0; width: 100%; height: 100%;' +
      '  column-width: ' + PAGE.w + 'px; column-gap: ' + COLUMN_GAP + 'px; column-fill: auto; }' +
      '.doc-footer { position: absolute; left: 0; right: 0; bottom: 5.1mm; text-align: center;' +
      '  font: 6pt/1.2 Inter, system-ui, sans-serif; color: #94a3b8; }';
    document.head.appendChild(style);
  }

  function countPages(columns) {
    // A block split over n columns has n client rects.
    return Array.from(columns.children).reduce(function (n, el) {
      return Math.max(n, el.getClientRects().length);
    }, 1);
  }

  /** Height of what is on the last page, without its margins and background. */
  function lastPageContent(columns, count) {
    var left = columns.getBoundingClientRect().left + (count - 1) * (PAGE.w + COLUMN_GAP);
    var walker = document.createTreeWalker(columns, NodeFilter.SHOW_TEXT);
    var range = document.createRange();
    var top = Infinity;
    var bottom = -Infinity;
    while (walker.nextNode()) {
      if (!walker.currentNode.data.trim() || walker.currentNode.parentElement.closest('.watermark')) {
        continue;
      }
      range.selectNodeContents(walker.currentNode);
      Array.from(range.getClientRects()).forEach(function (r) {
        if (r.left < left || !r.width) return;
        top = Math.min(top, r.top);
        bottom = Math.max(bottom, r.bottom);
      });
    }
    return Math.max(0, bottom - top);
  }

  /**
   * Shortens the CV when it has to fit a number of pages, or when a small step
   * saves a last page with only a few lines. Returns the step used, 0 for none.
   */
  function tighten(columns) {
    var style = document.createElement('style');
    document.head.appendChild(style);
    function pagesAt(step) {
      style.textContent = step ? opts.tightenSteps[step - 1] : '';
      return countPages(columns);
    }

    var step = 0;
    var count = pagesAt(0);
    while (opts.fitPages && count > opts.fitPages && step < opts.tightenSteps.length) {
      count = pagesAt(++step);
    }
    if (count > 1 && lastPageContent(columns, count) < SHORT_LAST_PAGE) {
      for (var s = step + 1; s <= opts.rescueSteps; s++) {
        if (pagesAt(s) < count) return s;
      }
      pagesAt(step);
    }
    return step;
  }

  function build() {
    var content = Array.from(document.body.children).filter(function (el) {
      return el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE';
    });
    var pageClass = document.body.className;
    document.body.className = '';
    applyPrintStyles();
    addStyles();

    var first = document.createElement('div');
    first.className = (pageClass + ' doc-page').trim();
    var columns = document.createElement('div');
    columns.className = 'doc-columns';
    content.forEach(function (el) {
      columns.appendChild(el);
    });
    first.appendChild(columns);
    document.body.appendChild(first);

    var step = document.getElementById('cv-root') ? tighten(columns) : 0;
    var count = Math.min(countPages(columns), MAX_PAGES);
    for (var i = 1; i < count; i++) {
      var page = first.cloneNode(true);
      page.firstChild.style.left = -i * (PAGE.w + COLUMN_GAP) + 'px';
      document.body.appendChild(page);
    }

    if (opts.footerName) {
      document.querySelectorAll('.doc-page').forEach(function (page, index) {
        var footer = document.createElement('div');
        footer.className = 'doc-footer';
        footer.textContent =
          opts.footerName + ' — Page ' + (index + 1) + ' of ' + count;
        page.appendChild(footer);
      });
    }

    // Read by DocumentPrintPreviewFrame, and the step by pdfRenderer.ts.
    var data = document.documentElement.dataset;
    data.tightenStep = String(step);
    data.pageCount = String(count);
    data.pageWidth = String(PAGE.w);
    data.pageStride = String(PAGE.h + PAGE_GAP);
  }

  function reveal() {
    document.body.style.visibility = 'visible';
  }

  // Lay out once so the browser requests the fonts, then split with real metrics.
  void document.body.offsetHeight;
  Promise.race([
    document.fonts.ready,
    new Promise(function (resolve) {
      setTimeout(resolve, 3000);
    }),
  ])
    .then(build)
    .then(reveal, function (e) {
      // Fall back to the continuous preview.
      delete window.__PAGES__;
      reveal();
      throw e;
    });
})();
