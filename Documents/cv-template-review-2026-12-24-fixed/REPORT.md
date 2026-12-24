# CV templates after the fixes, 24 December 2026

The same 18 templates and 10 fictional CVs as the [first review](../cv-template-review-2026-12-24/REPORT.md), exported again: 180 PDFs. None of them shows problems 1 to 5 any more. Problem 6 was tested in a container with the same base image and packages as the server's `Dockerfile`.

| # | Problem | Fix |
|---|---|---|
| 1 | Name stored last in Creative, Europass, Violet Edge | The name now comes first in the PDF. The page looks the same. |
| 2 | Reference emails split over two lines | As many references per row as fit; an email stays on one line. |
| 3 | "Under review" / "In press" not printed | Printed after the journal, in PDF and Word. |
| 4 | Ongoing work looked finished | New tick box for education, projects, research and volunteering. Ticked, it prints "May 2023 – Present". |
| 5 | Pasted bullets doubled or run together | Pasted bullet signs are removed and each line becomes its own bullet, in PDF, Word and the editor. |
| 6 | Bangla, Arabic, Chinese, Hindi, emoji on the server | Noto fonts added to the `Dockerfile` and the print check (about 145 MB more in the image). |

In the new files, three ongoing entries in the test CVs have the new box ticked. CVs saved earlier keep printing only the start date until their owner ticks it.

## Font test for the server

- Without the new fonts, Bangla, Arabic, Chinese, Hindi and emoji printed as empty boxes. With them, no character of the test CVs is missing.
- All 180 PDFs had the same number of pages in the container as on the Mac, and the 87 documents of the print check passed. This was before the layout fixes below; they have only been run on the Mac.
- Pictures: [before and after](server-fonts/before-and-after.png), [all templates](server-fonts/all-templates.png), [emoji](server-fonts/emoji.png).

## Also fixed

- Languages: the main editor turned "Native" into "Fluent" and "Intermediate" into "Proficient" after an edit. All five levels are now kept and printed as chosen.
- The relationship of a reference and the link of a certificate are printed.
- The pale grey text is darker.

## Layout fixes

- Arabic: the full stop is on the correct side, in all 18 CV templates and the 5 cover letters. Arabic text still starts at the left edge of its column. Word files were not changed.
- Nearly empty last page: when the last page holds only one or two short sections, the text shrinks by 3 to 6% if that saves the page. 17 PDFs lost a page this way.
- "Fit to 1 page": spacing and margins now shrink too, so all 18 templates in 10-options fit on one page. At the smallest step the main text is 9pt instead of 10pt, bullets about 8.5pt and dates about 8pt. A CV with much more text can still need 2 pages, and the editor then says so.
- Long jobs: a job with six bullets or more (four in High School) can continue on the next page, with at least two bullets on each side. The gap in High School is gone.

## Left as they are

- Mac Preview splits words on search and copy in the templates that use Inter.
- The accent colour changes headings only in Creative, High School, Modern, Researcher and Technical.

The result for each PDF is in [results.csv](results.csv); pictures of all pages are in [overview](overview/).
