import ReactMarkdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

const LINK = "text-foreground underline underline-offset-2 break-words";

const components: Components = {
  // The spec links to other documentation pages with site-relative addresses.
  a: ({ href, children }) => (
    <a
      href={href?.startsWith("/") ? `https://developers.asana.com${href}` : href}
      target="_blank"
      rel="noreferrer"
      className={LINK}
    >
      {children}
    </a>
  ),
  code: ({ children }) => <code className="rounded bg-default px-1 font-mono text-[0.9em]">{children}</code>,
  pre: ({ children }) => <pre className="overflow-x-auto rounded-lg bg-surface-secondary p-3 text-xs">{children}</pre>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
};

/**
 * Renders text from the Asana spec, which mixes Markdown and HTML.
 * The sanitizer must run last: the page can read the saved token, so nothing
 * in the spec may ever run as a script.
 */
export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <ReactMarkdown rehypePlugins={[rehypeRaw, rehypeSanitize]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
