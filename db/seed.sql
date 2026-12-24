-- CV templates (seed catalog)
INSERT INTO cv_templates (id, type, name, description, category, is_premium, available_tiers, sort_order)
VALUES
  ('classic',     'cv', 'Classic',         'Clean single-column, ATS-optimized',                                     'professional', false, ARRAY['free','pro'], 1),
  ('minimal',     'cv', 'Minimal',         'Sparse executive layout',                                                'minimal',      false, ARRAY['free','pro'], 2),
  ('entry-level', 'cv', 'Entry Level',     'Education-first for graduates',                                          'professional', false, ARRAY['free','pro'], 12),
  ('healthcare',  'cv', 'Healthcare',      'Licenses, clinical experience focus',                                    'professional', false, ARRAY['free','pro'], 13),
  ('ats-plain',   'cv', 'ATS Plain',       'Maximum-compatibility single column',                                    'professional', false, ARRAY['free','pro'], 30),
  ('high-school', 'cv', 'High School',     'Education-first layout for students',                                    'professional', false, ARRAY['free','pro'], 31),
  ('executive',   'cv', 'Executive',       'Conservative serif layout for senior leadership',                        'executive',    false, ARRAY['free','pro'], 32),
  ('researcher',  'cv', 'PhD / Researcher','Publication-led academic CV',                                          'professional', false, ARRAY['free','pro'], 33),
  ('europass',    'cv', 'Europass',        'The standardized EU CV format',                                          'professional', false, ARRAY['free','pro'], 34),
  ('modern',      'cv', 'Modern',          'Two-column with skills sidebar',                                         'professional', true,  ARRAY['pro'], 3),
  ('academic',    'cv', 'Academic',        'Publications-first for researchers',                                     'professional', true,  ARRAY['pro'], 9),
  ('technical',   'cv', 'Technical',       'Skills matrix + projects focus',                                         'professional', true,  ARRAY['pro'], 10),
  ('creative',    'cv', 'Creative',        'Visual layout with photo support',                                       'creative',     true,  ARRAY['pro'], 11),
  ('amber-strike','cv', 'Amber Strike',    'Charcoal sidebar, amber accents',                                        'creative',     true,  ARRAY['pro'], 20),
  ('midnight-pro','cv', 'Midnight Pro',    'Deep navy sidebar, electric blue highlights',                            'professional', true,  ARRAY['pro'], 21),
  ('golden-hour', 'cv', 'Golden Hour',     'Icon-led sections, timeline experience',                                 'creative',     true,  ARRAY['pro'], 22),
  ('ocean-slate', 'cv', 'Ocean Slate',     'Ocean blue sidebar, teal chips',                                         'professional', true,  ARRAY['pro'], 23),
  ('violet-edge', 'cv', 'Violet Edge',     'Inverted layout, violet header band',                                      'creative',     true,  ARRAY['pro'], 24),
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
  ('contour',     'cv', 'Contour',        'Soft circles in the corners, round photo',              'creative',     true,  ARRAY['pro'], 51),
  ('ribbon',      'cv', 'Ribbon',         'Headings on ribbons from the page edge, round photo',    'professional', false, ARRAY['free','pro'], 52),
  ('folio',       'cv', 'Folio',          'Numbered sections with large light numerals',            'professional', false, ARRAY['free','pro'], 53),
  ('slant',       'cv', 'Slant',          'Bold header cut at an angle',                            'creative',     true,  ARRAY['pro'], 54),
  ('mosaic',      'cv', 'Mosaic',         'Every section on its own rounded card',                  'creative',     true,  ARRAY['pro'], 55),
  ('arch',        'cv', 'Arch',           'Arched photo, soft side column, large serif name',       'creative',     true,  ARRAY['pro'], 56),
  ('blueprint',   'cv', 'Blueprint',      'Drafting-paper header and monospaced labels',            'professional', true,  ARRAY['pro'], 57),
  ('horizon',     'cv', 'Horizon',        'Curved band with a centred round photo',                 'creative',     true,  ARRAY['pro'], 58),
  ('duotone',     'cv', 'Duotone',        'Deep name block beside a pale contact column',           'professional', true,  ARRAY['pro'], 59)
ON CONFLICT (id) DO UPDATE SET
  type = EXCLUDED.type,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  is_premium = EXCLUDED.is_premium,
  available_tiers = EXCLUDED.available_tiers,
  sort_order = EXCLUDED.sort_order;

-- Plans, credit rules, system settings, promo codes
INSERT INTO plans (slug, name, description, is_active)
VALUES
  ('free', 'Free', 'CV builder, interview prep, and AI credits', true),
  ('pro', 'Premium', 'Premium templates, DOCX export, and ATS auto-fix', true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

INSERT INTO credit_rule_versions (
  input_token_unit, input_token_credits, output_token_unit, output_token_credits, is_active
)
SELECT 1000, 1, 1000, 5, true
WHERE NOT EXISTS (SELECT 1 FROM credit_rule_versions WHERE is_active = true);

INSERT INTO system_settings (key, value)
VALUES
  ('initial_free_credits', '50'::jsonb),
  ('minimum_credit_balance', '0'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO promo_codes (code, is_active, max_redemptions, grants_plan, bonus_credits)
VALUES ('2468', true, NULL, 'pro', 0)
ON CONFLICT (code) DO UPDATE SET
  is_active = EXCLUDED.is_active,
  grants_plan = EXCLUDED.grants_plan;

INSERT INTO cv_templates (id, type, name, description, category, is_premium, available_tiers, sort_order)
VALUES
  ('cl-classic',  'cover_letter', 'Classic',           'Traditional letter format',          'professional', false, ARRAY['free','pro'], 1),
  ('cl-modern',   'cover_letter', 'Modern Block',      'Clean modern, no indents',           'minimal',      false, ARRAY['free','pro'], 2),
  ('cl-minimal',  'cover_letter', 'Minimal',           'Ultra-sparse cover letter',          'minimal',      true,  ARRAY['pro'], 3),
  ('cl-formal',   'cover_letter', 'Formal Letterhead', 'Company letterhead style',           'executive',    true,  ARRAY['pro'], 4),
  ('cl-creative', 'cover_letter', 'Creative Header',   'Bold name header, visual accent',    'creative',     true,  ARRAY['pro'], 5)
ON CONFLICT (id) DO UPDATE SET
  type = EXCLUDED.type,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  is_premium = EXCLUDED.is_premium,
  available_tiers = EXCLUDED.available_tiers,
  sort_order = EXCLUDED.sort_order;
