'use client';
// Simple rich-text editor: bold, italic, headings, lists, links. The server cleans the HTML again on save.
import { useEffect, useRef } from 'react';

export default function RichText({ value, onChange, label, error, id = 'rt' }: { value: string; onChange: (html: string) => void; label?: string; error?: string; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Only push outside changes into the editor (typing keeps the caret where it is).
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value || '';
  }, [value]);
  const cmd = (c: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(c, false, arg);
    if (ref.current) onChange(ref.current.innerHTML);
  };
  const link = () => {
    const url = window.prompt('Link address (https://… or /page)');
    if (!url) return;
    if (/^\s*(javascript|vbscript|data):/i.test(url)) return;
    cmd('createLink', url);
  };
  const B = (p: { t: string; c: () => void; title: string }) => <button type="button" title={p.title} onMouseDown={e => e.preventDefault()} onClick={p.c}>{p.t}</button>;
  return (
    <div className={'a-field' + (error ? ' has-err' : '')}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className="a-rt">
        <div className="a-rt-bar" role="toolbar" aria-label="Formatting">
          <B t="B" title="Bold" c={() => cmd('bold')} />
          <B t="I" title="Italic" c={() => cmd('italic')} />
          <B t="H2" title="Heading" c={() => cmd('formatBlock', 'H2')} />
          <B t="H3" title="Small heading" c={() => cmd('formatBlock', 'H3')} />
          <B t="¶" title="Paragraph" c={() => cmd('formatBlock', 'P')} />
          <B t="• List" title="Bulleted list" c={() => cmd('insertUnorderedList')} />
          <B t="1. List" title="Numbered list" c={() => cmd('insertOrderedList')} />
          <B t="Link" title="Add link" c={link} />
          <B t="Unlink" title="Remove link" c={() => cmd('unlink')} />
          <B t="Clear" title="Clear formatting" c={() => cmd('removeFormat')} />
        </div>
        <div id={id} ref={ref} className="a-rt-area" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true"
          onInput={e => onChange((e.target as HTMLDivElement).innerHTML)} />
      </div>
      {error && <div className="a-err">{error}</div>}
    </div>
  );
}
