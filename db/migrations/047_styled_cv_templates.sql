-- Eight more styled CV templates: two free, six Pro.
-- A template without a row here is treated as free for everyone, so the Pro
-- rows are what locks those designs.

INSERT INTO cv_templates (id, type, name, description, category, is_premium, available_tiers, sort_order)
VALUES
  ('ribbon',      'cv', 'Ribbon',         'Headings on ribbons from the page edge, round photo',    'professional', false, ARRAY['free','pro'], 52),
  ('folio',       'cv', 'Folio',          'Numbered sections with large light numerals',            'professional', false, ARRAY['free','pro'], 53),
  ('slant',       'cv', 'Slant',          'Bold header cut at an angle',                            'creative',     true,  ARRAY['pro'], 54),
  ('mosaic',      'cv', 'Mosaic',         'Every section on its own rounded card',                  'creative',     true,  ARRAY['pro'], 55),
  ('arch',        'cv', 'Arch',           'Arched photo, soft side column, large serif name',       'creative',     true,  ARRAY['pro'], 56),
  ('blueprint',   'cv', 'Blueprint',      'Drafting-paper header and monospaced labels',            'professional', true,  ARRAY['pro'], 57),
  ('horizon',     'cv', 'Horizon',        'Curved band with a centred round photo',                 'creative',     true,  ARRAY['pro'], 58),
  ('duotone',     'cv', 'Duotone',        'Deep name block beside a pale contact column',           'professional', true,  ARRAY['pro'], 59)
ON CONFLICT (id) DO NOTHING;
