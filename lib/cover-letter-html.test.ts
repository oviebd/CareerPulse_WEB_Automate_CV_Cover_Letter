import { describe, expect, it } from 'vitest';
import {
  buildCoverLetterVariables,
  escapeHtml,
  renderCoverLetterPageHtml,
} from '@/lib/cover-letter-html';

const TEMPLATE = '<html><head></head><body>{{cover_letter_body}} {{applicant_name}}</body></html>';

describe('escapeHtml', () => {
  it('escapes HTML-special characters', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;'
    );
    expect(escapeHtml('Tom & Jerry')).toBe('Tom &amp; Jerry');
  });
});

describe('renderCoverLetterPageHtml XSS/HTML injection', () => {
  it('renders a <script> tag in the body as literal text, not a live tag', () => {
    const vars = buildCoverLetterVariables(
      null,
      {
        content: 'Hello <script>alert(1)</script> world',
        company_name: 'Acme',
        job_title: 'Engineer',
      },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('renders <b>bold</b> typed into the body as literal text', () => {
    const vars = buildCoverLetterVariables(
      null,
      { content: '<b>bold</b> text', company_name: 'Acme', job_title: 'Engineer' },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).not.toContain('<b>bold</b>');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
  });

  it('escapes a malicious applicant name', () => {
    const vars = buildCoverLetterVariables(
      null,
      {
        content: 'Hello world',
        company_name: 'Acme',
        job_title: 'Engineer',
        applicant_name: '<img src=x onerror=alert(1)>',
      },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
  });

  it('keeps real line breaks in the body as <br/>', () => {
    const vars = buildCoverLetterVariables(
      null,
      { content: 'Line one\nLine two', company_name: 'Acme', job_title: 'Engineer' },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).toContain('<p>Line one<br/>Line two</p>');
  });

  it('turns blank lines into separate paragraphs', () => {
    const vars = buildCoverLetterVariables(
      null,
      { content: 'First\r\n\r\nSecond\n\n\nThird\n', company_name: 'Acme', job_title: 'Engineer' },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).toContain('<p>First</p><p>Second</p><p>Third</p>');
  });

  it('keeps "$" sequences in user text', () => {
    const vars = buildCoverLetterVariables(
      null,
      { content: "Saved $$1M, $& and $'", company_name: 'Acme', job_title: 'Engineer' },
      '#2563EB'
    );
    const html = renderCoverLetterPageHtml(TEMPLATE, vars, 'free');
    expect(html).toContain('Saved $$1M, $&amp; and $&#39;');
  });
});

describe('buildCoverLetterVariables salutation', () => {
  it('defaults to "Dear Hiring Manager," with no hiring manager name', () => {
    const vars = buildCoverLetterVariables(
      null,
      { content: 'Body', company_name: 'Acme', job_title: 'Engineer' },
      '#2563EB'
    );
    expect(vars.salutation).toBe('Dear Hiring Manager,');
  });

  it('uses the hiring manager name when provided', () => {
    const vars = buildCoverLetterVariables(
      null,
      {
        content: 'Body',
        company_name: 'Acme',
        job_title: 'Engineer',
        hiring_manager_name: 'Jordan Blake',
      },
      '#2563EB'
    );
    expect(vars.salutation).toBe('Dear Jordan Blake,');
  });
});

describe('buildCoverLetterVariables closing', () => {
  const closing = (templateId: string, hiring_manager_name?: string) =>
    buildCoverLetterVariables(
      null,
      { content: 'Body', company_name: 'Acme', job_title: 'Engineer', hiring_manager_name },
      '#2563EB',
      { templateId }
    ).closing;

  it('uses "Yours sincerely" in the formal template only when the recipient is named', () => {
    expect(closing('cl-formal', 'Jordan Blake')).toBe('Yours sincerely,');
    expect(closing('cl-formal')).toBe('Yours faithfully,');
    expect(closing('cl-modern', 'Jordan Blake')).toBe('Sincerely,');
  });
});
