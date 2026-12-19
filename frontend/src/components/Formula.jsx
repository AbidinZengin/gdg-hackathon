import React, { useEffect, useState } from "react";

// LaTeX formülü. KaTeX ilk formülde yüklenir; yüklenene kadar veya hatalı LaTeX'te metin görünür.
export default function Formula({ latex, fallback = latex }) {
  const [html, setHtml] = useState(null);
  useEffect(() => {
    let active = true;
    setHtml(null);
    Promise.all([import("katex"), import("katex/dist/katex.min.css")])
      .then(([{ default: katex }]) => {
        if (active) setHtml(katex.renderToString(latex, { throwOnError: true }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latex]);
  if (!html) return <span className="break-words">{fallback}</span>;
  return (
    <span
      className="inline-block max-w-full overflow-x-auto overflow-y-hidden"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
