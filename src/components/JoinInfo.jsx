// Displays the player join URL with a copy-to-clipboard button and fallback selection.
import { useRef, useState } from "react";
import Button from "./Button";

// Renders the join URL box and copy action for players to open.
export default function JoinInfo() {
  const [copied, setCopied] = useState(false);
  const urlRef = useRef(null);
  const joinUrl = window.location.origin;

  // Copies the join URL to clipboard or selects the text as a fallback.
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const range = document.createRange();
      if (urlRef.current) {
        range.selectNodeContents(urlRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  }

  return (
    <div className="join-info">
      <div className="join-info__row">
        <span ref={urlRef} className="join-info__url">
          {joinUrl}
        </span>
        <Button variant="outline" onClick={handleCopy}>
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
      <p className="join-info__hint">
        Players open this link, enter a name, and wait here.
      </p>
    </div>
  );
}
