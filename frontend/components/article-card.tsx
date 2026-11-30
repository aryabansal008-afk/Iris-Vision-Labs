import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type ArticleCardProps = {
  title: string;
  summary: string;
  category: string;
  readingTime?: string;
  href: string;
  reviewStatus?: string;
};

export function ArticleCard({ title, summary, category, readingTime, href, reviewStatus }: ArticleCardProps) {
  return <article className="article-card">
    <div className="article-card-meta"><span>{category}</span>{readingTime && <span>{readingTime}</span>}</div>
    <h3>{title}</h3><p>{summary}</p>
    {reviewStatus && <small className="article-review-status">{reviewStatus}</small>}
    <Link href={href} aria-label={`Read ${title}`} className="article-card-link">Explore <ArrowUpRight size={16} aria-hidden="true" /></Link>
  </article>;
}
