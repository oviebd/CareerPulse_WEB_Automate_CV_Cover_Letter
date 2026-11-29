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
    expect(html).toContain('Line one<br/>Line two');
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
