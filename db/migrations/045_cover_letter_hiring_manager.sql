-- Optional hiring-manager name, used for the cover letter salutation
-- ("Dear {{hiring_manager_name}}," instead of "Dear Hiring Manager,")

ALTER TABLE cover_letters
  ADD COLUMN IF NOT EXISTS hiring_manager_name TEXT;
