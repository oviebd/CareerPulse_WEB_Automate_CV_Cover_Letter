import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getSampleCVData } from '@/lib/cv-sample-data';
import { looseProfileToCVData } from '@/lib/pdf';
import { renderPagedPreviewHtml, renderUnifiedHtml } from '@/src/services/pdfRenderer';
import { ALL_TEMPLATE_IDS, TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import type { TemplateId } from '@/src/types/cv.types';

export const runtime = 'nodejs';

function isValidCvTemplateId(id: string): boolean {
  return /^[a-z0-9-]+$/i.test(id) && id.length <= 64;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const templateId = searchParams.get('template_id') ?? '';
    const accent = searchParams.get('accent') ?? '#2563EB';
    const sample = searchParams.get('sample') === '1';

    if (!isValidCvTemplateId(templateId)) {
      return NextResponse.json({ error: 'invalid_template' }, { status: 400 });
    }
    if (!sample) {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
    }

    /** Public sample document only (no user data) — used by marketing + signed-in template gallery. */
    const cvData = getSampleCVData(accent);
    const tid = normalizeTemplateId(templateId) as TemplateId;
    const cfg = TEMPLATE_CONFIGS[tid];
    cvData.meta.templateId = tid;
    cvData.meta.showPhoto = cfg.showPhoto;
    cvData.meta.layout = cfg.layout === 'two-column' ? 'two-column' : 'single-column';
    cvData.meta.sectionOrder = [...cfg.sectionOrder];
    const html = renderUnifiedHtml(cvData);
    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (e) {
    console.error('preview-html GET', e);
    return NextResponse.json({ error: 'render_failed' }, { status: 500 });
  }
}

type PostBody = {
  template_id?: string;
  accent_color?: string;
  cv?: Record<string, unknown>;
  /** Mark the text so the editor can make it clickable. */
  editable?: boolean;
  /** Path of an entry that was just added on the page, e.g. "experience.2". */
  draft?: string;
  /** One long page that fits a phone, instead of A4 pages. */
  phone?: boolean;
};

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json()) as PostBody;
    const templateId = body.template_id ?? '';
    const accent = body.accent_color ?? '#6C63FF';

    if (!isValidCvTemplateId(templateId)) {
      return NextResponse.json({ error: 'invalid_template' }, { status: 400 });
    }
    if (!body.cv || typeof body.cv !== 'object') {
      return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
    }

    const tid = normalizeTemplateId(templateId) as TemplateId;
    if (!ALL_TEMPLATE_IDS.includes(tid)) {
      return NextResponse.json({ error: 'invalid_template' }, { status: 400 });
    }

    const cvData = looseProfileToCVData(body.cv, {
      accent_color: accent,
      watermark: false,
    });
    cvData.meta.templateId = tid;
    const phone = body.phone === true;
    const html = (phone ? renderUnifiedHtml : renderPagedPreviewHtml)(cvData, {
      editable: body.editable === true,
      draft: typeof body.draft === 'string' ? body.draft : undefined,
      phone,
    });
    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    console.error('preview-html POST', e);
    return NextResponse.json({ error: 'render_failed' }, { status: 500 });
  }
}
