-- Twelve new CV templates: five free, seven Pro.
-- A template without a row here is treated as free for everyone, so the Pro
-- rows are what locks those designs.
-- entry-level, healthcare, ats-plain and researcher keep their rows: they are
-- only hidden from the pickers, and saved CVs still use them.

INSERT INTO cv_templates (id, type, name, description, category, is_premium, available_tiers, sort_order)
VALUES
  ('heritage',    'cv', 'Heritage',       'Centred serif with ruled headings',                     'executive',    false, ARRAY['free','pro'], 40),
  ('ledger',      'cv', 'Ledger',         'Section names in the left margin, wide clean column',   'minimal',      false, ARRAY['free','pro'], 41),
  ('dateline',    'cv', 'Dateline',       'Dates in their own column on a timeline',               'professional', false, ARRAY['free','pro'], 42),
  ('section-bar', 'cv', 'Section Bar',    'Tinted bars behind headings, compact photo header',     'professional', false, ARRAY['free','pro'], 43),
  ('label',       'cv', 'Label',          'Headings as solid tags, geometric type',                'professional', false, ARRAY['free','pro'], 44),
  ('masthead',    'cv', 'Masthead',       'Dark full-width banner with a centred name',            'executive',    true,  ARRAY['pro'], 45),
  ('duo',         'cv', 'Duo',            'White two-column with a right side column',             'professional', true,  ARRAY['pro'], 46),
  ('portrait',    'cv', 'Portrait',       'Large photo tile and tinted side column',               'creative',     true,  ARRAY['pro'], 47),
  ('headline',    'cv', 'Headline',       'Oversized name, black rules, slim column',              'creative',     true,  ARRAY['pro'], 48),
  ('ivory',       'cv', 'Ivory',          'Warm paper, quiet serif, no rules',                     'executive',    true,  ARRAY['pro'], 49),
  ('frame',       'cv', 'Frame',          'Thin border on every page, boxed name',                 'professional', true,  ARRAY['pro'], 50),
  ('contour',     'cv', 'Contour',        'Soft circles in the corners, round photo',              'creative',     true,  ARRAY['pro'], 51)
ON CONFLICT (id) DO NOTHING;
