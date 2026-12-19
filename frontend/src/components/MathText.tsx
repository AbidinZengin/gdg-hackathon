import { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathText({ latex, displayMode = false, className = '' }: MathTextProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return '';
    }
  }, [latex, displayMode]);

  if (!html) {
    return <span className={`font-mono text-xs ${className}`}>{latex}</span>;
  }

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
