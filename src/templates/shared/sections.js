/* eslint-disable no-undef */
(function () {
  function esc(s) {
    if (s == null || s === '') return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
    return joinEsc([formatYm(start), cur ? 'Present' : formatYm(end)], ' – ');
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
  var PLAIN_LIST_IDS = { 'ats-plain': true, academic: true, executive: true, researcher: true };

  function splitFullName(name) {
    var n = str(name);
    if (!n) return { first: '', last: '' };
    var p = n.split(/\s+/);
    if (p.length === 1) return { first: p[0], last: '' };
    return { first: p.slice(0, -1).join(' '), last: p[p.length - 1] };
  }

  function nameInitial(name) {
    var n = str(name);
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

  function linkHtml(url, text) {
    var href = linkHref(url);
    var label = esc(str(text) || linkDisplayUrl(url));
    return href ? '<a href="' + esc(href) + '">' + label + '</a>' : label;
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
    return m[str(p).toLowerCase()] || str(p);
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

  /** Every profile link the user entered, in one list: [{ label, url, named }]. */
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
      if (str(lk[pr[0]])) out.push({ label: pr[1], url: str(lk[pr[0]]), named: true });
    });
    (lk.other || []).forEach(function (item) {
      if (!item || !str(item.url)) return;
      var key = labelToNamedPersonalLinkKey(item.label);
      // Already listed above — unless this is a second link of the same kind.
      if (key && str(lk[key]) === str(item.url)) return;
      out.push({ label: str(item.label), url: str(item.url), named: false });
    });
    return out;
  }

  function linkWithLabel(l) {
    return (l.named || !l.label ? '' : esc(l.label) + ': ') + linkHtml(l.url);
  }

  /** Contact rows for sidebars: icon + text, one per line. */
  function sidebarContact(d, cfg) {
    var p = d.personal || {};
    function row(ic, inner) {
      return '<div class="cv-ct">' + icon(ic) + '<span>' + inner + '</span></div>';
    }
    var h = '';
    if (str(p.email)) h += row('mail', esc(p.email));
    if (str(p.phone)) h += row('phone', esc(p.phone));
    if (str(p.location)) h += row('pin', esc(p.location));
    if (str(d.postalAddress) && !shouldSkip('address', d, cfg)) h += row('home', esc(d.postalAddress));
    profileLinks(p.links).forEach(function (l) {
      h += row('link', linkWithLabel(l));
    });
    return h;
  }

  /** Separator travels with the item before it, so a wrapped line never starts with "·". */
  function contactRow(items) {
    if (!items.length) return '';
    return (
      '<div class="cv-contact-row">' +
      items
        .map(function (it, i) {
          return (
            '<span class="cv-contact-item">' + it + (i < items.length - 1 ? ' ·' : '') + '</span>'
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
  function section(cfg, key, fallback, inner, extraClass) {
    var label = (cfg.labelOverrides || {})[key] || fallback;
    return (
      '<section class="cv-section cv-sec-' + key + (extraClass ? ' ' + extraClass : '') + '">' +
      '<h2 class="' + (HEADING_CLASS[cfg.id] || 'cv-section-title') + '">' +
      esc(label) +
      '</h2>' +
      inner +
      '</section>'
    );
  }

  function bulletsHtml(bullets) {
    var list = nonBlank(bullets);
    if (!list.length) return '';
    return (
      '<ul class="cv-bullets">' +
      list
        .map(function (b) {
          return '<li>' + esc(b) + '</li>';
        })
        .join('') +
      '</ul>'
    );
  }

  function textHtml(s) {
    return str(s) ? '<p class="cv-text">' + esc(str(s)) + '</p>' : '';
  }

  function mutedHtml(s) {
    return s ? '<div class="cv-muted">' + s + '</div>' : '';
  }

  function technologiesRow(tech, cfg) {
    var list = nonBlank(tech);
    if (!list.length) return '';
    if (PLAIN_LIST_IDS[cfg.id]) {
      return '<div class="cv-muted cv-tech-plain">Technologies: ' + joinEsc(list, ', ') + '</div>';
    }
    return (
      '<div class="cv-tech-row">' +
      list
        .map(function (t) {
          return '<span class="cv-tech-chip">' + esc(t) + '</span>';
        })
        .join('') +
      '</div>'
    );
  }

  /** "Title ........ dates" line; collapses cleanly when either side is empty. */
  function lineHtml(titleHtml, datesHtml) {
    if (!titleHtml && !datesHtml) return '';
    return (
      '<div class="cv-line"><span class="cv-strong">' + titleHtml + '</span>' +
      (datesHtml ? '<span class="cv-dates">' + datesHtml + '</span>' : '') +
      '</div>'
    );
  }

  function roleHtml(s) {
    return s ? '<div class="cv-role">' + s + '</div>' : '';
  }

  function card(inner, cls) {
    return '<div class="cv-card' + (cls ? ' ' + cls : '') + '">' + inner + '</div>';
  }

  function placeOf(e) {
    var loc = str(e.location);
    return e.remote && !/remote/i.test(loc) ? joinEsc([loc, 'Remote'], ' · ') : esc(loc);
  }

  function degreeOf(e) {
    return joinEsc([e.degree, e.field], ' — ');
  }

  function educationDetails(e, cfg) {
    var h = '';
    if (str(e.gpa)) h += mutedHtml('GPA: ' + esc(e.gpa));
    if (cfg.educationDetail !== 'academic') return h;
    if (str(e.thesis)) h += mutedHtml('Thesis: ' + esc(e.thesis));
    if (str(e.advisor)) h += mutedHtml('Advisor: ' + esc(e.advisor));
    if (nonBlank(e.coursework).length) h += mutedHtml('Coursework: ' + joinEsc(e.coursework, ', '));
    if (nonBlank(e.honors).length) h += mutedHtml('Honors: ' + joinEsc(e.honors, ', '));
    return h;
  }

  // ── Skills ────────────────────────────────────────────────────────────────

  /** Single-column layouts: one comma-separated line per category (saves vertical space). */
  var INLINE_SKILL_IDS = {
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

  function ratingVisual(cfg, r) {
    if (cfg.id !== 'violet-edge') {
      return (
        '<span class="skill-label">' + RATING_LABEL[r] + '</span>' +
        '<span class="skill-bar"><span class="skill-bar-fill" style="width:' + RATING_PCT[r] + '%"></span></span>'
      );
    }
    var dots = '';
    for (var j = 1; j <= 5; j++) dots += '<i class="skill-dot' + (j <= r ? ' on' : '') + '"></i>';
    return '<span class="skill-dots" role="img" aria-label="' + r + ' of 5">' + dots + '</span>';
  }

  /**
   * Every category the user entered is rendered exactly once, in their order.
   * (Categories used to be routed by name, which dropped "Tools" from sidebars
   * and printed names like "Programming Languages" twice.)
   */
  function skillsHtml(d, cfg) {
    var rated = !!cfg.showSkillBars;
    return (d.skills || [])
      .map(function (g) {
        var items = (g.items || [])
          .map(function (it) {
            return it && typeof it === 'object' ? it : { name: it };
          })
          .filter(function (it) {
            return str(it.name);
          });
        if (!items.length) return '';
        var cat = str(g.category)
          ? '<div class="skill-cat">' + esc(skillCatLabel(str(g.category))) + '</div>'
          : '';
        if (INLINE_SKILL_IDS[cfg.id]) {
          return (
            '<div class="skill-group skill-group--inline">' + cat + '<div class="skill-inline">' +
            items
              .map(function (it) {
                return (
                  esc(it.name) +
                  (rated
                    ? ' <span class="skill-inline-level">(' + RATING_LABEL[skillRatingFromItem(it)] + ')</span>'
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
                '<li><span class="skill-name">' + esc(it.name) + '</span>' +
                (rated ? ratingVisual(cfg, skillRatingFromItem(it)) : '') +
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
      .map(function (e) {
        var dates = range(e.startDate, e.endDate, e.current);
        var head;
        if (ROLE_FIRST_IDS[cfg.id]) {
          var where = joinEsc([e.company], '');
          var place = placeOf(e);
          head =
            lineHtml(esc(str(e.role) || str(e.company)), dates) +
            roleHtml(
              (str(e.role) ? where : '') + (str(e.role) && where && place ? ' · ' : '') + place
            );
        } else {
          head =
            lineHtml(esc(str(e.company) || str(e.role)), dates) +
            roleHtml(str(e.company) ? esc(e.role) : '') +
            mutedHtml(placeOf(e));
        }
        return card(
          head + bulletsHtml(e.bullets) + technologiesRow(e.technologies, cfg),
          'exp-block' + (timeline ? ' cv-tl-item' : '')
        );
      })
      .join('');
    return timeline ? '<div class="cv-tl">' + cards + '</div>' : cards;
  }

  function educationHtml(d, cfg) {
    return (d.education || [])
      .map(function (e) {
        return card(
          lineHtml(esc(str(e.institution) || str(e.degree)), range(e.startDate, e.endDate, e.current)) +
            (str(e.institution) && degreeOf(e) ? '<div class="cv-degree">' + degreeOf(e) + '</div>' : '') +
            educationDetails(e, cfg),
          'edu-block'
        );
      })
      .join('');
  }

  function projectsHtml(d, cfg) {
    return (d.projects || [])
      .map(function (p) {
        var links = (p.links || []).filter(function (l) {
          return l && str(l.url);
        });
        return card(
          lineHtml(esc(p.name), range(p.startDate, p.endDate, p.current)) +
            roleHtml(esc(p.role)) +
            textHtml(p.description) +
            bulletsHtml(p.bullets) +
            technologiesRow(p.technologies, cfg) +
            (links.length
              ? '<div class="cv-links">' +
                links
                  .map(function (l) {
                    var generic = !str(l.label) || /^link$/i.test(str(l.label));
                    return (generic ? '' : esc(l.label) + ': ') + linkHtml(l.url);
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
        .map(function (p) {
          var bits = [];
          var authors = joinEsc(p.authors, ', ');
          var year = str(p.year) ? '(' + esc(p.year) + ')' : '';
          var lead = [authors, year].filter(Boolean).join(' ');
          if (lead) bits.push(lead.replace(/\.$/, ''));
          if (str(p.title)) bits.push(esc(str(p.title).replace(/\.$/, '')));
          var venue = str(p.journal) ? '<em>' + esc(p.journal) + '</em>' : '';
          var vol = esc(p.volume) + (str(p.issue) ? '(' + esc(p.issue) + ')' : '');
          venue = [venue, vol, p.pages ? '<span class="cv-nowrap">' + esc(p.pages) + '</span>' : ''].filter(Boolean).join(', ');
          if (venue) bits.push(venue);
          if (PUB_STATUS[p.status]) {
            bits.push('<span class="cv-nowrap">' + PUB_STATUS[p.status] + '</span>');
          }
          if (str(p.doi)) bits.push('DOI:&nbsp;' + esc(p.doi));
          else if (str(p.url)) bits.push(linkHtml(p.url));
          return '<li class="pub-row">' + bits.join('. ') + '</li>';
        })
        .join('') +
      '</ol>'
    );
  }

  function researchHtml(d) {
    return (d.research || [])
      .map(function (r) {
        return card(
          lineHtml(esc(r.title), range(r.startDate, r.endDate, r.current)) +
            roleHtml(joinEsc([r.role, r.institution], ' · ')) +
            textHtml(r.description) +
            (str(r.funding) ? mutedHtml('Funding: ' + esc(r.funding)) : '')
        );
      })
      .join('');
  }

  function certificationsHtml(d) {
    return (d.certifications || [])
      .map(function (c) {
        return card(
          lineHtml(esc(c.name), esc(formatYm(c.date))) +
            mutedHtml(
              [
                esc(c.issuer),
                str(c.credentialId) ? 'ID ' + esc(c.credentialId) : '',
                str(c.expiry) ? 'Valid until ' + esc(formatYm(c.expiry)) : '',
                str(c.url) ? linkHtml(c.url) : '',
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
      .map(function (a) {
        return card(
          lineHtml(esc(a.title), esc(formatYm(a.date))) +
            mutedHtml(esc(a.issuer)) +
            textHtml(a.description)
        );
      })
      .join('');
  }

  function volunteerHtml(d) {
    return (d.volunteer || [])
      .map(function (v) {
        return card(
          lineHtml(esc(v.organization), range(v.startDate, v.endDate, v.current)) +
            roleHtml(esc(v.role)) +
            textHtml(v.description)
        );
      })
      .join('');
  }

  function languagesHtml(d) {
    return (
      '<div class="lang-list">' +
      (d.languages || [])
        .filter(function (l) {
          return l && str(l.name);
        })
        .map(function (l) {
          var prof = langProfLabel(l.proficiency);
          return (
            '<div class="lang-row"><span class="lang-name">' + esc(l.name) + '</span>' +
            (prof ? ' <span class="lang-prof">' + esc(prof) + '</span>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function interestsHtml(d, cfg) {
    var list = nonBlank(d.interests);
    if (PLAIN_LIST_IDS[cfg.id]) return '<div>' + joinEsc(list, ', ') + '</div>';
    return (
      '<div class="interest-tags">' +
      list
        .map(function (x) {
          return '<span class="tag">' + esc(x) + '</span>';
        })
        .join(' ') +
      '</div>'
    );
  }

  /** Kept on one line; only an address too long for the column may wrap. */
  function refEmailHtml(email) {
    var h = esc(email);
    return mutedHtml(h && email.length <= 50 ? '<span class="cv-nowrap">' + h + '</span>' : h);
  }

  function referencesHtml(d) {
    return (
      '<div class="ref-grid">' +
      (d.references || [])
        .map(function (r) {
          return card(
            '<div class="cv-strong">' + esc(r.name) + '</div>' +
              mutedHtml(joinEsc([r.role, r.company], ', ')) +
              refEmailHtml(str(r.email)) +
              mutedHtml(esc(r.phone)) +
              mutedHtml(esc(r.relationship)),
            'ref-block'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function customHtml(d, cfg) {
    return (d.custom || [])
      .map(function (cs) {
        var items = (cs.items || [])
          .map(function (it) {
            return card(
              lineHtml(esc(it.heading), esc(formatYm(it.date))) +
                roleHtml(esc(it.subheading)) +
                textHtml(it.description) +
                bulletsHtml(it.bullets)
            );
          })
          .join('');
        return items ? section(cfg, 'custom', str(cs.title) || 'Additional', items) : '';
      })
      .join('');
  }

  function headerBlock(d, cfg) {
    var p = d.personal || {};
    var basics = [];
    if (str(p.email)) basics.push(esc(p.email));
    if (str(p.phone)) basics.push(esc(p.phone));
    if (str(p.location)) basics.push(esc(p.location));
    if (str(d.postalAddress) && !shouldSkip('address', d, cfg)) basics.push(esc(d.postalAddress));
    var contact = contactRow(basics) + contactRow(profileLinks(p.links).map(linkWithLabel));
    return (
      '<header class="cv-header">' +
      photoHtml(d, cfg, 'cv-photo') +
      '<div class="cv-header-text"><h1>' + esc(p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="cv-subtitle">' + esc(p.title) + '</div>' : '') +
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
          '<p class="cv-summary cv-text">' + esc(str(d.summary)) + '</p>');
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
        '<section class="cv-section cv-side-sec">' +
        '<h2 class="cv-side-title">' + (ic ? '<span class="cv-side-ico">' + icon(ic) + '</span>' : '') +
        esc(title) + '</h2>' + inner + '</section>'
      );
    }

    function photo(cls) {
      var ph = photoHtml(d, cfg, 'cv-photo');
      return ph ? '<div class="' + cls + '">' + ph + '</div>' : '';
    }

    function nameBlock() {
      return (
        '<h1 class="cv-side-name">' + esc(p.fullName) + '</h1>' +
        (str(p.title) ? '<div class="cv-side-role">' + esc(p.title) + '</div>' : '')
      );
    }

    function columns(sideHtml, mainHtml, mainFirst) {
      var a = '<aside class="cv-sidebar">' + sideHtml + '</aside>';
      var m = '<main class="cv-main">' + mainHtml + '</main>';
      return '<div class="cv-two-col">' + (mainFirst ? m + a : a + m) + '</div>';
    }

    var contact = sidebarContact(d, cfg);

    if (tpl === 'amber-strike') {
      var nm = splitFullName(p.fullName);
      return columns(
        photo('amber-photo-stage') +
          side('contact', 'Contact', contact) +
          side('education', 'Education', educationHtml(d, cfg)) +
          side('references', 'References', referencesHtml(d)),
        '<header class="amber-main-head"><h1 class="amber-name">' + esc(nm.first) +
          (nm.last ? ' <span class="amber-name-last">' + esc(nm.last) + '</span>' : '') + '</h1>' +
          (str(p.title) ? '<div class="amber-jobtitle">' + esc(p.title) + '</div>' : '') +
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
      '<h1 class="violet-banner-name">' + esc(p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="violet-banner-title">' + esc(p.title) + '</div>' : '') +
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

    function infoRow(label, valueHtml) {
      return valueHtml
        ? '<tr><td class="eu-info-label">' + esc(label) + '</td><td>' + valueHtml + '</td></tr>'
        : '';
    }

    function timelineRow(dates, inner, cls) {
      return (
        '<div class="eu-timeline-row cv-card' + (cls ? ' ' + cls : '') + '"><div class="eu-date-col">' + dates +
        '</div><div class="eu-content-col">' + inner + '</div></div>'
      );
    }

    function cefrTable() {
      return (
        '<table class="eu-cefr-table"><thead><tr><th class="eu-lang-col">Language</th>' +
        '<th>Listening</th><th>Reading</th><th>Spoken</th><th>Writing</th><th>Overall</th>' +
        '</tr></thead><tbody>' +
        d.languages
          .map(function (l) {
            var c = l.cefr || {};
            var h = '<tr><td class="eu-lang-name">' + esc(l.name) + '</td>';
            if (!l.cefr && str(l.proficiency).toLowerCase() === 'native') {
              return h + '<td colspan="5" class="eu-lang-native">Native language</td></tr>';
            }
            ['listening', 'reading', 'spoken', 'writing'].forEach(function (k) {
              h += '<td>' + (esc(c[k]) || '–') + '</td>';
            });
            return h + '<td>' + esc(langProfLabel(l.proficiency)) + '</td></tr>';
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
            .map(function (e) {
              var place = placeOf(e);
              return timelineRow(
                range(e.startDate, e.endDate, e.current),
                '<div class="cv-strong">' + esc(e.role) + '</div>' +
                  roleHtml([esc(e.company), place].filter(Boolean).join(' · ')) +
                  bulletsHtml(e.bullets) +
                  technologiesRow(e.technologies, cfg),
                'exp-block'
              );
            })
            .join(''));
      }
      if (key === 'education') {
        return section(cfg, key, 'Education and Training',
          d.education
            .map(function (e) {
              return timelineRow(
                range(e.startDate, e.endDate, e.current),
                '<div class="cv-strong">' + degreeOf(e) + '</div>' +
                  roleHtml(esc(e.institution)) +
                  educationDetails(e, cfg)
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

    var info =
      infoRow('Email', esc(p.email)) +
      infoRow('Phone', esc(p.phone)) +
      infoRow('Address', esc(p.location)) +
      (shouldSkip('address', d, cfg) ? '' : infoRow('Postal address', esc(d.postalAddress))) +
      infoRow('Date of birth', esc(formatFullDate(p.dateOfBirth))) +
      infoRow('Nationality', esc(p.nationality)) +
      profileLinks(p.links)
        .map(function (l) {
          return infoRow(l.label || 'Link', linkHtml(l.url));
        })
        .join('');

    return (
      '<header class="eu-header"><div class="eu-header-text">' +
      '<div class="eu-label">Curriculum Vitae</div>' +
      '<h1 class="eu-name">' + esc(p.fullName) + '</h1>' +
      (str(p.title) ? '<div class="eu-jobtitle">' + esc(p.title) + '</div>' : '') +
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

    document.body.className = 'cv-page tpl-' + tpl;
    if (d.meta && d.meta.colorScheme && !isPremiumTpl(tpl) && tpl !== 'europass' && tpl !== 'ats-plain') {
      document.documentElement.style.setProperty('--cv-accent', d.meta.colorScheme);
    }

    var saved = (d.meta && d.meta.sectionOrder) || [];
    var order = mergeSectionOrderWithCatalog(saved, cfg.sectionOrder || []);
    var html;

    if (tpl === 'europass') {
      html = buildEuropassHtml(d, cfg, order);
    } else if (isPremiumTpl(tpl)) {
      html = buildPremiumHtml(tpl, d, cfg, order);
    } else if (cfg.layout === 'two-column') {
      var sideKeys = cfg.sidebarSections || [];
      // Creative's header is a full-width band; elsewhere it heads the main column.
      var band = tpl === 'creative';
      // Main column first in the DOM so extracted text starts with the name,
      // not the skills sidebar; CSS grid puts the sidebar back on the left.
      html =
        (band ? renderMainSection('personal', d, cfg) : '') +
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
      html = '<div class="cv-flow">' + mainSections(order, [], d, cfg) + '</div>';
    }

    if (d.watermark) html += '<div class="watermark">Created with CareerPulse</div>';
    root.innerHTML = html;
  }

  render();
})();
