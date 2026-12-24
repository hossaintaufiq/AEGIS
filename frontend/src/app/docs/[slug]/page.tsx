import { notFound } from "next/navigation";
import { DOCS } from "@/features/docs/content";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => DOCS.map((d) => ({ slug: d.slug }));

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return { title: DOCS.find((d) => d.slug === slug)?.title };
}

export default async function DocPage({ params }: Props) {
  const { slug } = await params;
  const doc = DOCS.find((d) => d.slug === slug);
  if (!doc) notFound();
  return (
    <article className="max-w-3xl space-y-4 text-[15px] leading-relaxed text-muted [&_code]:font-mono [&_h2]:pt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-fg [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_strong]:text-fg [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <h1 className="text-3xl font-semibold tracking-tight text-fg">{doc.title}</h1>
      {doc.body}
    </article>
  );
}
