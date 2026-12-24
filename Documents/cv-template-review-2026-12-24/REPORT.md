# CV template review, 24 December 2026

18 templates × 10 fictional CVs = 180 PDFs, made with the app's own export code on a Mac.

| Result | PDFs |
|---|---|
| Correct | 72 |
| Correct on this Mac, at risk on the server | 15 |
| Not correct | 93 |

The verdict for each PDF is in [results.csv](results.csv). Pictures of all the pages are in [overview](overview/).

## What was fine in every PDF

- No blank pages, cut-off text or headings left alone at the bottom of a page.
- No CV text over other text or outside the page margins.
- The editor preview has the same number of pages as the PDF.

## What is not correct

### 1. Name and contact header come last for scanners: Creative, Europass, Violet Edge

The page looks right, but the name comes after the rest of page 1 in the stored text. Job sites that scan CVs may miss the name. In Creative the email and phone are in that header too.

- Seen in: all 10 CVs, with three different PDF readers.
- Reason: `z-index: 1` on the header makes Chrome draw it last.
- Creative already had this line. In Europass and Violet Edge it was added during the current, uncommitted template fixes.
- Fix: remove the `z-index` and layer the header another way.

### 2. Reference emails split over two lines: seven templates

Example: `martin.sole@example.or` / `g`.

- Creative, Midnight Pro, Modern, Technical, Violet Edge: with one reference and with three.
- Golden Hour, Ocean Slate: one of three emails.
- Reason: references always use three columns, even when there is only one and the main column is narrow.
- Fix: use as many columns as fit, at most one per reference.

### 3. "Under review" and "In press" are not printed: all 18 templates

The editor asks for a publication's status, but the PDF leaves it out, so an unpublished paper looks published.

- Seen in: 04-professor.
- Fix: print the status after the journal name.

### 4. Ongoing work looks finished: all 18 templates

With no end date, projects, research and volunteering print only the start, such as "May 2023". The same code prints education. Jobs are fine ("Present").

- Seen in: 03-developer, 04-professor, 05-executive.
- Fix: print "May 2023 – Present", or add a "current" tick box like the one for jobs.

### 5. Pasted bullets are doubled: all 18 templates

Text pasted with its own bullet signs prints as "• • Managed…". Several lines pasted into one bullet run together on one line.

- Seen in: 08-pasted.
- Fix: remove leading bullet signs and make each line its own bullet.

### 6. Bangla, Arabic, Chinese, Hindi and emoji: all 18 templates, on the server

They print correctly here because the Mac supplies the fonts. The server image installs only Liberation fonts, so these characters will probably print as empty boxes. This was not tested on the server.

- Seen in: 07-non-latin, and the emoji in 08-pasted.
- Fix: add Noto fonts to the `Dockerfile`.

## Template by template

| Template | Own problems | Shared problems |
|---|---|---|
| Creative | 1, 2 | 3, 4, 5, 6 |
| Violet Edge | 1, 2 | 3, 4, 5, 6 |
| Europass | 1 | 3, 4, 5, 6 |
| Midnight Pro, Modern, Technical | 2 | 3, 4, 5, 6 |
| Golden Hour, Ocean Slate | 2 (long emails) | 3, 4, 5, 6 |
| Academic, Amber Strike, ATS Plain, Classic, Entry Level, Executive, Healthcare, High School, Minimal, Researcher | none | 3, 4, 5, 6 |

## Smaller points (not counted as wrong)

- **Mac Preview:** search and copy split words in the 12 templates that use Inter. The two other readers were fine, and so was a test with Roboto. This was there before the current changes.
- **Languages:** choosing "Fluent" or "Advanced" prints "Proficient".
- **References:** the relationship is printed in the Word file but not in the PDF.
- **Certificates:** the link typed in the editor is not printed.
- **Accent colour:** the editor offers it for every template, but heading colours follow it only in Creative, High School, Modern, Researcher and Technical.
- **High School:** 28% of page 1 is empty in 05-executive, because a long job is never split over two pages.
- **Modern, Creative, Violet Edge:** some small grey text is slightly too pale (4.3:1; the usual minimum is 4.5:1).
- **Last page:** 10 PDFs end with a page of four lines or fewer.
- **Fit to 1 page:** 12 templates still needed 2 pages in 10-options, at the smallest allowed size.

By design, birth date and nationality appear only in Europass. Thesis, advisor, coursework and honours appear only in Academic, Entry Level, High School, Researcher and Europass.

## The CVs

| Folder | What it tests |
|---|---|
| 01-graduate | Student, no jobs, skill ratings |
| 02-nurse | Licences with expiry dates, long employer names, one reference |
| 03-developer | Photo, 28 skills, four projects, many links |
| 04-professor | 24 publications, grants, three references |
| 05-executive | 28-year career, eight jobs, very long bullets |
| 06-european | Polish, Czech, German, Russian, Greek; very long words |
| 07-non-latin | Bangla, Arabic, Chinese, Hindi |
| 08-pasted | Emoji, pasted bullets, year-only dates, long web address |
| 09-bare | Name, email and one job |
| 10-options | US Letter, page footer, watermark, custom font, hidden sections |
