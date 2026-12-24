import Link from 'next/link';
import { PageTitle } from '@/components/app/parts';

export default function BlogPage() {
  return (
    <main className="site-wrap w-full py-20">
      <PageTitle soft="Nothing here yet." lead="Career tips and product news will appear on this page.">
        Blog.
      </PageTitle>
      <Link href="/register" className="cp-btn mt-8" data-kind="blue">
        Start free
      </Link>
    </main>
  );
}
