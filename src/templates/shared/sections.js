/* eslint-disable no-undef */
(function () {
  function esc(s) {
    if (s == null || s === '') return '';
    return styled(
      String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
    );
  }

  /** Font, size and colour of a part of the text, as a style attribute's value. */
  function lookCss(font, size, color) {
    return (
      (/^[A-Za-z][A-Za-z0-9 ]*$/.test(font || '') ? "font-family:'" + font + "',sans-serif;" : '') +
      (/^\d+(\.5)?$/.test(size || '') ? 'font-size:' + size + 'pt;' : '') +
      (/^#[0-9a-f]{6}$/.test(color || '') ? 'color:' + color + ';' : '')
    );
  }

  /** Bold, links, colours and so on, as written into the text by withStyledText (lib/cv-text-format.ts). */
  function styled(h) {
    if (!/[\ue000-\ue005]/.test(h)) return h;
    return h
      .replace(/\ue000([\ue010-\ue017])([^\ue001]*)\ue001([^\ue002]*)\ue002/g, function (m, f, look, text) {
        var parts = look.split('\ue005');
        var href = /^(https?|mailto):/i.test(parts[0]) ? parts[0] : '';
        var css = lookCss(parts[1], parts[2], parts[3]);
        var flags = f.charCodeAt(0) - 0xe010;
        if (flags & 4) text = '<u>' + text + '</u>';
        if (flags & 2) text = '<i>' + text + '</i>';
        if (flags & 1) text = '<b>' + text + '</b>';
        if (css) text = '<cv-s style="' + css + '">' + text + '</cv-s>';
        return href ? '<a href="' + href + '">' + text + '</a>' : text;
      })
      .replace(/\ue000[\ue010-\ue017][^\ue001]*\ue001|[\ue000-\ue005]/g, '');
  }

  function plain(s) {
    return styled(str(s)).replace(/<\/?(?:b|i|u|a|cv-s)(?: (?:href|style)="[^"]*")?>/g, '');
  }

  /** Cuts a text in two after `at` visible characters; both parts keep their styles. */
  function splitStyled(s, at) {
    var cut = 0;
    var open = '';
    var seen = 0;
    (s.match(/\ue000[\ue010-\ue017][^\ue001]*\ue001|[\s\S]/g) || []).some(function (t) {
      if (seen === at) return true;
      if (t.charAt(0) === '\ue000') open = t;
      else if (t === '\ue002') open = '';
      else seen += 1;
      cut += t.length;
      return false;
    });
    return [s.slice(0, cut) + (open ? '\ue002' : ''), open + s.slice(cut)];
  }

  /** Bold inside bold text, or italic inside italic, has to stand out as well. */
  function contrastStyles(root) {
    root.querySelectorAll('b, i').forEach(function (el) {
      if (el.className) return;
      var around = getComputedStyle(el.parentElement);
      if (el.tagName === 'B') el.style.fontWeight = parseInt(around.fontWeight, 10) >= 600 ? '400' : '700';
      else el.style.fontStyle = around.fontStyle === 'normal' ? 'italic' : 'normal';
    });
  }

  // Skill category labels are sometimes stored as raw lowercase/kebab keys
  // (e.g. "soft-skills" from a legacy import). Title-case those; leave
  // anything the user already mixed-cased (e.g. "UI/UX") untouched.
  function skillCatLabel(category) {
    var c = category || '';
    if (!c || /[A-Z]/.test(c)) return c;
    return c
      .split(/[\s_-]+/)
      .filter(Boolean)
      .map(function (word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  var MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  function str(v) {
    return v == null ? '' : String(v).trim();
  }

  /** Non-blank strings only — the editor can hold empty rows while typing. */
  function nonBlank(list) {
    return (list || []).filter(function (x) {
      return str(x) !== '';
    });
  }

  /** Escape each part and join the non-empty ones, so no separator is left dangling. */
  function joinEsc(parts, sep) {
    return nonBlank(parts).map(esc).join(sep);
  }

  /** Set only for the editor's live preview, never for the PDF (see renderUnifiedHtml). */
  var EDIT = window.__CV_EDIT__ === true;
  /** Path of an entry that was just added; it also shows where its dates go. */
  var DRAFT = window.__CV_DRAFT__ || '';

  /** An attribute that tells the live preview what was clicked. Nothing outside it. */
  function mark(name, value) {
    return EDIT && value ? ' data-' + name + '="' + esc(value) + '"' : '';
  }

  /**
   * Escaped text that people can click and edit in the live preview. `path` is
   * where it lives in the CV data ("experience.0.company"). Use it only for text
   * shown exactly as typed. Outside the live preview this is just esc(value).
   */
  function ed(path, value, multiline) {
    var h = esc(value);
    if (!EDIT || !path || str(value) === '') return h;
    // A blank field with a hint for what to type (see lib/cv-new-entry.ts).
    if (String(value).charAt(0) === '\ue003') {
      return '<cv-e data-p="' + esc(path) + '"' + (multiline ? ' data-multiline' : '') + ' data-hint="' + h + '"></cv-e>';
    }
    return '<cv-e data-p="' + esc(path) + '"' + (multiline ? ' data-multiline' : '') + '>' + h + '</cv-e>';
  }

  /** The user's own wording for headings, small labels and links, by key (lib/cv-labels.ts). */
  var LABELS = {};

  function own(key) {
    return Object.prototype.hasOwnProperty.call(LABELS, key) ? LABELS[key] : undefined;
  }

  /** Plain word such as "Present" or "Advanced"; it is changed in the box of what it belongs to. */
  function word(key, fallback) {
    var o = own(key);
    return o === undefined ? fallback : o;
  }

  /** A small label such as "GPA:". Left out when people emptied it. */
  function lab(key, fallback) {
    return ed('labels.' + key, word(key, fallback));
  }

  function labelled(key, fallback, valueHtml) {
    return [lab(key, fallback), valueHtml].filter(Boolean).join(' ');
  }

  /** A heading. The template's own comes back when people empty it. */
  function heading(key, fallback) {
    return ed('labels.' + key, str(own(key)) || fallback);
  }

  /** joinEsc for editable parts: [[path, value], ...]. */
  function joinEd(parts, sep) {
    return parts
      .filter(function (x) {
        return str(x[1]) !== '';
      })
      .map(function (x) {
        return ed(x[0], x[1]);
      })
      .join(sep);
  }

  /** A list of strings as joinEd parts, keeping each one's place in the CV data. */
  function listParts(path, list) {
    return (list || []).map(function (v, i) {
      return [path + '.' + i, v];
    });
  }

  /** "2021-03" / "2021-03-15" -> "Mar 2021". Anything else ("2019", "Spring 2020", "2019-20") is kept as typed. */
  function formatYm(ym) {
    var s = str(ym);
    var m = s.match(/^(\d{4})-(0?[1-9]|1[0-2])(?:$|[-T])/);
    return m ? MONTHS[parseInt(m[2], 10) - 1] + ' ' + m[1] : s;
  }

  /** Full calendar date, e.g. date of birth: "1993-04-15" -> "15 April 1993". */
  function formatFullDate(v) {
    var s = str(v);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return s;
    var names = [
      'January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December',
    ];
    var name = names[parseInt(m[2], 10) - 1];
    return name ? parseInt(m[3], 10) + ' ' + name + ' ' + m[1] : s;
  }

  function range(start, end, cur) {
    return joinEsc([formatYm(start), cur ? word('present', 'Present') : formatYm(end)], ' – ');
  }

  function isEmpty(key, d) {
    switch (key) {
      case 'personal':
        return !d.personal || !String(d.personal.fullName || '').trim();
      case 'summary':
        return !String(d.summary || '').trim();
      case 'experience':
        return !(d.experience && d.experience.length);
      case 'education':
        return !(d.education && d.education.length);
      case 'skills':
        return !(d.skills && d.skills.some(function (g) { return g.items && g.items.length; }));
      case 'projects':
        return !(d.projects && d.projects.length);
      case 'publications':
        return !(d.publications && d.publications.length);
      case 'research':
        return !(d.research && d.research.length);
      case 'certifications':
        return !(d.certifications && d.certifications.length);
      case 'awards':
        return !(d.awards && d.awards.length);
      case 'volunteer':
        return !(d.volunteer && d.volunteer.length);
      case 'languages':
        return !(d.languages && d.languages.length);
      case 'interests':
        return !(d.interests && d.interests.length);
      case 'references':
        return !(d.references && d.references.length);
      case 'custom':
        return !(d.custom && d.custom.length);
      case 'address':
        return !String(d.postalAddress || '').trim();
      default:
        return false;
    }
  }

  function hideKey(key, cfg, d) {
    return cfg.hideIfEmpty && cfg.hideIfEmpty.indexOf(key) !== -1 && isEmpty(key, d);
  }

  /** User toggles in editor (sectionVisibility); mirrors CVSectionVisibilityKey. */
  function sectionHiddenByUser(key, d) {
    var vis = d.sectionVisibility;
    if (!vis) return false;
    return vis[key] === false;
  }

  /** Hide: user turned section off, template hide-if-empty, or no content (no bare headers). */
  function shouldSkip(key, d, cfg) {
    if (sectionHiddenByUser(key, d)) return true;
    if (hideKey(key, cfg, d)) return true;
    // Header may still show contact links if name is empty — only hide via visibility/hideKey.
    if (key !== 'personal' && key !== 'summary' && isEmpty(key, d)) return true;
    return false;
  }

  var RATING_PCT = { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100 };
  var RATING_LABEL = {
    1: 'Beginner',
    2: 'Basic',
    3: 'Intermediate',
    4: 'Advanced',
    5: 'Professional',
  };

  function clampRating(r) {
    var n = parseInt(r, 10);
    if (!isFinite(n)) return 3;
    if (n < 1) return 1;
    if (n > 5) return 5;
    return n;
  }

  /** Legacy level strings + numeric rating on skill items */
  function skillRatingFromItem(it) {
    if (!it || typeof it !== 'object') return 3;
    if (typeof it.rating === 'number') return clampRating(it.rating);
    var lv = it.level;
    if (lv == null || lv === '') return 3;
    var s = String(lv).toLowerCase();
    if (s === 'beginner') return 1;
    if (s === 'basic') return 2;
    if (s === 'intermediate') return 3;
    if (s === 'advanced') return 4;
    if (s === 'expert' || s === 'professional') return 5;
    return 3;
  }

  var PREMIUM_IDS = {
    'amber-strike': true,
    'midnight-pro': true,
    'golden-hour': true,
    'ocean-slate': true,
    'violet-edge': true,
  };

  function isPremiumTpl(id) {
    return !!PREMIUM_IDS[id];
  }

  /** Templates that list tags/technologies as plain comma-separated text instead of pills. */
  var PLAIN_LIST_IDS = { 'ats-plain': true, academic: true, executive: true, researcher: true, heritage: true };

  function nameInitial(name) {
    var n = plain(name);
    return n ? n.charAt(0).toUpperCase() : '?';
  }

  /**
   * Inline SVG rather than glyphs such as ✉ ✆ ⌂ 🔗 ◎: the production image only
   * ships Liberation fonts, where those characters render as empty boxes, and
   * they also pollute the text an ATS extracts from the PDF.
   */
  var ICON_PATHS = {
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
    phone:
      '<path d="M21 16.5v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.5 5.200 2 2 0 0 1 4.500 3h3a1.500 1.500 0 0 1 1.500 1.300l.6 3a1.500 1.500 0 0 1-.4 1.400L7.900 10a14 14 0 0 0 6.100 6.100l1.300-1.300a1.500 1.500 0 0 1 1.400-.4l3 .6A1.500 1.500 0 0 1 21 16.500Z"/>',
    pin: '<path d="M12 22s7-6.500 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12Z"/><circle cx="12" cy="10" r="2.500"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v11h14V10"/>',
    link: '<path d="M10 14a5 5 0 0 0 7.500.5l3-3a5 5 0 0 0-7-7l-1.500 1.500"/><path d="M14 10a5 5 0 0 0-7.500-.5l-3 3a5 5 0 0 0 7 7l1.500-1.500"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    star: '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  };

  function icon(name) {
    return (
      '<svg class="cv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ICON_PATHS[name] +
      '</svg>'
    );
  }

  /** Users type "linkedin.com/in/me"; without a scheme the PDF link is dead. */
  function linkHref(u) {
    var s = str(u);
    if (!s) return '';
    if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
    if (/^(javascript|data|vbscript|file):/i.test(s)) return '';
    return 'https://' + s.replace(/^\/+/, '');
  }

  /** Readable address for print: "linkedin.com/in/me", not just "linkedin.com". */
  function linkDisplayUrl(u) {
    var s = str(u)
      .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
      .replace(/^www\./i, '')
      .replace(/\/+$/, '');
    return s.length > 48 ? s.slice(0, 47) + '…' : s;
  }

  /** Part of a link's label key. Same as cleanId() in lib/cv-links.ts. */
  function linkId(id, i) {
    return String(id || 'n' + i).replace(/[^\w-]/g, '_');
  }

  /**
   * A link with the short address or the user's own words. `key` names those words and
   * `at` is where the link is saved (see lib/cv-links.ts); `before` goes in front of it.
   */
  function linkHtml(url, key, at, before) {
    var href = linkHref(url);
    var text = ed('labels.link-' + key, str(own('link-' + key)) || linkDisplayUrl(url));
    var h = (before || '') + (href ? '<a href="' + esc(href) + '">' + text + '</a>' : text);
    return EDIT ? '<cv-l data-link="' + esc(at) + '">' + h + '</cv-l>' : h;
  }

  /** "Link" says nothing next to words of the user's own. */
  function isBareLinkName(label, key) {
    return !str(label) || (/^link$/i.test(plain(label)) && !!str(own('link-' + key)));
  }

  function langProfLabel(p) {
    var m = {
      basic: 'Basic',
      conversational: 'Conversational',
      intermediate: 'Intermediate',
      advanced: 'Advanced',
      fluent: 'Fluent',
      professional: 'Proficient',
      native: 'Native',
    };
    var level = str(p).toLowerCase();
    return word('level-' + level, m[level] || str(p));
  }

  function labelToNamedPersonalLinkKey(label) {
    var lower = String(label || '').trim().toLowerCase();
    if (!lower) return null;
    if (lower.indexOf('linkedin') >= 0 || lower.indexOf('github') >= 0) return null;
    if (lower.indexOf('portfolio') >= 0 || lower === 'portfolio') return 'portfolio';
    if (lower.indexOf('behance') >= 0) return 'behance';
    if (lower.indexOf('dribbble') >= 0) return 'dribbble';
    if (lower.indexOf('website') >= 0 || lower.indexOf('blog') >= 0 || lower === 'site')
      return 'website';
    if (lower.indexOf('orcid') >= 0) return 'orcid';
    if (lower.indexOf('scholar') >= 0) return 'googleScholar';
    if (lower.indexOf('researchgate') >= 0 || lower === 'rg') return 'researchGate';
    return null;
  }

  /** Every profile link the user entered, in one list: [{ key, label, url, named, at, id }]. */
  function profileLinks(lk) {
    lk = lk || {};
    var out = [];
    [
      ['linkedin', 'LinkedIn'],
      ['github', 'GitHub'],
      ['portfolio', 'Portfolio'],
      ['website', 'Website'],
      ['behance', 'Behance'],
      ['dribbble', 'Dribbble'],
      ['orcid', 'ORCID'],
      ['googleScholar', 'Scholar'],
      ['researchGate', 'ResearchGate'],
    ].forEach(function (pr) {
      if (str(lk[pr[0]])) {
        out.push({
          key: pr[0], label: pr[1], url: str(lk[pr[0]]), named: true,
          at: 'personal.links.' + pr[0], id: pr[0],
        });
      }
    });
    (lk.other || []).forEach(function (item, i) {
      if (!item || !str(item.url)) return;
      var key = labelToNamedPersonalLinkKey(item.label);
      // Already listed above — unless this is a second link of the same kind.
      if (key && str(lk[key]) === str(item.url)) return;
      out.push({
        key: item.id ? 'other.' + item.id : '',
        label: str(item.label),
        url: str(item.url),
        named: false,
        at: 'personal.links.other.' + i,
        id: 'other-' + linkId(item.id, i),
      });
    });
    return out;
  }

  function linkWithLabel(l) {
    var before = l.named || isBareLinkName(l.label, l.id) ? '' : ed(l.at + '.label', l.label) + ': ';
    return linkHtml(l.url, l.id, l.at, before);
  }

  /** Email, phone, location and address: [{ key, icon, html }]. */
  function contactBasics(d, cfg) {
    var p = d.personal || {};
    return [
      ['email', 'mail', 'personal.email', p.email],
      ['phone', 'phone', 'personal.phone', p.phone],
      ['location', 'pin', 'personal.location', p.location],
      ['address', 'home', 'postalAddress', shouldSkip('address', d, cfg) ? '' : d.postalAddress],
    ]
      .filter(function (c) {
        return str(c[3]) !== '';
      })
      .map(function (c) {
        return { key: c[0], icon: c[1], html: ed(c[2], c[3]) };
      });
  }

  function contactLinks(d) {
    return profileLinks((d.personal || {}).links).map(function (l) {
      return { key: l.key, icon: 'link', html: linkWithLabel(l) };
    });
  }

  /** The order people chose for their contact details, or null for the template's own. */
  function contactOrder(d) {
    var order = (d.pageLayout || {}).contactOrder;
    return order && order.length ? order : null;
  }

  function sortContacts(items, order) {
    if (!order) return items;
    function rank(it) {
      var i = order.indexOf(it.key);
      return i === -1 ? order.length : i;
    }
    return items.slice().sort(function (a, b) {
      return rank(a) - rank(b);
    });
  }

  /** Contact rows for sidebars: icon + text, one per line. */
  function sidebarContact(d, cfg) {
    return sortContacts(contactBasics(d, cfg).concat(contactLinks(d)), contactOrder(d))
      .map(function (c) {
        return '<div class="cv-ct"' + mark('contact', c.key) + '>' + icon(c.icon) + '<span>' + c.html + '</span></div>';
      })
      .join('');
  }

  /** Separator travels with the item before it, so a wrapped line never starts with "·". */
  function contactRow(items) {
    if (!items.length) return '';
    return (
      '<div class="cv-contact-row">' +
      items
        .map(function (it, i) {
          return (
            '<span class="cv-contact-item"' + mark('contact', it.key) + '>' +
            it.html + (i < items.length - 1 ? ' ·' : '') + '</span>'
          );
        })
        .join(' ') +
      '</div>'
    );
  }

  function wantsPhoto(d, cfg) {
    var allowed = !d.sectionVisibility || d.sectionVisibility.photo !== false;
    return !!(cfg.showPhoto && d.meta && d.meta.showPhoto && allowed);
  }

  /** Photo, or an initial when the slot is on but no photo was uploaded; '' when the slot is off. */
  function photoHtml(d, cfg, cls) {
    if (!wantsPhoto(d, cfg)) return '';
    var p = d.personal || {};
    if (p.photo) return '<img class="' + cls + '" src="' + esc(p.photo) + '" alt="" />';
    return (
      '<span class="' + cls + ' cv-photo--initial" aria-hidden="true">' +
      esc(nameInitial(p.fullName)) +
      '</span>'
    );
  }

  // ── Building blocks shared by every template ──────────────────────────────

  var HEADING_CLASS = {
    'amber-strike': 'amber-sec-title',
    'golden-hour': 'golden-main-hd',
    'ocean-slate': 'ocean-h2',
    'violet-edge': 'violet-h2',
    europass: 'eu-sec-title',
  };

  /** One heading style per template — every section goes through here. */
  function section(cfg, key, fallback, inner, extraClass, labelPath) {
    var label = (cfg.labelOverrides || {})[key] || fallback;
    return (
      '<section class="cv-section cv-sec-' + key + (extraClass ? ' ' + extraClass : '') + '"' + mark('sec', key) + '>' +
      '<h2 class="' + (HEADING_CLASS[cfg.id] || 'cv-section-title') + '">' +
      (labelPath ? ed(labelPath, label) : heading(key, label)) +
      '</h2>' +
      inner +
      '</section>'
    );
  }

  /**
   * `owner` holds `bullets` and, in the live preview, `bulletSources`: where each
   * one sits in the saved list, or null when it is only part of a saved bullet.
   */
  function bulletsHtml(owner, path) {
    var sources = owner.bulletSources || [];
    var list = (owner.bullets || [])
      .map(function (b, i) {
        return { text: b, i: i, path: sources[i] == null ? '' : path + '.bullets.' + sources[i] };
      })
      .filter(function (b) {
        return str(b.text) !== '';
      });
    if (!list.length) return '';
    var tag = owner.numbered ? 'ol' : 'ul';
    return (
      '<' + tag + ' class="cv-bullets' + (owner.numbered ? ' cv-numbers' : '') + '">' +
      list
        .map(function (b) {
          var part = b.path ? '' : mark('split', path + '.bullets') + mark('nth', String(b.i));
          return '<li' + part + '>' + ed(b.path, b.text) + '</li>';
        })
        .join('') +
      '</' + tag + '>'
    );
  }

  function textHtml(s, path) {
    return str(s) ? '<p class="cv-text">' + ed(path, str(s), true) + '</p>' : '';
  }

  function mutedHtml(s) {
    return s ? '<div class="cv-muted">' + s + '</div>' : '';
  }

  function technologiesRow(tech, cfg, path) {
    var list = listParts(path, tech).filter(function (t) {
      return str(t[1]) !== '';
    });
    if (!list.length) return '';
    if (PLAIN_LIST_IDS[cfg.id]) {
      return '<div class="cv-muted cv-tech-plain">' + labelled('technologies', 'Technologies:', joinEd(list, ', ')) + '</div>';
    }
    return (
      '<div class="cv-tech-row">' +
      list
        .map(function (t) {
          return '<span class="cv-tech-chip">' + ed(t[0], t[1]) + '</span>';
        })
        .join('') +
      '</div>'
    );
  }

  /** "Title ........ dates" line; collapses cleanly when either side is empty. */
  function lineHtml(titleHtml, datesHtml, path) {
    if (EDIT && !datesHtml && path === DRAFT) datesHtml = 'Add dates';
    if (!titleHtml && !datesHtml) return '';
    return (
      '<div class="cv-line"><span class="cv-strong">' + titleHtml + '</span>' +
      (datesHtml ? '<span class="cv-dates"' + mark('dates', path) + '>' + datesHtml + '</span>' : '') +
      '</div>'
    );
  }

  /** A date in the middle of other text, which opens the box with dates when clicked. */
  function datesHtml(path, h) {
    return EDIT ? '<cv-l data-dates="' + esc(path) + '">' + h + '</cv-l>' : h;
  }

  function roleHtml(s) {
    return s ? '<div class="cv-role">' + s + '</div>' : '';
  }

  function card(inner, cls) {
    return '<div class="cv-card' + (cls ? ' ' + cls : '') + '">' + inner + '</div>';
  }

  function placeOf(e, path) {
    var loc = str(e.location);
    var place = ed(path + '.location', loc);
    return e.remote && !/remote/i.test(loc) ? [place, lab('remote', 'Remote')].filter(Boolean).join(' · ') : place;
  }

  function degreeOf(e, path) {
    return joinEd([[path + '.degree', e.degree], [path + '.field', e.field]], ' — ');
  }

  function educationDetails(e, cfg, path) {
    var h = '';
    if (str(e.gpa)) h += mutedHtml(labelled('gpa', 'GPA:', ed(path + '.gpa', e.gpa)));
    if (cfg.educationDetail !== 'academic') return h;
    if (str(e.thesis)) h += mutedHtml(labelled('thesis', 'Thesis:', ed(path + '.thesis', e.thesis)));
    if (str(e.advisor)) h += mutedHtml(labelled('advisor', 'Advisor:', ed(path + '.advisor', e.advisor)));
    if (nonBlank(e.coursework).length)
      h += mutedHtml(labelled('coursework', 'Coursework:', joinEd(listParts(path + '.coursework', e.coursework), ', ')));
    if (nonBlank(e.honors).length)
      h += mutedHtml(labelled('honors', 'Honors:', joinEd(listParts(path + '.honors', e.honors), ', ')));
    return h;
  }

  // ── Skills ────────────────────────────────────────────────────────────────

  /** Single-column layouts: one comma-separated line per category (saves vertical space). */
  var INLINE_SKILL_IDS = { heritage: true, ledger: true, dateline: true, 'section-bar': true, masthead: true, ivory: true, label: true, frame: true, contour: true,
    ribbon: true, folio: true, slant: true, blueprint: true, horizon: true,
    classic: true,
    academic: true,
    minimal: true,
    healthcare: true,
    'entry-level': true,
    'ats-plain': true,
    'high-school': true,
    researcher: true,
    europass: true,
  };

  function ratingWord(r) {
    return esc(word('rating-' + r, RATING_LABEL[r]));
  }

  function ratingVisual(cfg, r, path) {
    if (cfg.id !== 'violet-edge') {
      return (
        '<span class="skill-label"' + mark('pick', path) + '>' + ratingWord(r) + '</span>' +
        '<span class="skill-bar"' + mark('pick', path) + '><span class="skill-bar-fill" style="width:' + RATING_PCT[r] + '%"></span></span>'
      );
    }
    var dots = '';
    for (var j = 1; j <= 5; j++) dots += '<i class="skill-dot' + (j <= r ? ' on' : '') + '"></i>';
    return '<span class="skill-dots"' + mark('pick', path) + ' role="img" aria-label="' + r + ' of 5">' + dots + '</span>';
  }

  /**
   * Every category the user entered is rendered exactly once, in their order.
   * (Categories used to be routed by name, which dropped "Tools" from sidebars
   * and printed names like "Programming Languages" twice.)
   */
  function skillsHtml(d, cfg) {
    var rated = !!cfg.showSkillBars;
    return (d.skills || [])
      .map(function (g, gi) {
        var items = (g.items || [])
          .map(function (it, i) {
            var path = 'skills.' + gi + '.items.' + i;
            return it && typeof it === 'object'
              ? { name: it.name, rating: it.rating, level: it.level, path: path + '.name', pick: path + '.rating' }
              : { name: it, path: '', pick: '' };
          })
          .filter(function (it) {
            return str(it.name);
          });
        if (!items.length) return '';
        var catLabel = skillCatLabel(str(g.category));
        var cat = catLabel
          ? '<div class="skill-cat">' +
            ed('skills.' + gi + '.category', catLabel) +
            '</div>'
          : '';
        if (INLINE_SKILL_IDS[cfg.id]) {
          return (
            '<div class="skill-group skill-group--inline">' + cat + '<div class="skill-inline">' +
            items
              .map(function (it) {
                return (
                  ed(it.path, it.name) +
                  (rated
                    ? ' <span class="skill-inline-level"' + mark('pick', it.pick) + '>(' + ratingWord(skillRatingFromItem(it)) + ')</span>'
                    : '')
                );
              })
              .join(', ') +
            '</div></div>'
          );
        }
        return (
          '<div class="skill-group">' + cat +
          '<ul class="skill-list' + (rated ? ' skill-list--rated' : '') + '">' +
          items
            .map(function (it) {
              return (
                '<li><span class="skill-name">' + ed(it.path, it.name) + '</span>' +
                (rated ? ratingVisual(cfg, skillRatingFromItem(it), it.pick) : '') +
                '</li>'
              );
            })
            .join('') +
          '</ul></div>'
        );
      })
      .join('');
  }

  // ── Sections ──────────────────────────────────────────────────────────────

  /** Role-first templates lead with the job title; the rest lead with the employer. */
  var ROLE_FIRST_IDS = { 'golden-hour': true, 'ocean-slate': true, 'violet-edge': true };
  var TIMELINE_IDS = { 'golden-hour': true, 'violet-edge': true };

  function experienceHtml(d, cfg) {
    var timeline = TIMELINE_IDS[cfg.id];
    var cards = (d.experience || [])
      .map(function (e, i) {
        var path = 'experience.' + i;
        var dates = range(e.startDate, e.endDate, e.current);
        var head;
        if (ROLE_FIRST_IDS[cfg.id]) {
          var where = ed(path + '.company', e.company);
          var place = placeOf(e, path);
          head =
            lineHtml(
              str(e.role) ? ed(path + '.role', str(e.role)) : ed(path + '.company', str(e.company)),
              dates,
              path
            ) +
            roleHtml(
              (str(e.role) ? where : '') + (str(e.role) && where && place ? ' · ' : '') + place
            );
        } else {
          head =
            lineHtml(
              str(e.company) ? ed(path + '.company', str(e.company)) : ed(path + '.role', str(e.role)),
              dates,
              path
            ) +
            roleHtml(str(e.company) ? ed(path + '.role', e.role) : '') +
            mutedHtml(placeOf(e, path));
        }
        return card(
          head + bulletsHtml(e, path) + technologiesRow(e.technologies, cfg, path + '.technologies'),
          'exp-block' + (timeline ? ' cv-tl-item' : '')
        );
      })
      .join('');
    return timeline ? '<div class="cv-tl">' + cards + '</div>' : cards;
  }

  function educationHtml(d, cfg) {
    return (d.education || [])
      .map(function (e, i) {
        var path = 'education.' + i;
        return card(
          lineHtml(
            str(e.institution)
              ? ed(path + '.institution', str(e.institution))
              : ed(path + '.degree', str(e.degree)),
            range(e.startDate, e.endDate, e.current),
            path
          ) +
            (str(e.institution) && degreeOf(e, path)
              ? '<div class="cv-degree">' + degreeOf(e, path) + '</div>'
              : '') +
            educationDetails(e, cfg, path),
          'edu-block'
        );
      })
      .join('');
  }

  function projectsHtml(d, cfg) {
    return (d.projects || [])
      .map(function (p, i) {
        var path = 'projects.' + i;
        var links = (p.links || [])
          .map(function (l, n) {
            return l && str(l.url)
              ? { label: l.label, url: l.url, at: path + '.links.' + n, id: 'projects-' + linkId(p.id, i) + '-' + n }
              : null;
          })
          .filter(Boolean);
        return card(
          lineHtml(ed(path + '.name', p.name), range(p.startDate, p.endDate, p.current), path) +
            roleHtml(ed(path + '.role', p.role)) +
            textHtml(p.description, path + '.description') +
            bulletsHtml(p, path) +
            technologiesRow(p.technologies, cfg, path + '.technologies') +
            (links.length
              ? '<div class="cv-links">' +
                links
                  .map(function (l) {
                    var generic = !str(l.label) || /^link$/i.test(str(l.label));
                    return linkHtml(l.url, l.id, l.at, generic ? '' : ed(l.at + '.label', l.label) + ': ');
                  })
                  .join(' · ') +
                '</div>'
              : ''),
          'proj-block'
        );
      })
      .join('');
  }

  /** Published is the normal case and needs no label. */
  var PUB_STATUS = { 'in-press': 'In press', 'under-review': 'Under review' };

  function publicationsHtml(d, cfg) {
    var numbered = cfg.publicationStyle === 'numbered';
    return (
      '<ol class="pub-list' + (numbered ? ' pub-list--numbered' : '') + '">' +
      (d.publications || [])
        .map(function (p, i) {
          var path = 'publications.' + i;
          var bits = [];
          var authors = joinEd(listParts(path + '.authors', p.authors), ', ');
          var year = str(p.year) ? '(' + ed(path + '.year', p.year) + ')' : '';
          var lead = [authors, year].filter(Boolean).join(' ');
          if (lead) bits.push(lead.replace(/\.(<\/cv-e>)?$/, '$1'));
          var title = str(p.title).replace(/\.$/, '');
          if (str(p.title)) bits.push(ed(path + '.title', title));
          var venue = str(p.journal) ? '<em>' + ed(path + '.journal', p.journal) + '</em>' : '';
          var vol = ed(path + '.volume', p.volume) + (str(p.issue) ? '(' + ed(path + '.issue', p.issue) + ')' : '');
          venue = [venue, vol, p.pages ? '<span class="cv-nowrap">' + ed(path + '.pages', p.pages) + '</span>' : ''].filter(Boolean).join(', ');
          if (venue) bits.push(venue);
          if (PUB_STATUS[p.status]) {
            bits.push(
              '<span class="cv-nowrap"' + mark('pick', path + '.status') + '>' +
              esc(word('status-' + p.status, PUB_STATUS[p.status])) + '</span>'
            );
          }
          if (str(p.doi)) bits.push([lab('doi', 'DOI:'), ed(path + '.doi', p.doi)].filter(Boolean).join('&nbsp;'));
          else if (str(p.url)) bits.push(linkHtml(p.url, 'publications-' + linkId(p.id, i), path));
          return '<li class="pub-row">' + bits.join('. ') + '</li>';
        })
        .join('') +
      '</ol>'
    );
  }

  function researchHtml(d) {
    return (d.research || [])
      .map(function (r, i) {
        var path = 'research.' + i;
        return card(
          lineHtml(ed(path + '.title', r.title), range(r.startDate, r.endDate, r.current), path) +
            roleHtml(joinEd([[path + '.role', r.role], [path + '.institution', r.institution]], ' · ')) +
            textHtml(r.description, path + '.description') +
            (str(r.funding) ? mutedHtml(labelled('funding', 'Funding:', ed(path + '.funding', r.funding))) : '')
        );
      })
      .join('');
  }

  function certificationsHtml(d) {
    return (d.certifications || [])
      .map(function (c, i) {
        var path = 'certifications.' + i;
        return card(
          lineHtml(ed(path + '.name', c.name), esc(formatYm(c.date)), path) +
            mutedHtml(
              [
                ed(path + '.issuer', c.issuer),
                str(c.credentialId) ? labelled('credential-id', 'ID', ed(path + '.credentialId', c.credentialId)) : '',
                str(c.expiry)
                  ? labelled('valid-until', 'Valid until', datesHtml(path + '.expiry', esc(formatYm(c.expiry))))
                  : '',
                str(c.url) ? linkHtml(c.url, 'certifications-' + linkId(c.id, i), path) : '',
              ]
                .filter(Boolean)
                .join(' · ')
            ),
          'cert-block'
        );
      })
      .join('');
  }

  function awardsHtml(d) {
    return (d.awards || [])
      .map(function (a, i) {
        var path = 'awards.' + i;
        return card(
          lineHtml(ed(path + '.title', a.title), esc(formatYm(a.date)), path) +
            mutedHtml(ed(path + '.issuer', a.issuer)) +
            textHtml(a.description, path + '.description')
        );
      })
      .join('');
  }

  function volunteerHtml(d) {
    return (d.volunteer || [])
      .map(function (v, i) {
        var path = 'volunteer.' + i;
        return card(
          lineHtml(ed(path + '.organization', v.organization), range(v.startDate, v.endDate, v.current), path) +
            roleHtml(ed(path + '.role', v.role)) +
            textHtml(v.description, path + '.description')
        );
      })
      .join('');
  }

  function languagesHtml(d) {
    return (
      '<div class="lang-list">' +
      (d.languages || [])
        .map(function (l, i) {
          if (!l || !str(l.name)) return '';
          var prof = langProfLabel(l.proficiency);
          return (
            '<div class="lang-row"><span class="lang-name">' + ed('languages.' + i + '.name', l.name) + '</span>' +
            (prof ? ' <span class="lang-prof"' + mark('pick', 'languages.' + i + '.proficiency') + '>' + esc(prof) + '</span>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function interestsHtml(d, cfg) {
    var list = listParts('interests', d.interests).filter(function (x) {
      return str(x[1]) !== '';
    });
    if (PLAIN_LIST_IDS[cfg.id]) return '<div>' + joinEd(list, ', ') + '</div>';
    return (
      '<div class="interest-tags">' +
      list
        .map(function (x) {
          return '<span class="tag">' + ed(x[0], x[1]) + '</span>';
        })
        .join(' ') +
      '</div>'
    );
  }

  /** Kept on one line; only an address too long for the column may wrap. */
  function refEmailHtml(email, path) {
    var h = ed(path, email);
    return mutedHtml(h && email.length <= 50 ? '<span class="cv-nowrap">' + h + '</span>' : h);
  }

  function referencesHtml(d) {
    return (
      '<div class="ref-grid">' +
      (d.references || [])
        .map(function (r, i) {
          var path = 'references.' + i;
          return card(
            '<div class="cv-strong">' + ed(path + '.name', r.name) + '</div>' +
              mutedHtml(joinEd([[path + '.role', r.role], [path + '.company', r.company]], ', ')) +
              refEmailHtml(str(r.email), path + '.email') +
              mutedHtml(ed(path + '.phone', r.phone)) +
              mutedHtml(ed(path + '.relationship', r.relationship)),
            'ref-block'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function customHtml(d, cfg) {
    return (d.custom || [])
      .map(function (cs, ci) {
        var items = (cs.items || [])
          .map(function (it, i) {
            var path = 'custom.' + ci + '.items.' + i;
            return card(
              lineHtml(ed(path + '.heading', it.heading), esc(formatYm(it.date)), path) +
                roleHtml(ed(path + '.subheading', it.subheading)) +
                textHtml(it.description, path + '.description') +
                bulletsHtml(it, path)
            );
          })
          .join('');
        return items
          ? section(cfg, 'custom', str(cs.title) || 'Additional', items, '', 'custom.' + ci + '.title')
          : '';
      })
      .join('');
  }

  function headerBlock(d, cfg) {
    var p = d.personal || {};
    var basics = contactBasics(d, cfg);
    var links = contactLinks(d);
    var order = contactOrder(d);
    // In an order of their own, all details share one row.
    var contact = order
      ? contactRow(sortContacts(basics.concat(links), order))
      : contactRow(basics) + contactRow(links);
    return (
      '<header class="cv-header"' + mark('sec', 'header') + '>' +
      photoHtml(d, cfg, 'cv-photo') +
      '<div class="cv-header-text"><h1>' + ed('personal.fullName', p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="cv-subtitle">' + ed('personal.title', p.title) + '</div>' : '') +
      (contact ? '<div class="cv-contact">' + contact + '</div>' : '') +
      '</div></header>'
    );
  }

  /**
   * Keep user's section order when possible; insert any new keys from `catalog`
   * (e.g. `projects` added to Classic) next to their catalog neighbors.
   */
  function mergeSectionOrderWithCatalog(saved, catalog) {
    if (!catalog || !catalog.length) return saved || [];
    if (!saved || !saved.length) return catalog.slice();

    var catSet = {};
    catalog.forEach(function (k) {
      catSet[k] = true;
    });
    var out = saved.filter(function (k) {
      return catSet[k];
    });
    var have = {};
    out.forEach(function (k) {
      have[k] = true;
    });

    catalog.forEach(function (k) {
      if (have[k]) return;
      var idx = catalog.indexOf(k);
      var insertAt = out.length;
      for (var p = idx - 1; p >= 0; p--) {
        var prev = catalog[p];
        var pos = out.indexOf(prev);
        if (pos !== -1) {
          insertAt = pos + 1;
          break;
        }
      }
      if (insertAt === out.length) {
        for (var n = idx + 1; n < catalog.length; n++) {
          var next = catalog[n];
          var pos2 = out.indexOf(next);
          if (pos2 !== -1) {
            insertAt = pos2;
            break;
          }
        }
      }
      out.splice(insertAt, 0, k);
      have[k] = true;
    });
    return out;
  }

  function renderMainSection(key, d, cfg) {
    if (shouldSkip(key, d, cfg)) return '';
    var golden = cfg.id === 'golden-hour';
    switch (key) {
      case 'personal':
        return headerBlock(d, cfg);
      case 'summary':
        if (isEmpty('summary', d)) return '';
        return section(cfg, key, golden ? 'Profile' : 'Summary',
          '<p class="cv-summary cv-text">' + ed('summary', str(d.summary), true) + '</p>');
      case 'experience':
        return section(cfg, key, 'Experience', experienceHtml(d, cfg));
      case 'education':
        return section(cfg, key, 'Education', educationHtml(d, cfg));
      case 'skills':
        return section(cfg, key, 'Skills', '<div class="skill-groups">' + skillsHtml(d, cfg) + '</div>');
      case 'projects':
        return section(cfg, key, golden ? 'Portfolio' : 'Projects', projectsHtml(d, cfg));
      case 'publications':
        return section(cfg, key, 'Publications', publicationsHtml(d, cfg));
      case 'research':
        return section(cfg, key, 'Research', researchHtml(d));
      case 'certifications':
        return section(cfg, key, 'Certifications', certificationsHtml(d));
      case 'awards':
        return section(cfg, key, 'Awards', awardsHtml(d));
      case 'volunteer':
        return section(cfg, key, 'Volunteer', volunteerHtml(d));
      case 'languages':
        return section(cfg, key, 'Languages', languagesHtml(d));
      case 'references':
        return section(cfg, key, 'References', referencesHtml(d));
      case 'interests':
        return section(cfg, key, 'Interests', interestsHtml(d, cfg));
      case 'custom':
        return customHtml(d, cfg);
      default:
        return '';
    }
  }

  /** All sections in order except the ones a template already placed elsewhere. */
  function mainSections(order, placed, d, cfg) {
    return order
      .filter(function (key) {
        return placed.indexOf(key) === -1;
      })
      .map(function (key) {
        return renderMainSection(key, d, cfg);
      })
      .join('');
  }

  // ── Premium two-column templates ──────────────────────────────────────────

  function buildPremiumHtml(tpl, d, cfg, order) {
    var p = d.personal || {};

    /** Sidebar block; '' when the section is hidden or empty. */
    function side(key, title, inner, ic) {
      if (key !== 'contact' && shouldSkip(key, d, cfg)) return '';
      if (!inner) return '';
      return (
        '<section class="cv-section cv-side-sec"' + mark('sec', key === 'contact' ? 'header' : key) + '>' +
        '<h2 class="cv-side-title">' + (ic ? '<span class="cv-side-ico">' + icon(ic) + '</span>' : '') +
        heading(key, title) + '</h2>' + inner + '</section>'
      );
    }

    function photo(cls) {
      var ph = photoHtml(d, cfg, 'cv-photo');
      return ph ? '<div class="' + cls + '">' + ph + '</div>' : '';
    }

    function nameBlock() {
      return (
        '<h1 class="cv-side-name">' + ed('personal.fullName', p.fullName) + '</h1>' +
        (str(p.title) ? '<div class="cv-side-role">' + ed('personal.title', p.title) + '</div>' : '')
      );
    }

    function columns(sideHtml, mainHtml, mainFirst) {
      var a = '<aside class="cv-sidebar">' + sideHtml + '</aside>';
      var m = '<main class="cv-main">' + mainHtml + '</main>';
      return '<div class="cv-two-col">' + (mainFirst ? m + a : a + m) + '</div>';
    }

    var contact = sidebarContact(d, cfg);

    if (tpl === 'amber-strike') {
      var full = str(p.fullName);
      var parts = /^([\s\S]*\S)(\s+)\S+$/.exec(plain(full));
      var first = parts ? splitStyled(full, parts[1].length)[0] : full;
      var last = parts ? splitStyled(full, parts[1].length + parts[2].length)[1] : '';
      // The surname has its own colour, so while editing the name is one field around both parts.
      var hinted = String(p.fullName || '').charAt(0) === '\ue003';
      var name = hinted
        ? ed('personal.fullName', p.fullName)
        : esc(first) + (last ? ' <span class="amber-name-last">' + esc(last) + '</span>' : '');
      if (EDIT && !hinted && name) name = '<cv-e data-p="personal.fullName">' + name + '</cv-e>';
      return columns(
        photo('amber-photo-stage') +
          side('contact', 'Contact', contact) +
          side('education', 'Education', educationHtml(d, cfg)) +
          side('references', 'References', referencesHtml(d)),
        '<header class="amber-main-head"' + mark('sec', 'header') + '><h1 class="amber-name">' + name + '</h1>' +
          (str(p.title) ? '<div class="amber-jobtitle">' + ed('personal.title', p.title) + '</div>' : '') +
          '</header>' +
          mainSections(order, ['personal', 'education', 'references'], d, cfg),
        true
      );
    }

    if (tpl === 'midnight-pro') {
      return columns(
        photo('midnight-photo-wrap') +
          '<div class="midnight-id">' + nameBlock() + '</div>' +
          side('contact', 'Contact', contact) +
          side('skills', 'Skills', skillsHtml(d, cfg)) +
          side('languages', 'Languages', languagesHtml(d)) +
          side('interests', 'Hobbies', interestsHtml(d, cfg)),
        mainSections(order, ['personal', 'skills', 'languages', 'interests'], d, cfg)
      );
    }

    if (tpl === 'golden-hour') {
      return columns(
        photo('golden-photo-head') +
          '<div class="golden-id">' + nameBlock() + '</div>' +
          side('contact', 'Contact', contact, 'user') +
          side('skills', 'Skills', skillsHtml(d, cfg), 'star') +
          side('languages', 'Languages', languagesHtml(d), 'globe'),
        mainSections(order, ['personal', 'skills', 'languages'], d, cfg)
      );
    }

    if (tpl === 'ocean-slate') {
      return columns(
        photo('ocean-photo-wrap') + nameBlock() + side('contact', 'Contact', contact),
        '<div class="ocean-topbar"></div>' + mainSections(order, ['personal'], d, cfg)
      );
    }

    // violet-edge
    return (
      '<header class="violet-banner"><div class="violet-banner-text">' +
      '<h1 class="violet-banner-name">' + ed('personal.fullName', p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="violet-banner-title">' + ed('personal.title', p.title) + '</div>' : '') +
      '</div>' + photoHtml(d, cfg, 'cv-photo') + '</header>' +
      columns(
        side('contact', 'Contact', contact) +
          side('skills', 'Skills', skillsHtml(d, cfg)) +
          side('languages', 'Languages', languagesHtml(d)) +
          side('interests', 'Interests', interestsHtml(d, cfg)),
        mainSections(order, ['personal', 'skills', 'languages', 'interests'], d, cfg)
      )
    );
  }

  // ── Europass ──────────────────────────────────────────────────────────────

  function buildEuropassHtml(d, cfg, order) {
    var p = d.personal || {};

    function infoRow(label, valueHtml, key) {
      return valueHtml
        ? '<tr' + mark('contact', key) + '><td class="eu-info-label">' + label + '</td><td>' + valueHtml + '</td></tr>'
        : '';
    }

    function timelineRow(path, dates, inner, cls) {
      if (EDIT && !dates && path === DRAFT) dates = 'Add dates';
      return (
        '<div class="eu-timeline-row cv-card' + (cls ? ' ' + cls : '') + '"><div class="eu-date-col"' + mark('dates', path) + '>' + dates +
        '</div><div class="eu-content-col">' + inner + '</div></div>'
      );
    }

    function cefrTable() {
      return (
        '<table class="eu-cefr-table"><thead><tr><th class="eu-lang-col">' + lab('cefr-language', 'Language') + '</th>' +
        ['Listening', 'Reading', 'Spoken', 'Writing', 'Overall']
          .map(function (h) {
            return '<th>' + lab('cefr-' + h.toLowerCase(), h) + '</th>';
          })
          .join('') +
        '</tr></thead><tbody>' +
        d.languages
          .map(function (l, i) {
            var c = l.cefr || {};
            var h = '<tr><td class="eu-lang-name">' + ed('languages.' + i + '.name', l.name) + '</td>';
            var pick = mark('pick', 'languages.' + i + '.proficiency');
            if (!l.cefr && str(l.proficiency).toLowerCase() === 'native') {
              return h + '<td colspan="5" class="eu-lang-native"' + pick + '>' + esc(word('level-native', 'Native language')) + '</td></tr>';
            }
            ['listening', 'reading', 'spoken', 'writing'].forEach(function (k) {
              h += '<td' + mark('pick', 'languages.' + i + '.cefr.' + k) + '>' + (esc(c[k]) || '–') + '</td>';
            });
            return h + '<td' + pick + '>' + esc(langProfLabel(l.proficiency)) + '</td></tr>';
          })
          .join('') +
        '</tbody></table>'
      );
    }

    function euSection(key) {
      if (shouldSkip(key, d, cfg)) return '';
      if (key === 'experience') {
        return section(cfg, key, 'Work Experience',
          d.experience
            .map(function (e, i) {
              var path = 'experience.' + i;
              var place = placeOf(e, path);
              return timelineRow(
                path,
                range(e.startDate, e.endDate, e.current),
                '<div class="cv-strong">' + ed(path + '.role', e.role) + '</div>' +
                  roleHtml([ed(path + '.company', e.company), place].filter(Boolean).join(' · ')) +
                  bulletsHtml(e, path) +
                  technologiesRow(e.technologies, cfg, path + '.technologies'),
                'exp-block'
              );
            })
            .join(''));
      }
      if (key === 'education') {
        return section(cfg, key, 'Education and Training',
          d.education
            .map(function (e, i) {
              var path = 'education.' + i;
              return timelineRow(
                path,
                range(e.startDate, e.endDate, e.current),
                '<div class="cv-strong">' + degreeOf(e, path) + '</div>' +
                  roleHtml(ed(path + '.institution', e.institution)) +
                  educationDetails(e, cfg, path)
              );
            })
            .join(''));
      }
      if (key === 'languages') {
        var hasCefr = d.languages.some(function (l) {
          return l.cefr;
        });
        return section(cfg, key, 'Language Skills', hasCefr ? cefrTable() : languagesHtml(d));
      }
      return renderMainSection(key, d, cfg);
    }

    var EU_LABELS = { email: 'Email', phone: 'Phone', location: 'Address', address: 'Postal address' };
    function infoRows(items) {
      return items
        .map(function (c) {
          return infoRow(c.label, c.html, c.key);
        })
        .join('');
    }
    var basics = contactBasics(d, cfg).map(function (c) {
      return { key: c.key, label: lab('info-' + c.key, EU_LABELS[c.key]), html: c.html };
    });
    var links = profileLinks(p.links).map(function (l) {
      return {
        key: l.key,
        label: l.named || !l.label ? lab('info-' + (l.named ? l.key : 'link'), l.label || 'Link') : ed(l.at + '.label', l.label),
        html: linkHtml(l.url, l.id, l.at),
      };
    });
    var born =
      infoRow(
        lab('info-birth', 'Date of birth'),
        str(p.dateOfBirth) ? datesHtml('personal.dateOfBirth', esc(formatFullDate(p.dateOfBirth))) : ''
      ) +
      infoRow(lab('info-nationality', 'Nationality'), ed('personal.nationality', p.nationality));
    var euOrder = contactOrder(d);
    var info = euOrder
      ? infoRows(sortContacts(basics.concat(links), euOrder)) + born
      : infoRows(basics) + born + infoRows(links);

    return (
      '<header class="eu-header"' + mark('sec', 'header') + '><div class="eu-header-text">' +
      '<div class="eu-label">' + lab('cv', 'Curriculum Vitae') + '</div>' +
      '<h1 class="eu-name">' + ed('personal.fullName', p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="eu-jobtitle">' + ed('personal.title', p.title) + '</div>' : '') +
      '</div>' + photoHtml(d, cfg, 'eu-photo') + '</header>' +
      '<div class="cv-flow">' +
      (info ? section(cfg, 'info', 'Personal Information', '<table class="eu-info-table">' + info + '</table>') : '') +
      order
        .filter(function (key) {
          return key !== 'personal';
        })
        .map(euSection)
        .join('') +
      '</div>'
    );
  }

  // ── Entry point ───────────────────────────────────────────────────────────

  function render() {
    var d = window.__CV_DATA__;
    var cfg = window.__TEMPLATE_CONFIG__;
    var root = document.getElementById('cv-root');
    if (!root || !d) return;
    var tpl = cfg.id;
    LABELS = d.labels || {};

    document.body.className = 'cv-page tpl-' + tpl;
    if (d.meta && d.meta.colorScheme && !isPremiumTpl(tpl) && tpl !== 'europass' && tpl !== 'ats-plain') {
      document.documentElement.style.setProperty('--cv-accent', d.meta.colorScheme);
    }

    var saved = (d.meta && d.meta.sectionOrder) || [];
    // Set when people changed the columns or order themselves (see lib/cv-page-layout.ts).
    var page = cfg.page;
    var order = page
      ? ['personal'].concat(page.main, page.side)
      : mergeSectionOrderWithCatalog(saved, cfg.sectionOrder || []);
    // Creative's header is a full-width band; elsewhere it heads the main column.
    var band = tpl === 'creative' || cfg.headerBand ? renderMainSection('personal', d, cfg) : '';
    var html;

    if (tpl === 'europass') {
      html = buildEuropassHtml(d, cfg, order);
    } else if (isPremiumTpl(tpl)) {
      html = buildPremiumHtml(tpl, d, cfg, order);
    } else if (page ? page.columns !== 'one' : cfg.layout === 'two-column') {
      var sideKeys = page ? page.side : cfg.sidebarSections || [];
      // Main column first in the DOM so extracted text starts with the name,
      // not the skills sidebar; CSS grid puts the sidebar back on the left.
      html =
        band +
        '<div class="cv-two-col"><main class="cv-main">' +
        mainSections(order, band ? sideKeys.concat('personal') : sideKeys, d, cfg) +
        '</main><aside class="cv-sidebar">' +
        sideKeys
          .map(function (key) {
            return renderMainSection(key, d, cfg);
          })
          .join('') +
        '</aside></div>';
    } else {
      html = band + '<div class="cv-flow">' + mainSections(order, band ? ['personal'] : [], d, cfg) + '</div>';
    }

    if (d.watermark) html += '<div class="watermark">Created with CareerPulse</div>';
    root.innerHTML = html;
    if (root.querySelectorAll) contrastStyles(root);
  }

  // The editor styles text on the page itself, between reloads.
  if (EDIT) window.__cvContrastStyles__ = contrastStyles;

  render();
})();
