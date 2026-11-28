export interface CoverLetterDocxVars {
  applicant_name: string;
  applicant_email: string;
  applicant_phone: string;
  applicant_location: string;
  applicant_linkedin: string;
  company_name: string;
  job_title: string;
  hiring_manager_name: string;
  salutation: string;
  closing: string;
  date: string;
  cover_letter_body: string;
  primary_color: string;
  /** Pre-joined "email · phone · location", skipping any empty parts. */
  contact_line: string;
  /** `contact_line` plus `date`, so a template never joins a possibly-empty
   * contact_line with a literal separator itself. */
  contact_and_date: string;
  /** "Re: {{job_title}}", or '' when there is no job title. */
  subject_line: string;
  /** "{{job_title}} at {{company_name}}" with only the present half when
   * one side is empty, so it never renders "@ Acme" or "Engineer @". */
  role_at_company: string;
  [key: string]: string;
}

export interface CoverLetterDocxTheme {
  accent: string;
  bodyFont: string;
  headingFont: string;
  bodyColor: string;
  mutedColor: string;
}
