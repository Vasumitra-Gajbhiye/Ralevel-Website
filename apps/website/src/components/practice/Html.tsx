/**
 * Text the practice routes made from our own Markdown. Never give it anything
 * a student typed or that came out of browser storage.
 */
export default function Html({ html, className = "" }: { html: string; className?: string }) {
  return <div className={`practice-text ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
